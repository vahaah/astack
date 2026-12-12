import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import fc from "fast-check";
import type {
	Context,
	Handler,
	Verdict,
} from "../../src/astack/hook/events.ts";
import { handler as destructive } from "../../src/astack/hook/handlers/destructive.ts";
import { mergeGuard } from "../../src/astack/hook/handlers/merge-guard.ts";
import { processPorts } from "../../src/astack/ports.ts";
import type { PullRequestState } from "../../src/astack/pr/github.ts";
import { DEFAULT_MERGE_PROFILE } from "../../src/astack/pr/profile.ts";

const root = mkdtempSync(join(tmpdir(), "astack-wrapper-law-"));
const repo = join(root, "repo");
afterAll(() => rmSync(root, { recursive: true, force: true }));

function git(...args: string[]): void {
	spawnSync("git", args, { cwd: repo });
}

mkdirSync(repo);
git("init", "-q", "-b", "feature");
git("config", "user.email", "t@example.com");
git("config", "user.name", "T");
writeFileSync(join(repo, "a.txt"), "a\n");
git("add", ".");
git("commit", "-q", "-m", "base");
writeFileSync(join(repo, "a.txt"), "b\n");
writeFileSync(join(repo, "scratch.txt"), "x\n");

const HEAD = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
const GREEN: PullRequestState = {
	number: 12,
	url: "https://github.com/o/r/pull/12",
	title: "feat: x",
	body: "Part of ABC-1\n\n## Why\nx",
	base: "main",
	head: HEAD,
	openThreads: 0,
	threadsListed: true,
	checks: "success",
	checkedHead: HEAD,
	authority: {
		kind: "committed",
		commit: HEAD,
		profile: DEFAULT_MERGE_PROFILE,
	},
};

const merge = mergeGuard(() => GREEN);

function context(event: Context["event"]): Context {
	return {
		tool: "claude-code",
		event,
		cwd: repo,
		projectDir: repo,
		env: { ASTACK_STATE_DIR: join(root, "state") },
		today: "2026-11-22",
		ports: processPorts(),
		session: "law",
	};
}

merge.run(
	{ kind: "prompt", text: "merge 12 when green", human: true, session: "law" },
	context("UserPromptSubmit"),
);

function verdict(guard: Handler, command: string): Verdict {
	return guard.run(
		{ kind: "shell", command, cwd: repo },
		context("PreToolUse"),
	);
}

const COMMANDS = [
	"git reset --hard",
	"git checkout .",
	"git clean -fd",
	"git push --no-verify",
	"git commit --no-verify -m x",
	"gh pr merge 12 --admin",
	"gh pr merge 12",
	"gh api -X PUT repos/o/r/pulls/12/merge",
	"git status",
	"git log --oneline",
	"gh pr view 12",
	"ls",
] as const;

const WRAPPERS = [
	"env",
	"env -i",
	"command",
	"command -p",
	"builtin",
	"exec",
	"time",
	"time -p",
	"nohup",
	"nice",
	"nice -n 5",
	"timeout 60",
	"timeout -s KILL 60",
	"sudo",
	"sudo -u root",
	"sudo -E",
	"sudo --preserve-env -u root",
	"doas",
	"doas -u root",
	"stdbuf -o0",
] as const;

const RESETS_ENV = new Set<string>([
	"env -i",
	"sudo",
	"sudo -u root",
	"doas",
	"doas -u root",
]);

const KEEPS_ENV = WRAPPERS.filter((wrapper) => !RESETS_ENV.has(wrapper));

const GUARDS: readonly (readonly [string, Handler, readonly string[]])[] = [
	["destructive", destructive, WRAPPERS],
	["merge-guard", merge, KEEPS_ENV],
];

function chains(list: readonly string[]) {
	return fc.array(fc.constantFrom(...list), { minLength: 1, maxLength: 3 });
}

describe("the wrapper law of the guards", () => {
	for (const [name, guard, list] of GUARDS) {
		test.each(COMMANDS)(
			`[control:sg-wrapper-law] ${name} keeps the verdict and reason of %s under wrappers and its decision under xargs`,
			(plain) => {
				const expected = verdict(guard, plain);
				fc.assert(
					fc.property(chains(list), (chain) => {
						expect(verdict(guard, `${chain.join(" ")} ${plain}`)).toEqual(
							expected,
						);
					}),
					{ numRuns: 15 },
				);
				fc.assert(
					fc.property(chains(list), (chain) => {
						expect(
							verdict(guard, `xargs ${chain.join(" ")} ${plain}`).kind,
						).toBe(expected.kind);
					}),
					{ numRuns: 10 },
				);
			},
		);
	}
});
