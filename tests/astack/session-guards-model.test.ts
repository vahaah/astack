import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { saveGateRecord } from "../../src/astack/gates.ts";
import { gitInvocation } from "../../src/astack/git-command.ts";
import { judgeEach } from "../../src/astack/hook/dispatch.ts";
import type { Context } from "../../src/astack/hook/events.ts";
import {
	handler as destructive,
	type Treeish,
	type WorkLoss,
	workLoss,
} from "../../src/astack/hook/handlers/destructive.ts";
import { HANDLERS } from "../../src/astack/hook/handlers/index.ts";
import { hookPolicy } from "../../src/astack/hook-profile.ts";
import { isScratchPath } from "../../src/astack/paths.ts";
import { processPorts } from "../../src/astack/ports.ts";
import {
	type Change,
	type Command,
	codeLost,
	loadSessionGuards,
	oneOf,
	pinFailures,
	push,
	readSessionGuards,
	scratch,
} from "./session-guards-model.ts";

const ROOT = join(import.meta.dir, "../..");
const MODEL = loadSessionGuards(ROOT);
const TEMP = mkdtempSync(join(tmpdir(), "astack-conformance-"));
afterAll(() => rmSync(TEMP, { recursive: true, force: true }));

function git(dir: string, ...args: string[]): string {
	const run = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
	if (run.status !== 0) throw new Error(`git ${args.join(" ")}: ${run.stderr}`);
	return run.stdout.trim();
}

function context(cwd: string, env: Context["env"]): Context {
	return {
		tool: "claude-code",
		event: "PreToolUse",
		cwd,
		projectDir: cwd,
		env,
		today: "2026-11-22",
		ports: processPorts(),
		session: "conformance",
	};
}

describe("the SessionGuards model reader", () => {
	test("reads the spec that the registry names and counts each table", () => {
		expect(MODEL.path).toBe("formal/SessionGuards.tla");
		expect({
			nativeGuards: MODEL.nativeGuards,
			hooks: MODEL.hooks.length,
			kinds: MODEL.kinds,
			places: MODEL.places,
			changes: MODEL.changes.length,
			commands: MODEL.commands.length,
			files: MODEL.files.length,
			targets: MODEL.targets,
		}).toEqual({
			nativeGuards: ["destructive", "outbound"],
			hooks: 325,
			kinds: ["both", "staged", "unstaged", "untracked"],
			places: ["folder", "named", "other"],
			changes: 12,
			commands: 16,
			files: 16,
			targets: ["commit", "head", "refs"],
		});
		expect(MODEL.commands).toContainEqual({
			name: "restore -SW src",
			lost: "tracked",
			scope: "folder",
			effect: "tracked",
		});
	});

	test("a row added to a table changes its count", () => {
		const text = MODEL.text.replace(
			'[name |-> "stash", lost |-> "none", scope |-> "tree", effect |-> "stash"]}',
			'[name |-> "stash", lost |-> "none", scope |-> "tree", effect |-> "stash"],\n   [name |-> "stash -u", lost |-> "none", scope |-> "tree", effect |-> "stash"]}',
		);
		expect(readSessionGuards(MODEL.path, text).commands.length).toBe(17);
	});

	describe("[control:sg-model-pin] the mirror pins", () => {
		test("each operator that the mirror copies equals its pin", () => {
			expect(pinFailures(MODEL.text)).toEqual([]);
		});

		test.each([
			["Configured", 'IF h.profile = "invalid" THEN {}', "IF FALSE THEN {}"],
			["Push", "recorded /\\ ~edited)", "recorded)"],
			["GatesRun", "green \\/ edited)", "green)"],
			[
				"Scratch",
				"~f.inProject /\\ ~(f.git",
				"~f.inProject /\\ (f.inTemp \\/ ~(f.git",
			],
		])("a changed %s fails its pin", (name, from, to) => {
			expect(MODEL.text).toContain(from);
			expect(pinFailures(MODEL.text.replace(from, to))).toEqual([name]);
		});
	});
});

const TREES: Treeish = (name) => name === "HEAD" || name === "main";
const PATHSPEC_SCOPE: Readonly<Record<string, string>> = {
	":/": "tree",
	".": "tree",
	src: "folder",
	"notes.txt": "named",
};
const PLACE_FILE: Readonly<Record<string, string>> = {
	named: "notes.txt",
	folder: "src/a.txt",
	other: "other.txt",
};

type Row = {
	readonly name: string;
	readonly lost: string;
	readonly scope?: string;
};

function codeRow(command: Command): Row {
	const invocation = gitInvocation(["git", ...command.name.split(" ")], ROOT);
	const loss: WorkLoss | undefined =
		invocation === undefined ? undefined : workLoss(invocation, TREES);
	return loss === undefined
		? { name: command.name, lost: "none" }
		: {
				name: command.name,
				lost: loss.lost,
				scope: loss.pathspecs.map((spec) => oneOf(PATHSPEC_SCOPE, spec)).join(),
			};
}

function changedRepo(change: Change): string {
	const dir = join(TEMP, "work-loss", `${change.kind}-${change.place}`);
	const file = oneOf(PLACE_FILE, change.place);
	mkdirSync(join(dir, "src"), { recursive: true });
	git(dir, "init", "-q", "-b", "main");
	git(dir, "config", "user.email", "t@example.com");
	git(dir, "config", "user.name", "T");
	git(dir, "config", "commit.gpgsign", "false");
	for (const path of Object.values(PLACE_FILE))
		if (change.kind !== "untracked" || path !== file)
			writeFileSync(join(dir, path), "base\n");
	git(dir, "add", "-A");
	git(dir, "commit", "-q", "-m", "base");
	writeFileSync(join(dir, file), "staged\n");
	if (change.kind === "staged" || change.kind === "both") git(dir, "add", file);
	if (change.kind === "both") writeFileSync(join(dir, file), "work\n");
	return dir;
}

describe("[control:sg-conformance-work-loss] the work-loss guard answers each row of the model", () => {
	test("workLoss gives the kind and the scope of each command row", () => {
		expect(MODEL.commands.map(codeRow)).toEqual(
			MODEL.commands.map(
				({ name, lost, scope }): Row =>
					lost === "none" ? { name, lost } : { name, lost, scope },
			),
		);
	});

	test.each(MODEL.changes)(
		"the destructive handler denies each command on %p exactly when CodeLost holds",
		(change) => {
			const env = { ASTACK_STATE_DIR: join(TEMP, "work-loss-state") };
			const dir = changedRepo(change);
			const verdicts = MODEL.commands.map((command) => ({
				command: command.name,
				change,
				code:
					destructive.run(
						{ kind: "shell", command: `git ${command.name}`, cwd: dir },
						{ ...context(dir, env), hooks: hookPolicy(undefined) },
					).kind === "deny",
				model: codeLost(command, [change]).length > 0,
			}));
			expect(verdicts.length).toBe(MODEL.commands.length);
			expect(verdicts.filter(({ code, model }) => code !== model)).toEqual([]);
			expect(verdicts.some(({ model }) => model)).toBe(true);
		},
	);
});

const PUSH_FORMS: Readonly<Record<string, readonly [string, string]>> = {
	head: ["git push", "git push --no-verify"],
	refs: ["git push --all", "git push --no-verify --all"],
	commit: ["git commit -m x", "git commit --no-verify -m x"],
};

describe("[control:sg-conformance-push] the push guard answers each target of the model", () => {
	test("a hook skip passes exactly when Push allows it", () => {
		const dir = join(TEMP, "push");
		mkdirSync(dir, { recursive: true });
		git(dir, "init", "-q", "-b", "main");
		git(dir, "config", "user.email", "t@example.com");
		git(dir, "config", "user.name", "T");
		mkdirSync(join(dir, ".claude"), { recursive: true });
		writeFileSync(join(dir, ".claude/pr-review-hardening.profile.md"), "x\n");
		git(dir, "add", ".");
		git(dir, "commit", "-q", "-m", "base");
		const head = git(dir, "rev-parse", "HEAD");
		const blob = git(
			dir,
			"rev-parse",
			"HEAD:.claude/pr-review-hardening.profile.md",
		);
		const states = [
			{ recorded: false, edited: false },
			{ recorded: true, edited: false },
			{ recorded: true, edited: true },
		].map(({ recorded, edited }) => {
			const env = {
				ASTACK_STATE_DIR: join(TEMP, `push-${recorded}-${edited}`),
			};
			if (recorded)
				saveGateRecord(env, {
					head,
					base: "main",
					baseSha: head,
					profile: edited ? "0".repeat(40) : blob,
					ran: [],
					skipped: [],
				});
			return { recorded, edited, env };
		});
		const verdicts = MODEL.targets.flatMap((target) =>
			states.flatMap(({ recorded, edited, env }) =>
				[false, true].map((skips) => {
					const command = oneOf(PUSH_FORMS, target)[skips ? 1 : 0] ?? "";
					return {
						target,
						recorded,
						edited,
						skips,
						code:
							destructive.run(
								{ kind: "shell", command, cwd: dir },
								{ ...context(dir, env), hooks: hookPolicy({ workflow: true }) },
							).kind !== "deny",
						model: push(skips, target, recorded, edited),
					};
				}),
			),
		);
		expect(verdicts.length).toBe(MODEL.targets.length * 6);
		expect(verdicts.filter(({ code, model }) => code !== model)).toEqual([]);
	});
});

const SHELL_HANDLERS: Readonly<Record<string, readonly string[]>> = {
	ste: ["ste-artifact"],
	types: ["types"],
	comments: ["comments"],
	workflow: ["duplicate-pr", "pr-body", "ticket"],
};

test("[control:sg-conformance-hook-policy] each hook input selects the model groups and both native guards for a shell call", () => {
	const shell = { kind: "shell", command: "true", cwd: TEMP } as const;
	const session = context(TEMP, {});
	for (const { input, checks } of MODEL.hooks) {
		const hooks = hookPolicy(input);
		expect({ input, hooks }).toEqual({ input, hooks: checks });
		const selected = judgeEach(HANDLERS, [shell], { ...session, hooks });
		const optional = Object.entries(checks).flatMap(([group, enabled]) =>
			enabled ? oneOf(SHELL_HANDLERS, group) : [],
		);
		expect(selected.map(({ handler }) => handler).sort()).toEqual(
			[...MODEL.nativeGuards, ...optional].sort(),
		);
	}
});

describe("[control:sg-conformance-scratch] isScratchPath answers each file fact of the model", () => {
	test("each fact gives the Scratch verdict of the model", () => {
		const temp = join(TEMP, "scratch", "tmp");
		const home = join(TEMP, "scratch", "home");
		const other = join(home, "project");
		mkdirSync(other, { recursive: true });
		const saved = process.env.TMPDIR;
		process.env.TMPDIR = temp;
		try {
			const verdicts = MODEL.files.map((fact, index) => {
				const base = join(fact.inTemp ? temp : home, `fact-${index}`);
				mkdirSync(join(base, "sub"), { recursive: true });
				if (fact.git) mkdirSync(join(base, ".git"));
				if (fact.marked) {
					mkdirSync(join(base, ".astack"));
					writeFileSync(join(base, ".astack/profile.json"), "{}\n");
				}
				const file = join(base, "sub", "probe.ts");
				writeFileSync(file, "export {};\n");
				return {
					fact,
					code: isScratchPath(fact.inProject ? base : other, file),
					model: scratch(fact),
				};
			});
			expect(verdicts.length).toBe(16);
			expect(verdicts.filter(({ code, model }) => code !== model)).toEqual([]);
			expect(verdicts.filter(({ model }) => model).length).toBe(2);
		} finally {
			if (saved === undefined) delete process.env.TMPDIR;
			else process.env.TMPDIR = saved;
		}
	});
});
