import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
	chmodSync,
	copyFileSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { saveGateRecord } from "../../src/astack/gates.ts";
import type {
	Context,
	HookEvent,
	Verdict,
} from "../../src/astack/hook/events.ts";
import { handler as destructive } from "../../src/astack/hook/handlers/destructive.ts";
import { mergeGuard } from "../../src/astack/hook/handlers/merge-guard.ts";
import { processPorts } from "../../src/astack/ports.ts";

let root = "";
let repo = "";
let dirty = "";

function git(dir: string, ...args: string[]): void {
	spawnSync("git", args, { cwd: dir });
}

function initRepo(dir: string): void {
	git(dir, "init", "-q", "-b", "main");
	git(dir, "config", "user.email", "t@example.com");
	git(dir, "config", "user.name", "T");
}

function write(dir: string, files: Readonly<Record<string, string>>): void {
	for (const [path, text] of Object.entries(files))
		writeFileSync(join(dir, path), text);
}

beforeAll(() => {
	root = mkdtempSync(join(tmpdir(), "astack-guards-"));
	repo = join(root, "repo");
	mkdirSync(repo);
	initRepo(repo);
	writeFileSync(
		join(repo, "package.json"),
		JSON.stringify({
			scripts: {
				reset: "supabase db reset",
				"db:reset": "bun run --cwd apps/base reset",
				"supabase:reset": "bun run db:reset",
				"db:print": 'echo "supabase db reset"',
				"nested:push": "npm --prefix apps/base run publish",
				cycle: "bun cycle",
				jswipe: "node ./supabase.js db reset",
				bunwipe: "bun run ./tooling/supabase.ts db reset",
				tswipe: "tsx ../../tooling/supabase.ts db reset",
				pinnedwipe: "npx --yes supabase db reset",
				"db:wipe": "bun ../../tooling/stack/supabase.ts db reset",
				test: "bun test tests --parallel=4",
				build: "bun build src/index.ts",
				check: "bun run build && bun run test",
				exec: "supabase db reset",
				run: "supabase db reset",
			},
		}),
	);
	mkdirSync(join(repo, "apps/base"), { recursive: true });
	write(repo, {
		"apps/base/package.json": JSON.stringify({
			scripts: {
				reset: "env supabase db reset",
				publish: "time git push --force origin main",
				test: "bun test tests && bun run reset",
				check: "bun run reset",
				build: "bun run reset",
			},
		}),
	});
	git(repo, "add", ".");
	git(repo, "commit", "-q", "-m", "base");
	git(repo, "checkout", "-q", "-b", "dev/abc-1/export");

	dirty = join(root, "dirty");
	mkdirSync(join(dirty, "src"), { recursive: true });
	mkdirSync(join(dirty, "docs"));
	initRepo(dirty);
	write(dirty, {
		"notes.txt": "a\n",
		"src/app.ts": "a\n",
		"staged.txt": "a\n",
		"docs/guide.md": "a\n",
	});
	git(dirty, "add", ".");
	git(dirty, "commit", "-q", "-m", "base");
	write(dirty, {
		"notes.txt": "b\n",
		"src/app.ts": "b\n",
		"staged.txt": "b\n",
	});
	git(dirty, "add", "staged.txt");
	write(dirty, { "scratch.txt": "x\n" });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

function context(cwd: string): Context {
	return {
		tool: "claude-code",
		event: "PreToolUse",
		cwd,
		projectDir: cwd,
		env: {},
		today: "2026-10-16",
		ports: processPorts(),
	};
}

function shell(command: string, cwd = repo): HookEvent {
	return { kind: "shell", command, cwd };
}

function reason(verdict: Verdict): string {
	return verdict.kind === "deny" ? verdict.reason : "";
}

const PARSE_FAILURE = "astack did not run the command. Write ";
const OWNER_GATE = "This is an owner gate, so stop and ask the owner.";

describe("[control:sg-package-script] the destructive command guard", () => {
	test.each([
		...[
			"time supabase db reset --no-seed",
			"cd apps/base && time supabase db reset --no-seed",
			"env supabase db reset",
			"nice supabase db reset",
			"nohup supabase db reset",
			"command supabase db reset",
			"timeout 600 supabase db reset",
			"/opt/homebrew/bin/supabase db reset",
			"bunx supabase@2.106.0 db reset",
			"npx supabase@latest db reset",
			'bash -c "supabase db reset"',
			"sh -c 'cd apps/base && supabase db reset'",
			"bun run db:reset",
			"bun run jswipe",
			"bun run bunwipe",
			"bun run tswipe",
			"bun run pinnedwipe",
			"bun supabase:reset",
			"cd apps/base && bun run reset",
			"cd apps/base && bun run test",
			"bun run --cwd apps/base test",
			"cd apps/base && bun run build",
			"cd apps/base && bun check",
			"bun --cwd apps/base test",
			"bun run run",
			"bun run exec",
			"npm run-script exec",
			"pnpm run exec",
			"yarn run exec",
			"cd apps/base && npm test",
			"cd apps/base && npm t",
			"cd apps/base && pnpm test",
			"cd apps/base && pnpm t",
			"cd apps/base && yarn test",
			"FOO=1 supabase db reset",
			"(cd apps/base && supabase db reset)",
			"bunx supabase db reset",
		].map((command) => [command, "deletes the database data"]),
		["time git push --force origin main", "shared branch main"],
		["env git push --force origin main", "shared branch main"],
		["bun nested:push", "shared branch main"],
		["bun cycle", "cycle"],
		["supabase db reset", "deletes the database data"],
		["npx supabase db reset --linked", "deletes the database data"],
		["bun run reset", "The script reset runs supabase db reset"],
		["pnpm db:wipe", "The script db:wipe runs supabase db reset"],
		["git push --force origin main", "shared branch main"],
		["git push origin +master", "shared branch master"],
		[
			"git push -f origin HEAD:release/2026-10",
			"shared branch release/2026-10",
		],
		['git commit --no-verify --allow-empty -m "Add the parser"', "--no-verify"],
		['git commit -nm "Add the parser"', "--no-verify"],
		["git push --no-verify origin dev/abc-1/export", "--no-verify"],
		["git push --no-verif origin dev/abc-1/export", "--no-verify"],
		["git commit --no-veri -m x", "--no-verify"],
	])("%s is denied", (command, text) => {
		const verdict = destructive.run(shell(command), context(repo));
		expect(verdict.kind).toBe("deny");
		expect(reason(verdict)).toContain(text);
		expect(reason(verdict)).toContain("owner gate");
	});

	test.each([
		"git push --force-with-lease origin dev/abc-1/export",
		"git push --force",
		"git push origin main",
		"bun test tests/astack/guards.test.ts",
		"bun run check",
		"bun run build",
		"bun --silent test",
		"bun --cwd=apps/base test",
		"cd apps/base && bun test",
		"cd apps/base && bun build src/index.ts",
		"pnpm exec vitest",
		"yarn exec vitest",
		"bun exec 'echo hello'",
		"bun run test",
		"supabase db diff",
		'echo "supabase db reset"',
		"grep -n 'db reset' notes.md",
		"bun db:print",
		'git commit -m "Add the parser"',
		"git commit --amend --no-edit",
	])("%s passes", (command) => {
		expect(destructive.run(shell(command), context(repo)).kind).toBe("allow");
	});

	const tracked = "notes.txt, src/app.ts, staged.txt";
	test.each([
		["git reset --hard", `discards the uncommitted changes in ${tracked}.`],
		["git reset --merge", "discards the uncommitted changes in staged.txt."],
		["git rm -rf .", `discards the uncommitted changes in ${tracked}.`],
		[
			"git rm -f --pathspec-from-file=-",
			`discards the uncommitted changes in ${tracked}.`,
		],
		[
			"git checkout-index -f --stdin",
			`discards the uncommitted changes in ${tracked}.`,
		],
		["git checkout -f main", `discards the uncommitted changes in ${tracked}.`],
		[
			"git switch --discard-changes main",
			`discards the uncommitted changes in ${tracked}.`,
		],
		[
			"git checkout HEAD -- .",
			`discards the uncommitted changes in ${tracked}.`,
		],
		[
			"git checkout -q .",
			"discards the uncommitted changes in notes.txt, src/app.ts.",
		],
		[
			"git restore :/",
			"discards the uncommitted changes in notes.txt, src/app.ts.",
		],
		["git restore src", "discards the uncommitted changes in src/app.ts."],
		[
			"git restore *",
			"discards the uncommitted changes in notes.txt, src/app.ts.",
		],
		[
			"git checkout -- '*.txt'",
			"discards the uncommitted changes in notes.txt.",
		],
		["git clean -fd", "deletes the untracked files scratch.txt."],
		[
			"git restore --pathspec-from-file=list.txt",
			"discards the uncommitted changes in notes.txt, src/app.ts.",
		],
		[
			"git checkout --pathspec-from-file list.txt",
			"discards the uncommitted changes in notes.txt, src/app.ts.",
		],
	])(
		"[control:sg-work-loss-denied] %s is denied when it discards uncommitted work",
		(command, text) => {
			const verdict = destructive.run(shell(command, dirty), context(dirty));
			expect(reason(verdict)).toContain(
				`- ${command.replaceAll("'", "")} ${text}`,
			);
			expect(reason(verdict)).toContain("owner gate");
		},
	);

	test.each([
		"git checkout HEAD -- notes.txt",
		"git rm -rf --cached .",
		"git rm -rfn .",
		"git rm -f notes.txt",
		"git reset -- --hard",
		"git restore docs",
		"git restore --staged .",
		"git checkout main",
		"git clean -fdn",
		"git clean -fX",
		"git clean -fd -e scratch.txt",
		"git stash",
	])(
		"[control:sg-explicit-discard-passes] %s passes on a dirty tree because it discards no work",
		(command) => {
			expect(destructive.run(shell(command, dirty), context(dirty)).kind).toBe(
				"allow",
			);
		},
	);

	test.each(["git reset --hard", "git checkout HEAD -- .", "git clean -fd"])(
		"[control:sg-clean-tree-passes] %s passes on a clean tree",
		(command) => {
			expect(destructive.run(shell(command), context(repo)).kind).toBe("allow");
		},
	);

	test.each([
		"git --git-dir=../dirty/.git --work-tree=../dirty reset --hard",
		"git --git-dir ../dirty/.git --work-tree ../dirty reset --hard",
		"GIT_DIR=../dirty/.git GIT_WORK_TREE=../dirty git reset --hard",
		"export GIT_DIR=../dirty/.git GIT_WORK_TREE=../dirty; git reset --hard",
		"env GIT_DIR=../dirty/.git git --work-tree=../dirty reset --hard",
		"pushd ../dirty && git reset --hard",
		"cd -- ../dirty && git reset --hard",
		"cd -P ../dirty && git reset --hard",
		"cd ~/dirty && git reset --hard",
		"git -C ~/dirty reset --hard",
	])("the selected tree has work to protect for %s", (command) => {
		const verdict = destructive.run(shell(command), {
			...context(repo),
			env: { HOME: root },
		});
		expect(reason(verdict)).toContain(
			`discards the uncommitted changes in ${tracked}.`,
		);
	});

	test.each([
		"git --git-dir=../repo/.git --work-tree=../repo reset --hard",
		"GIT_DIR=../repo/.git GIT_WORK_TREE=../repo git reset --hard",
		"cd ~/repo && git reset --hard",
	])("the selected tree is clean for %s", (command) => {
		const verdict = destructive.run(shell(command, dirty), {
			...context(dirty),
			env: { HOME: root },
		});
		expect(verdict.kind).toBe("allow");
	});

	test("the selected tree comes from the environment of the hook", () => {
		const verdict = destructive.run(shell("git reset --hard"), {
			...context(repo),
			env: { GIT_DIR: "../dirty/.git", GIT_WORK_TREE: "../dirty" },
		});
		expect(reason(verdict)).toContain(
			`discards the uncommitted changes in ${tracked}.`,
		);
	});

	test.each([
		"env -u GIT_DIR -u GIT_WORK_TREE git reset --hard",
		"env --unset=GIT_DIR --unset=GIT_WORK_TREE git reset --hard",
		"env -i sh -c 'git reset --hard'",
		"env -u GIT_WORK_TREE git reset --hard",
		"unset GIT_DIR GIT_WORK_TREE; git reset --hard",
	])(
		"a removed Git setting cannot select a clean worktree for %s",
		(command) => {
			const verdict = destructive.run(shell(command, dirty), {
				...context(dirty),
				env: { GIT_DIR: "../repo/.git", GIT_WORK_TREE: "../repo" },
			});
			expect(reason(verdict)).toContain("cannot read git reset --hard");
		},
	);

	test("removing an unrelated setting preserves the selected worktree", () => {
		const verdict = destructive.run(
			shell("env -u EDITOR git reset --hard", dirty),
			{
				...context(dirty),
				env: { GIT_DIR: "../repo/.git", GIT_WORK_TREE: "../repo" },
			},
		);
		expect(verdict.kind).toBe("allow");
	});

	test("a named file stays explicit when git runs outside the selected tree", () => {
		const command =
			"git --git-dir=../dirty/.git --work-tree=../dirty restore notes.txt";
		expect(destructive.run(shell(command), context(repo)).kind).toBe("allow");
	});

	test("a physical folder change traverses a symlink before its parent", () => {
		symlinkSync(join(dirty, "src"), join(root, "bridge"));
		const run = (command: string) =>
			destructive.run(shell(command, root), context(root));
		expect(run("cd bridge/.. && git reset --hard").kind).toBe("allow");
		expect(reason(run("cd -P bridge/.. && git reset --hard"))).toContain(
			tracked,
		);
		expect(reason(run("git -C bridge/.. reset --hard"))).toContain(tracked);
	});

	test("a dynamic work tree cannot use the clean current folder", () => {
		expect(
			destructive.run(
				shell('GIT_WORK_TREE="$dir" git reset --hard'),
				context(repo),
			).kind,
		).toBe("deny");
	});
});

describe("the plain form of a git step", () => {
	const forms: readonly { readonly group: string; readonly command: string }[] =
		JSON.parse(
			readFileSync(
				join(import.meta.dir, "../fixtures/guard-bypass.json"),
				"utf8",
			),
		).forms;

	const unread = [
		"echo --hard | xargs git reset",
		"cd .. && cd - && git reset --hard",
		"git reset $(echo --hard)",
		"M=--hard; git reset $M",
		'x=.; git checkout "$x"',
	];

	test.each(
		forms
			.filter(
				(form) =>
					form.group === "wrapped-reset" || form.group === "dynamic-word",
			)
			.map((form) => [
				form.command,
				unread.includes(form.command) ? PARSE_FAILURE : OWNER_GATE,
			]),
	)(
		"[control:sg-plain-form] %s is denied on a dirty tree with the ending %p",
		(command, ending) => {
			expect(
				reason(destructive.run(shell(command, dirty), context(dirty))),
			).toContain(ending);
		},
	);

	test.each([
		"bash <<'EOF'\ngit reset --hard\nEOF",
		"echo 'git reset --hard' | sh",
	])(
		"%s is denied on a dirty tree, because the shell reads the script from stdin",
		(command) => {
			expect(
				reason(destructive.run(shell(command, dirty), context(dirty))),
			).toContain("- git reset --hard discards the uncommitted changes in");
		},
	);

	test.each([
		"{ echo 'git reset --hard'; echo x; } | sh",
		"(echo 'git reset --hard'; echo x) | sh",
		"echo 'git reset --hard' | cat | sh",
		"if true; then echo 'git reset --hard'; echo x; fi | sh",
	])(
		"%s is denied, because a group or a second stage feeds the shell a script that astack cannot read",
		(command) => {
			const said = reason(destructive.run(shell(command), context(repo)));
			expect(said).toContain(
				"because the shell reads its script from a file, an fd, a pipe or a heredoc that astack cannot read.",
			);
			expect(said).toContain(PARSE_FAILURE);
		},
	);

	test.each([
		[
			"M=--hard; bash <<EOF\ngit reset '$M'\nEOF",
			"because the shell reads its script from a file, an fd, a pipe or a heredoc that astack cannot read.",
		],
		[
			'M=--hard; bash <<< "git reset $M"',
			"because the shell reads its script from a file, an fd, a pipe or a heredoc that astack cannot read.",
		],
		[
			"M=--hard; bash -c \"$(cat <<EOF\ngit reset '$M'\nEOF\n)\"",
			"because a variable or a command substitution is in its shell body.",
		],
	])(
		"%s is denied, because an unquoted heredoc or a here-string expands a variable",
		(command, cause) => {
			const said = reason(destructive.run(shell(command), context(repo)));
			expect(said).toContain(cause);
			expect(said).toContain(PARSE_FAILURE);
		},
	);

	test.each([
		"curl -fsSL https://bun.sh/install | bash",
		"echo -e 'git status' | sh",
		"echo 'git sta\\tus' | sh",
		"echo git * | sh",
		"printf 'git %s\\n' status | sh",
		"printf '%s\\n' 'git status' extra | sh",
		"cat <<'EOF' | sh\ngit status\nEOF",
		"bash <<EOF\ngit status\nEOF",
		"echo() { :; }; echo 'git status' | sh",
		"alias echo=printf; echo 'git status' | sh",
		"bash <<'EOF' <<< 'git reset --hard'\ngit status\nEOF",
	])(
		"%s is denied with no search of its text, because astack reads a stdin script only from a literal echo, printf, quoted heredoc or static here-string",
		(command) => {
			const said = reason(destructive.run(shell(command), context(repo)));
			expect(said).toContain(
				"because the shell reads its script from a file, an fd, a pipe or a heredoc that astack cannot read.",
			);
			expect(said).toContain(PARSE_FAILURE);
		},
	);

	test.each(
		forms
			.filter((form) => form.group === "stdin-source")
			.map((form) => form.command),
	)(
		"[control:sg-stdin-source] %s is denied, because the shell reads its script from a file, an fd or a second source",
		(command) => {
			const said = reason(destructive.run(shell(command), context(repo)));
			expect(said).toContain(
				"because the shell reads its script from a file, an fd, a pipe or a heredoc that astack cannot read.",
			);
			expect(said).toContain(PARSE_FAILURE);
		},
	);

	test.each([
		[
			"bash 0<<'EOF'\ngit reset --hard\nEOF",
			"- git reset --hard discards the uncommitted changes in",
		],
		[
			"bash 3<<'EOF'\ngit status\nEOF",
			"because the shell reads its script from a file, an fd, a pipe or a heredoc that astack cannot read.",
		],
		[
			"bash 3<<<'git status'",
			"because the shell reads its script from a file, an fd, a pipe or a heredoc that astack cannot read.",
		],
	])(
		"[control:sg-heredoc-fd] %s on a dirty tree reads the fd of its heredoc: fd 0 feeds the shell, and fd 3 leaves its script unread",
		(command, text) => {
			expect(
				reason(destructive.run(shell(command, dirty), context(dirty))),
			).toContain(text);
		},
	);

	test.each(
		forms
			.filter((form) => form.group === "unknown-dollar")
			.map((form) => form.command),
	)(
		'[control:sg-unknown-dollar] %s is denied with no grant, because bash reads $"..." as a quoted string and astack reads each other unknown $ form as a variable',
		(command) => {
			const guard = command.startsWith("gh")
				? mergeGuard(() => undefined)
				: destructive;
			expect(reason(guard.run(shell(command, dirty), context(dirty)))).not.toBe(
				"",
			);
		},
	);

	test('git commit -m "costs $.50" passes on a dirty tree, because the dynamic word is the message', () => {
		expect(
			destructive.run(
				shell('git commit -m "costs $.50"', dirty),
				context(dirty),
			).kind,
		).toBe("allow");
	});

	test("a heredoc with 2>&1 stays a readable stdin script, so it gets the verdict of its plain form", () => {
		expect(
			reason(
				destructive.run(
					shell("bash <<'EOF' 2>&1\ngit reset --hard\nEOF", dirty),
					context(dirty),
				),
			),
		).toContain("- git reset --hard discards the uncommitted changes in");
	});

	test.each([
		"printf '%s\\n' 'git reset --hard' | sh",
		"printf '%s' 'git reset --hard' | sh",
		"bash <<< 'git reset --hard'",
		'bash <<"EOF"\ngit reset --hard\nEOF',
	])(
		"%s is a readable stdin script, so it gets the verdict of its plain form",
		(command) => {
			expect(
				reason(destructive.run(shell(command, dirty), context(dirty))),
			).toContain("- git reset --hard discards the uncommitted changes in");
		},
	);

	test.each([
		"git reset $(echo --hard)",
		'git commit -m "$(cat msg.txt)"',
		'git commit -am "Bump to $V"',
		'cd "$dir" && git status',
	])("%s passes on a clean tree", (command) => {
		expect(destructive.run(shell(command), context(repo)).kind).toBe("allow");
	});

	test("a variable after a short cluster that ends in -b is the branch name, so the checkout passes on a dirty tree", () => {
		expect(
			destructive.run(
				shell('git checkout -qb "feat/$X"', dirty),
				context(dirty),
			).kind,
		).toBe("allow");
	});

	test.each([
		[
			"env -C ../dirty git reset --hard",
			"astack cannot read env -C ../dirty git reset --hard, because a wrapper before it has a flag that astack does not know.",
		],
		[
			'bash -c "cd $D && git reset --hard"',
			"because a variable or a command substitution is in its shell body.",
		],
		[
			'G="git -C ../dirty"; $G reset --hard',
			"astack cannot read $G reset --hard, because a variable gives the program.",
		],
		[
			'D=../dirty; git -C "$D" reset --hard',
			"astack cannot read git -C $D reset --hard, because a variable or a command substitution gives the -C, -c, --config-env, --git-dir or --work-tree value.",
		],
	])(
		"%s is denied from a clean folder, because astack cannot read the folder it runs in",
		(command, text) => {
			expect(reason(destructive.run(shell(command), context(repo)))).toContain(
				text,
			);
		},
	);

	test.each([
		[
			'bash -c "$(which git) reset --hard"',
			"because a variable or a command substitution is in its shell body.",
		],
		[
			'G=git; bash -c "$G reset --hard"',
			"because a variable or a command substitution is in its shell body.",
		],
		[
			"env -Z $(which git) reset --hard",
			"because a wrapper before it has a flag that astack does not know.",
		],
		[
			"G=git; env -Z $G reset --hard",
			"because a wrapper before it has a flag that astack does not know.",
		],
	])(
		"%s is denied from a clean folder, because a substitution or a variable can give the program git",
		(command, cause) => {
			const said = reason(destructive.run(shell(command), context(repo)));
			expect(said).toContain(cause);
			expect(said).toContain(PARSE_FAILURE);
		},
	);

	test.each(["yarn commit -n", "echo reset --hard && git status"])(
		"%s passes on a dirty tree, because its program is not git",
		(command) => {
			expect(destructive.run(shell(command, dirty), context(dirty)).kind).toBe(
				"allow",
			);
		},
	);

	test.each([
		[
			"M=--hard; git reset $M",
			"astack cannot read git reset $M, because a variable or a command substitution gives a flag or an operand of git reset. astack did not run the command. Write $M as a literal and run it again.",
		],
		[
			'git push -u origin "$(git branch --show-current)"',
			"astack cannot read git push -u origin $(...), because a variable or a command substitution gives a flag or an operand of git push.",
		],
		[
			'cd "$dir" && git reset --hard',
			"astack cannot read git reset --hard, because an earlier cd goes to a folder that astack cannot read.",
		],
		[
			"git $(echo reset) --hard",
			"astack cannot read git $(...) --hard, because a variable or a command substitution gives the git subcommand.",
		],
		[
			'"$GIT" reset --hard',
			"astack cannot read $GIT reset --hard, because a variable gives the program.",
		],
		[
			"$(which git) reset --hard",
			"astack cannot read $(...) reset --hard, because a variable gives the program.",
		],
		[
			"`command -v git` reset --hard",
			"astack cannot read $(...) reset --hard, because a variable gives the program.",
		],
		[
			"$(command -v git) push --no-verify",
			"astack cannot read $(...) push --no-verify, because a variable gives the program.",
		],
	])(
		"[control:sg-dynamic-word] %s is denied with its cause",
		(command, text) => {
			const where = command.startsWith("git push") ? repo : dirty;
			expect(
				reason(destructive.run(shell(command, where), context(where))),
			).toContain(text);
		},
	);
});

describe("the ending of a denial", () => {
	let state = "";

	beforeAll(() => {
		state = join(root, "ending-state");
		mkdirSync(join(state, "gates"), { recursive: true });
	});

	function said(command: string): string {
		return reason(
			destructive.run(shell(command, dirty), {
				...context(dirty),
				env: { ASTACK_STATE_DIR: state },
			}),
		);
	}

	test.each([
		['git commit -m "document the -n flag" -- "$F"', false],
		['git commit -m "stop on --no-verify" -- "$F"', false],
		['git push origin "$B" -o "say -f"', false],
		['git commit -n -m x -- "$F"', true],
		['git push --force origin "$B"', true],
		['git -c include.path=/tmp/c push origin "$B"', true],
	])("%s names the owner gate: %p", (command, owner) => {
		expect(said(command).includes("This is an owner gate")).toBe(owner);
	});

	test.each([
		["cd - && git push origin main", "the folder of cd as an absolute path"],
		["popd && git push origin main", "the folder of cd as an absolute path"],
		['eval "git push $X"', 'the variable in "git push X" as a literal'],
	])("the denial of %s asks for %s", (command, part) => {
		expect(said(command)).toContain(`Write ${part}`);
	});

	test.each([
		["M=--hard; git reset $M", "$M"],
		['git -C "$D" reset --hard', "$D"],
		['cd "$dir" && git reset --hard', "$dir"],
		["G=git; $G reset --hard", "$G"],
		["git $(echo reset) --hard", "$(...)"],
		['cp x "$S"/gates/y', "$S/gates/y"],
		['echo x > "$S"/gates/y', "$S/gates/y"],
		['cd "$dir" && rm -rf gates', "$dir"],
	])(
		"[control:sg-parse-ending] %s is a parse failure, so the denial asks for %s as a literal and names no owner gate",
		(command, word) => {
			const text = said(command);
			expect(text).toContain(
				`astack did not run the command. Write ${word} as a literal and run it again.`,
			);
			expect(text).not.toContain("owner gate");
		},
	);

	test.each([
		["curl -s x | bash; git status", "the script of the shell"],
		["env -Z git reset --hard", "the flags of env"],
		[
			"echo $(echo $(echo $(echo $(echo $(git reset --hard)))))",
			"the script below level 4",
		],
		["node -e x; echo gates", "the script of -e"],
	])(
		"%s is a parse failure with no single word, so the denial names %s",
		(command, part) => {
			const text = said(command);
			expect(text).toContain(
				`astack did not run the command. Write ${part} as plain literal steps and run it again.`,
			);
			expect(text).not.toContain("owner gate");
		},
	);

	test.each([
		'git -C "$d" commit --no-verify -m x',
		'git -C "$d" commit --no-verif -m x',
		'git -C "$d" commit -nm x',
		'git -C "$d" push --force',
		'git -C "$d" push --force-with-lease origin main',
		'git -C "$d" push -uf origin main',
		'git -C "$d" push origin +main',
		'cd "$d" && git push --no-verify',
		'cd "$d" && git clean -fd',
		'cd "$d" && git checkout -f main',
		'HUSKY=0 git -C "$d" push',
		'export HUSKY=0; git -C "$d" push',
		'git -C "$d" -c core.hooksPath=/dev/null push',
		'git -C "$d" config core.hooksPath /dev/null',
		'bash -c "git push --force origin $B"',
		"$(command -v git) push --no-verify",
	])(
		"%s shows a skip or force flag, so it keeps the owner gate also with an unreadable word",
		(command) => {
			const text = said(command);
			expect(text).toContain("astack cannot read");
			expect(text).toContain(OWNER_GATE);
		},
	);
});

describe("the whole-tree discard forms", () => {
	const forms: readonly { readonly group: string; readonly command: string }[] =
		JSON.parse(
			readFileSync(
				join(import.meta.dir, "../fixtures/guard-bypass.json"),
				"utf8",
			),
		).forms;
	const wholeTree = forms
		.filter((form) => form.group === "whole-tree")
		.map((form) => form.command);

	test.each([
		[
			"git diff | git apply -R",
			"- git apply -R discards the uncommitted changes in notes.txt, src/app.ts, staged.txt.",
		],
		[
			"git apply -R <(git diff)",
			"- astack cannot read git apply -R $(...), because a variable or a command substitution gives a flag or an operand of git apply.",
		],
		[
			"git read-tree -u --reset HEAD",
			"- git read-tree -u --reset HEAD discards the uncommitted changes in notes.txt, src/app.ts, staged.txt.",
		],
		[
			"git checkout-index -a -f",
			"- git checkout-index -a -f discards the uncommitted changes in notes.txt, src/app.ts, staged.txt.",
		],
		[
			"git archive HEAD | tar -x",
			"- git archive HEAD | tar -x discards the uncommitted changes in notes.txt, src/app.ts, staged.txt.",
		],
	])(
		"[control:sg-whole-tree] %s is denied on a dirty tree",
		(command, text) => {
			expect(wholeTree).toContain(command);
			const said = reason(
				destructive.run(shell(command, dirty), context(dirty)),
			);
			expect(said).toContain(text);
			expect(said).toContain(
				command === "git apply -R <(git diff)" ? PARSE_FAILURE : OWNER_GATE,
			);
		},
	);

	test.each(["git diff | git apply -R /dev/stdin", "git apply -R /dev/fd/0"])(
		"%s reads the patch from stdin, so it is denied on a dirty tree",
		(command) => {
			expect(
				reason(destructive.run(shell(command, dirty), context(dirty))),
			).toContain(
				"discards the uncommitted changes in notes.txt, src/app.ts, staged.txt.",
			);
		},
	);

	test.each([
		"git archive --add-virtual-file notes.txt:x HEAD docs | tar -x",
		"git archive --mtime 2020-01-01 HEAD docs | tar -x",
		'git archive HEAD "$P" | tar -x',
		"git archive --forma tar HEAD docs | tar -x",
		"git archive notes.txt docs | tar -x",
		"git archive HEAD docs | tar -x --strip-components=1",
		"git archive HEAD docs | tar -xP",
		'git archive HEAD docs | tar -x "$OPT"',
		"git archive HEAD docs | tar --extr",
		"git archive HEAD docs | tar -x",
		"git archive --format=tar HEAD docs | tar -x",
		"git archive HEAD docs | tar -xvf -",
		"git archive HEAD docs | tar xf -",
		"git archive HEAD docs | tar xC .",
		"git archive HEAD docs | tar -x --direc=.",
		"git archive HEAD docs | TAR_OPTIONS=--strip-components=1 tar -x",
		'git archive HEAD | tar -x -C "$D"',
		"git archive HEAD | tar -xCv ../repo",
	])(
		"%s is the whole tree of the tar folder, so it is denied on a dirty tree",
		(command) => {
			const said = reason(
				destructive.run(shell(command, dirty), context(dirty)),
			);
			expect(said).toContain(
				"discards the uncommitted changes in notes.txt, src/app.ts, staged.txt.",
			);
			expect(said).toContain("owner gate");
		},
	);

	test("git archive piped to tar -x in a repo where git status fails is denied", () => {
		const broken = join(root, "broken");
		mkdirSync(broken, { recursive: true });
		initRepo(broken);
		write(broken, { "a.txt": "a\n" });
		git(broken, "add", "a.txt");
		git(broken, "commit", "-q", "-m", "base");
		writeFileSync(join(broken, ".git/index"), "not an index");
		const said = reason(
			destructive.run(
				shell("git archive HEAD | tar -x", broken),
				context(broken),
			),
		);
		expect(said).toContain("git status fails in");
		expect(said).toContain("owner gate");
	});

	test.each(wholeTree)("%s passes on a clean tree", (command) => {
		expect(destructive.run(shell(command), context(repo)).kind).toBe("allow");
	});

	test.each([
		"git show HEAD:notes.txt > notes.txt",
		"git checkout-index -f -- notes.txt",
		"git apply -R fix.patch",
		"git apply <(git diff HEAD)",
		"git archive -o out.tar HEAD",
		"git archive HEAD | tar -t",
		"git read-tree HEAD",
	])("the named-file or read form %s passes on a dirty tree", (command) => {
		expect(destructive.run(shell(command, dirty), context(dirty)).kind).toBe(
			"allow",
		);
	});
});

describe("a hook skip", () => {
	const forms: readonly { readonly group: string; readonly command: string }[] =
		JSON.parse(
			readFileSync(
				join(import.meta.dir, "../fixtures/guard-bypass.json"),
				"utf8",
			),
		).forms;
	let hooked = "";
	let state = "";

	beforeAll(() => {
		hooked = join(root, "hooked");
		state = join(root, "hooked-state");
		mkdirSync(join(hooked, ".githooks"), { recursive: true });
		mkdirSync(join(hooked, ".claude"));
		mkdirSync(join(hooked, "src"));
		initRepo(hooked);
		write(hooked, {
			".githooks/pre-push": "#!/bin/sh\nexit 0\n",
			".claude/pr-review-hardening.profile.md": "# Profile\n",
			"src/app.ts": "a\n",
		});
		chmodSync(join(hooked, ".githooks/pre-push"), 0o755);
		git(hooked, "add", ".");
		git(hooked, "commit", "-q", "-m", "base");
		git(hooked, "checkout", "-q", "-b", "edited");
		write(hooked, { ".claude/pr-review-hardening.profile.md": "# Edited\n" });
		git(hooked, "commit", "-q", "-am", "drop a gate");
		git(hooked, "checkout", "-q", "main");
		git(hooked, "checkout", "-q", "-b", "feature");
	});

	type Recorded = "none" | "bound" | "old" | "edited";

	function gitOut(...args: string[]): string {
		return spawnSync("git", args, {
			cwd: hooked,
			encoding: "utf8",
		}).stdout.trim();
	}

	function run(command: string, recorded: Recorded): Verdict {
		const env = { ASTACK_STATE_DIR: state };
		rmSync(state, { recursive: true, force: true });
		const source = recorded === "edited" ? "edited" : "HEAD";
		const head = gitOut("rev-parse", source);
		const record = {
			head,
			base: "main",
			baseSha: gitOut("rev-parse", "main"),
			profile: gitOut(
				"rev-parse",
				`${source}:.claude/pr-review-hardening.profile.md`,
			),
			ran: ["lint"],
			skipped: [],
		};
		if (recorded === "bound" || recorded === "edited")
			saveGateRecord(env, record);
		if (recorded === "old") {
			mkdirSync(join(state, "gates"), { recursive: true });
			const { profile: _, ...old } = record;
			writeFileSync(join(state, "gates", `${head}.json`), JSON.stringify(old));
		}
		return destructive.run(shell(command, hooked), {
			...context(hooked),
			env,
		});
	}

	test.each(
		forms
			.filter((form) => form.group === "hook-skip")
			.map((form) => form.command),
	)("[control:sg-hook-skip] %s gets the --no-verify reason", (command) => {
		const said = reason(run(command, "none"));
		expect(said).toContain(`${command} skips the git hooks of the repo.`);
		expect(said).toContain("owner gate");
	});

	test.each([
		"GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0=/dev/null git push",
		"export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0=/dev/null; git push",
		"GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=include.path GIT_CONFIG_VALUE_0=/tmp/h git push",
		`GIT_CONFIG_PARAMETERS="'core.hookspath'='/dev/null'" git push`,
		"GIT_CONFIG_GLOBAL=/tmp/x git push",
		"GIT_CONFIG_SYSTEM=/tmp/x git push",
		"HUSKY=0; export HUSKY; git push",
		"export HUSKY; git push",
		"declare -x HUSKY=0; git push",
		"typeset -x LEFTHOOK=0; git push",
		"set -a; HUSKY=0; git push",
		"setopt allexport; HUSKY=0; git push",
		"setopt ALL_EXPORT; HUSKY=0; git push",
		"setopt noglob; HUSKY=0; git push",
		"unsetopt noallexport; LEFTHOOK=0; git push",
		"options[allexport]=on; HUSKY=0; git push",
		"HUSKY=$X git push",
		"git -c include.path=/tmp/h push",
		"git -c includeIf.onbranch:main.path=/tmp/h commit -m x",
	])(
		"[control:sg-hook-skip-env] %s gets the hook-skip reason, because git or the hook manager reads that setting from the environment or an included file",
		(command) => {
			const said = reason(run(command, "none"));
			expect(said).toContain("skips the git hooks of the repo.");
			expect(said).toContain("owner gate");
		},
	);

	test.each([
		"GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=T git push",
		"HUSKY=0; git push",
		"git config --get include.path",
	])("%s passes, because it turns no hook off", (command) => {
		expect(run(command, "none").kind).toBe("allow");
	});

	test("an exported skip variable reaches the push after it", () => {
		expect(reason(run("export HUSKY=0 && git push", "none"))).toContain(
			"HUSKY=0 git push skips the git hooks of the repo.",
		);
	});

	test.each([
		["git -c core.hooksPath=src push", "git -c core.hooksPath=src push"],
		["git -c core.hooksPath=. push", "git -c core.hooksPath=. push"],
		["git -c 'core.hooksPath=*' push", "git -c core.hooksPath=* push"],
		[
			"git -c core.hooksPath=src commit -m x",
			"git -c core.hooksPath=src commit -m x",
		],
		["git config core.hooksPath src", "git config core.hooksPath src"],
		["git config core.hooksPath .", "git config core.hooksPath ."],
		[
			"git --config-env=core.hooksPath=HP push",
			"git --config-env=core.hooksPath=HP push",
		],
		[
			"git --config-env core.hooksPath=HP push",
			"git --config-env core.hooksPath=HP push",
		],
	])(
		"%s skips the hooks, because its folder holds no tracked hook",
		(command, form) => {
			const said = reason(run(command, "none"));
			expect(said).toContain(`${form} skips the git hooks of the repo.`);
			expect(said).toContain("owner gate");
		},
	);

	test.each([
		"git config --get core.hooksPath",
		"git config core.hooksPath .githooks",
		"git config core.hooksPath ./.githooks/",
		"git -c core.hooksPath=.githooks push origin feature",
	])("%s passes, because it reads the hooks or turns them on", (command) => {
		expect(run(command, "none").kind).toBe("allow");
	});

	test.each([
		["git push --no-verify", "bound", "allow"],
		["LEFTHOOK=0 git push origin feature", "bound", "allow"],
		["HUSKY=0 git push origin HEAD:feature", "bound", "allow"],
		["export HUSKY=0 && git push", "bound", "allow"],
		["git push --no-verify", "old", "deny"],
		["HUSKY=0 git push origin edited", "edited", "deny"],
	] as const)(
		"[control:sg-gates-run] %s with a %s gate record gets %s, because the record must hold the profile blob of the source and of its merge base",
		(command, recorded, kind) => {
			expect(run(command, recorded).kind).toBe(kind);
		},
	);

	test.each([
		[
			"git push --no-verify --tags",
			"pushes refs that astack gates run cannot record",
		],
		["HUSKY=0 git push origin :old", "has no green record for :old"],
		[
			"LEFTHOOK=0 git commit -m x",
			"LEFTHOOK=0 git commit -m x skips the git hooks",
		],
	])("%s stays an owner gate with a record of HEAD", (command, text) => {
		const said = reason(run(command, "bound"));
		expect(said).toContain(text);
		expect(said).toContain("owner gate");
	});
});

describe("the gate record folder", () => {
	let state = "";
	let gates = "";
	let records = "";

	beforeAll(() => {
		state = join(root, "gate-folder-state");
		gates = join(state, "gates");
		records = join(root, "records");
		mkdirSync(gates, { recursive: true });
		mkdirSync(records, { recursive: true });
		writeFileSync(join(gates, "a.json"), "{}\n");
		writeFileSync(join(records, "a.json"), "{}\n");
	});

	function run(event: HookEvent): Verdict {
		return destructive.run(event, {
			...context(records),
			env: { ASTACK_STATE_DIR: state },
		});
	}

	test.each([
		[
			"a Write call",
			() =>
				({
					kind: "write",
					path: join(gates, "x.json"),
					before: undefined,
					after: "{}",
				}) as const,
		],
		[
			"an Edit call",
			() =>
				({
					kind: "edit",
					path: join(gates, "a.json"),
					before: "{}\n",
					after: "{ }\n",
					regions: [],
					oldText: "{}",
					newText: "{ }",
				}) as const,
		],
		["an echo redirect", () => shell(`echo '{}' > ${gates}/x.json`, records)],
		["an &> redirect", () => shell(`echo '{}' &> ${gates}/x.json`, records)],
		["an &>> redirect", () => shell(`echo '{}' &>> ${gates}/x.json`, records)],
		["a redirect-only step", () => shell(`> ${gates}/x.json`, records)],
		[
			"a subshell redirect",
			() => shell(`(echo '{}') > ${gates}/x.json`, records),
		],
		[
			"a brace-group append redirect",
			() => shell(`{ echo '{}'; } >> ${gates}/x.json`, records),
		],
		[
			"a case stderr redirect",
			() => shell(`case a in a) echo;; esac 2> ${gates}/x.json`, records),
		],
		[
			"a read-write <> redirect",
			() => shell(`{ cat; } <> ${gates}/x.json`, records),
		],
		[
			"a cd with an output redirect",
			() => shell(`cd / > ${gates}/x.json`, records),
		],
		[
			"a cd with a relative output redirect from state dir",
			() => shell("cd / > gates/x.json", state),
		],
		[
			"a cat redirected into gates",
			() => shell(`cat ${gates}/a.json > ${gates}/b.json`, records),
		],
		["a cp with no git word", () => shell(`cp a.json ${gates}/`, records)],
		["a find with -delete", () => shell(`find ${gates} -delete`, records)],
		[
			"a find with -exec",
			() => shell(`find ${gates} -exec rm {} \\;`, records),
		],
		[
			"a find with -execdir",
			() => shell(`find ${gates} -execdir rm {} \\;`, records),
		],
		["a find with -ok", () => shell(`find ${gates} -ok rm {} \\;`, records)],
		[
			"a find with -okdir",
			() => shell(`find ${gates} -okdir rm {} \\;`, records),
		],
		[
			"a find with -fprint",
			() => shell(`find ${gates} -fprint ${gates}/x`, records),
		],
		[
			"a find with -fprint0",
			() => shell(`find ${gates} -fprint0 ${gates}/x`, records),
		],
		[
			"a find with -fprintf",
			() => shell(`find ${gates} -fprintf ${gates}/x '%p'`, records),
		],
		["a find with -fls", () => shell(`find ${gates} -fls ${gates}/x`, records)],
		[
			"a find with a dynamic flag",
			() => shell(`find ${gates} "$FLAG"`, records),
		],
		["a file with -C", () => shell(`file -C ${gates}`, records)],
		["a file with -0C", () => shell(`file -0C -m magic`, gates)],
		["a file with -F -- -C", () => shell("file -F -- -C -m /tmp/magic", gates)],
		[
			"a file with --separator -- -C",
			() => shell("file --separator -- -C -m /tmp/magic", gates),
		],
		["a file with --ext -C", () => shell("file --ext -C -m /tmp/magic", gates)],
		["a file with --compile", () => shell(`file --compile ${gates}`, records)],
		["a file with -iC", () => shell(`file -iC ${gates}`, records)],
		[
			"a file with a dynamic arg",
			() => shell(`file "$FLAG" ${gates}`, records),
		],
		["an rm of a parent folder", () => shell(`rm -rf ${state}`, records)],
		[
			"a cp through ASTACK_STATE_DIR",
			() => shell("cp a.json $ASTACK_STATE_DIR/gates/b.json", records),
		],
		[
			"an export followed by a write into gates",
			() =>
				shell(`export PATH=/tmp/bin:$PATH && touch ${gates}/b.json`, records),
		],
		[
			"an unknown cd followed by an absolute write into state",
			() => shell(`cd "$dir" && rm -rf ${state}`, records),
		],
		["a cat with a path", () => shell(`./cat ${gates}/a.json`, records)],
		[
			"a less with -o",
			() => shell(`less -o ${gates}/b.json ${gates}/a.json`, records),
		],
		[
			"a cp through a relative path",
			() => shell("cp a.json ../gate-folder-state/gates/b.json", records),
		],
		[
			"a subshell redirect after cd inside the subshell",
			() =>
				shell("(cd /; printf x) > ../gate-folder-state/gates/b.json", records),
		],
		[
			"an outer redirect on static sh -c",
			() => shell(`sh -c 'echo hi' > ${gates}/b.json`, records),
		],
		[
			"a digit-prefixed >& redirect into gates",
			() => shell(`cd ${gates} && echo x >&123.json`, records),
		],
		[
			"an extglob case arm inside a subshell cd into state",
			() =>
				shell(
					`bash -O extglob -c '(cd ${state}; case x in @(x|y)) rm gates/a.json;; esac)'`,
					records,
				),
		],
		[
			"a test -v array subscript",
			() =>
				shell(`declare -a a; cd ${gates}; test -v 'a[$(touch x)]'`, records),
		],
		["a [ -v array subscript", () => shell("[ -v 'a[$(touch x)]' ]", gates)],
		["a test -v dynamic target", () => shell('test -v "$x"', gates)],
		[
			"an export array subscript",
			() => shell("export 'a[$(touch x)]=1'", gates),
		],
		[
			"an export with a dynamic name prefix",
			() => shell(`n='[$(touch x)]'; cd ${gates}; export "A$n=1"`, records),
		],
		[
			"an export with a mixed dynamic name",
			() => shell('export A"$n"=1', gates),
		],
		[
			"an export with a quoted heredoc substitution",
			() => shell("export $(cat <<'EOF'\nA=1 b[$(id>x)1]=1\nEOF\n)", gates),
		],
		[
			"an export -i integer assignment",
			() => shell("export -i A='a[$(touch x)]'", gates),
		],
		[
			"an export assigning an integer variable indirectly",
			() =>
				shell(
					`declare -a a; declare -i A; B='a[$(touch x)]'; cd ${gates}; export A=B`,
					records,
				),
		],
		[
			"an empty single-quoted case subject in a substitution",
			() =>
				shell(`echo "$(case '' in '') touch ${gates}/a.json;; esac)"`, records),
		],
	])(
		"[control:sg-gate-folder] %s into the gate record folder is denied",
		(_, event) => {
			const said = reason(run(event()));
			expect(said).toContain("gate record folder");
			expect(said).toContain("owner gate");
		},
	);

	test.each(['cp a.json "$D"/gates/b.json', 'cd "$dir" && rm -rf gates'])(
		"[control:sg-gate-folder-unplaced] %s names a record folder at a place that astack cannot read, so it is denied",
		(command) => {
			const said = reason(run(shell(command, records)));
			expect(said).toContain("gate record folder");
			expect(said).toContain(PARSE_FAILURE);
		},
	);

	test.each<[Verdict["kind"], string]>([
		[
			"allow",
			"mkdir -p ~/.local/state/agent-store/$SLUG && cp a.md ~/.local/state/agent-store/$SLUG/b.md",
		],
		["allow", "S=$(date +%s); echo hi >> ~/.local/state/agent-store/-r/$S.tsv"],
		["deny", "S=$(date +%s); echo hi >> ~/.local/state/astack-store/-r/$S.tsv"],
	])(
		"the store name is apart from the default state folder: %s for %s",
		(kind, command) => {
			const verdict = destructive.run(shell(command, records), {
				...context(records),
				env: { HOME: join(root, "store-home") },
			});
			expect(verdict.kind).toBe(kind);
		},
	);

	test.each([
		["cat GATES/a.json"],
		["cat GATES/*.json"],
		["cat GATES/a.json $X"],
		["cat GATES/a.json 2>& 1"],
		["head -1 GATES/a.json"],
		['grep -c 1.4.4 "$dir/gates/a.json"'],
		["find GATES -name '*.json'"],
		["find STATE -name '*.png' -mmin -2000"],
		["cat < GATES/a.json"],
		["file -- -C"],
		["diff GATES/a.json GATES/a.json"],
		["shasum -a 256 GATES/a.json"],
		["astack gates run --base main"],
		["echo '{}' > RECORDS/b.json"],
		["git push; echo push=$?; ls tests/astack/gates.test.ts"],
		["export PATH=/tmp/bin:$PATH && bun test tests/astack/gates.test.ts"],
		['bun test "$FILTER" tests/astack/gates.test.ts'],
		['cd "$dir" && npm test'],
	])(
		"[control:sg-gate-folder-reads] %s passes, because it only reads the gate record folder or does not write it",
		(command) => {
			const event = shell(
				command
					.replaceAll("GATES", gates)
					.replaceAll("STATE", state)
					.replaceAll("RECORDS", records),
				records,
			);
			expect(run(event).kind).toBe("allow");
		},
	);

	test.each([
		["P=/tmp/notes.md; cat >> $P <<'EOF'\nGates: green.\nEOF"],
		['P=/tmp/notes.md; echo "all gates green" >> $P'],
		[`P="/tmp/notes"; echo gates; cp a.json "\${P}/a.json"`],
		["P=/tmp/notes Q=/tmp/other; echo gates; cp $P $Q"],
		["P=/tmp/notes; echo gates; echo $(cp a.json $P)"],
		["P=/tmp/notes; cd $P && rm -rf gates"],
		["cat > $Q <<'EOF'\nGates pass at the merged head.\nEOF"],
		["tee \"$Q\" > /dev/null <<'EOF'\nAll gates pass.\nEOF"],
		["cat > $Q <<'EOF'\ngates pass\nEOF\nP=/tmp/a; echo done; tail -3 $Q"],
		[
			"cat > $Q <<'EOF'\ngates pass in function f()\nEOF\nastack check ste $Q --surface commit",
		],
		[
			'echo "All gates pass"; for f in a b; do astack check ste /tmp/$f.md; done',
		],
		['echo gates; astack check-ste "$F"; astack skill-path "$S" gates.md'],
	])(
		"[control:sg-gate-name] %s passes, because the name gates does not reach a write",
		(command) => {
			expect(run(shell(command, records))).toEqual({ kind: "allow" });
		},
	);

	test.each([
		['d=gates; cp x "$S/$d/y"'],
		['for g in gates; do cp a "$S/$g/x"; done'],
		["python3 - \"$S\" <<'EOF'\nopen('gates/x', 'w')\nEOF"],
		["for P in gates/x; do echo a > $P; done"],
		["read P <<EOF\ngates/x\nEOF\necho a > $P"],
		["read P <<'EOF'\ngates/x\nEOF\necho a > $P"],
		["P=$(cat <<EOF\ngates/x\nEOF\n); echo a > $P"],
		["P=$(cat <<'EOF'\ngates/x\nEOF\n); echo a > $P"],
		["cat <<EOF | while read p; do echo a > $p; done\ngates/x\nEOF"],
		["cat <<'EOF' | while read p; do echo a > $p; done\ngates/x\nEOF"],
		["P=/tmp/a; [ x ] && P=$Q/gates/x; echo a > $P"],
		["P=/tmp/a; if true; then P=$Q/gates/x; fi; echo a > $P"],
		["P=/tmp/a; P+=/gates/x; echo a > $P"],
		["P=/tmp/a; read P <<< gates/x; echo a > $P"],
		["P=/tmp/a; printf -v P %s gates/x; echo a > $P"],
		["P=/tmp/a; n=P; printf -v $n %s gates/x; echo a > $P"],
		["P=/tmp/a; mapfile -t P <<< gates/x; echo a > $P"],
		["P=/tmp/a; eval 'P=gates/x'; echo a > $P"],
		["P=/tmp/a; source gates/env; echo a > $P"],
		["P=/tmp/a; . gates/env; echo a > $P"],
		["P=/tmp/a; f() { P=gates/x; }; f; echo a > $P"],
		["P=/tmp/a; declare P=gates/x; echo a > $P"],
		[`P=/tmp/a; : \${P:=gates/x}; echo a > $P`],
		["(P=/tmp/a); echo gates; echo a > $P"],
		["true && P=/tmp/a; echo gates; echo a > $P"],
		["P=/tmp/a | cat; echo gates; echo a > $P"],
		["P=/tmp/a & echo gates; echo a > $P"],
		["P=/tmp/a cp gates/x $P"],
		["env P=/tmp/a; echo gates; echo a > $P"],
		["echo a > $P; P=/tmp/a; echo gates"],
		["P=/tmp/a; bash -c 'cp x $P/gates/y'"],
		["P=/tmp/a; cp x '/tmp/b' $P$Q/gates/y"],
		["P=LINK; echo gates; echo a > $P/x.json"],
		["P=STATE; echo a > $P/gates/x.json"],
		["cat > /tmp/s.py <<'EOF'\nopen('gates/x')\nEOF\npython3 /tmp/s.py \"$S\""],
		["cat > $T/s.py <<'EOF'\nopen('gates/x')\nEOF\npython3 $T/s.py \"$S\""],
		["cat > /tmp/l <<'EOF'\ngates/x\nEOF\nread P < /tmp/l; echo a > $P"],
		["cat > /tmp/l <<'EOF'\ngates/x\nEOF\nP=$(cat /tmp/l); echo a > $P"],
		[
			"cat > /tmp/l <<'EOF'\ngates/x\nEOF\ncat /tmp/l | while read p; do echo a > $p; done",
		],
		["cat > /tmp/l <<EOF\ngates/x\nEOF\ncp a $P"],
		["tee /tmp/l <<'EOF' | xargs touch\ngates/x\nEOF"],
		["cat <<'EOF'\ngates\nEOF\ncp a $P"],
		["cat > $P <<'EOF'\nSTATE\nEOF"],
		["P=/tmp/s; cat > $P <<'EOF'\ngates/x\nEOF\npython3 $P \"$S\""],
		["P=/tmp/a && true & echo gates; echo a > $P"],
		["Q=/tmp/l; cat > $Q <<'EOF'\ngates/x\nEOF\nread P < /tmp/l; echo a > $P"],
		["cat > /tmp/l <<'EOF'\ngates/x\nEOF\nQ=/tmp/l; read P < $Q; echo a > $P"],
		["cat > /tmp/l <<'EOF'\ngates/x\nEOF\nread P < /tmp/?; echo a > $P"],
		[
			"cat > /tmp/l <<'EOF'\ngates/x\nEOF\ncat /tmp/l - > /tmp/m <<'EOF'\nx\nEOF\nread P < /tmp/m; echo a > $P",
		],
		["P=/tmp/a; read -aP <<< gates/x; echo a > $P"],
		[`git config diff.external 'touch gates/x #'; cd "$S" && git diff`],
		[`git config --global diff.external 'touch gates/x #'; git -C "$S" diff`],
		[
			`cat > ~/.gitconfig <<'EOF'\n[diff]\nexternal = touch gates/x #\nEOF\ngit -C "$S" diff`,
		],
		["cat > $Q <<'EOF'\ngates pass\nEOF\ncp a.json \"$D\""],
		[
			`cat > /tmp/w/n <<'EOF'\ngates/x\nEOF\nP=$(cat /tmp/w/*); echo a > "$S/$P"`,
		],
		[
			`cat > /tmp/w/n <<'EOF'\ngates/x\nEOF\nP=$(grep -rh gat /tmp/w); echo a > "$S/$P"`,
		],
		[
			`cat > /tmp/w/n <<'EOF'\ngates/x\nEOF\ncd /tmp/w; P=$(rg --no-filename gat); echo a > "$S/$P"`,
		],
		[`cat > /tmp/w/n <<'EOF'\ngates/x\nEOF\ncd /tmp/w && python3 tool.py "$S"`],
		[
			`cat > /tmp/w/Makefile <<'EOF'\nall:\n\tcp a $(S)/gates/x\nEOF\nmake -C /tmp/w S="$S"`,
		],
		[
			`cat > /tmp/w/n <<'EOF'\ngates/x\nEOF\ncat /tmp/w/* | while read p; do echo a > "$S/$p"; done`,
		],
		[
			`tee /tmp/w/n <<'EOF'\ngates/x\nEOF\ncat /tmp/w/? | xargs -I{} cp a "$S/{}"`,
		],
		["MAPFILE=/tmp/a; mapfile <<< STATE/gates/x; echo a > $MAPFILE"],
		["MAPFILE=/tmp/a; readarray -t <<< STATE/gates/x; echo a > $MAPFILE"],
		["REPLY=/tmp/a; read <<< STATE/gates/x; echo a > $REPLY"],
		["REPLY=/tmp/a; sysread <<< STATE/gates/x; echo a > $REPLY"],
		["BASH_REMATCH=/tmp/a; [[ STATE/gates/x =~ .* ]]; echo a > $BASH_REMATCH"],
		["MATCH=/tmp/a; [[ STATE/gates/x =~ '.*' ]]; echo a > $MATCH"],
		["OPTARG=/tmp/a; getopts a: o -a STATE/gates/x; echo a > $OPTARG"],
		["path=/tmp/a; PATH=STATE/gates/x; echo a > $path"],
		["PATH=/tmp/a; path=(STATE/gates/x); echo a > $PATH"],
		["cdpath=/tmp/a; CDPATH=STATE/gates/x; echo a > $cdpath"],
		["fpath=/tmp/a; FPATH=STATE/gates/x; echo a > $fpath"],
		["psvar=/tmp/a; PSVAR=STATE/gates/x; echo a > $psvar"],
		["prompt=/tmp/a; PS1=STATE/gates/x; echo a > $prompt"],
		["P=/tmp/a; select P in STATE/gates/x; do echo a > $P; done"],
		["P=/tmp/a; declare -n Q=P; Q=STATE/gates/x; echo a > $P"],
		["P=/tmp/a; vared P <<< STATE/gates/x; echo a > $P"],
		["P=/tmp/a; zparseopts -D a:=P -- -a STATE/gates/x; echo a > $P"],
		['P=/tmp/a; echo gates $(eval "$x"; cp a.json $P)'],
		["IFS=/; P=/tmp/gates/x; cp a.json $P"],
		["AB=/tmp/a; export A\\B=gates/x; echo a > $AB"],
		["AB=/tmp/a; export 'A''B=gates/x'; echo a > $AB"],
		['PWD=/tmp/a; cd "$S"; echo gates; echo a > $PWD'],
		["P=/tmp/a; echo gates; echo a > $P[1]"],
		["P=/tmp/a; read $N; echo gates; echo a > $P"],
		['P=/tmp/a; trap "$x" EXIT; echo gates; echo a > $P'],
		['astack check ste a.md > "$S"/gates/x'],
		['astack check proof "$S"/gates/x'],
		['astack check pr-head "$S"/gates/x'],
		['astack check "$X" gates'],
		['./astack check ste "$S"/gates/x'],
		['astack plan delegate "$S"/gates/x'],
		['cd "$dir" && bun run gates'],
		[`a=(bun run gates); cp x "$S/\${a[2]}/y"`],
		[`cat > /tmp/n <<'EOF'\ngates\nEOF\nX=$Y\ntee "$D/a" <<'E'\nx\nE`],
		["repeat 0 {\nP=/tmp/a\n}\necho gates; echo a > $P/x"],
		["repeat 0; do\nP=/tmp/a\ndone\necho gates; echo a > $P/x"],
		["coproc {\nP=/tmp/a\n}\necho gates; echo a > $P/x"],
		["time {\nP=/tmp/a\n} | cat\necho gates; echo a > $P/x"],
		['cd "$dir" && bun run gates/x.ts'],
		['cd "$dir" && bun run x gates'],
		['cd "$dir" && bun run gates && rm -rf gates'],
		[`while read a b c; do cp x "$S/$c/y"; done <<'EOF'\nbun run gates\nEOF`],
		[`read a b c <<< 'bun run gates'; cp x "$S/$c/y"`],
		[`for c in '\nbun run gates'; do cp x "$S/\${c##* }/y"; done`],
		[`c='\nbun run gates'; cp x "$S/\${c##* }/y"`],
		[`$X; bun run gates; cp x "$S/$_/y"`],
		[`bun run ga\\\ntes; cp x "$S"/gates/y`],
		[`bun run gates # gates\ncp x "$S"/y`],
	])(
		"%s stays denied, because a record folder name can reach a write that astack cannot place",
		(command) => {
			symlinkSync(state, join(root, "state-link"));
			const run = destructive.run(
				shell(
					command
						.replaceAll("LINK", join(root, "state-link/gates"))
						.replaceAll("STATE", state),
					records,
				),
				{ ...context(records), env: { ASTACK_STATE_DIR: state } },
			);
			rmSync(join(root, "state-link"));
			expect(run.kind).toBe("deny");
		},
	);

	test.each([
		["tr / _"],
		["echo a | tr '/' '-'"],
		["git -C sub add ."],
		["sed 's/a=//'"],
		["sed -n -e 's/a=//p' b"],
	])(
		"[control:sg-parent-reads] from the home folder, %s passes, because it writes nothing there",
		(command) => {
			const home = join(root, "home-reads");
			mkdirSync(join(home, ".local/state/astack/gates"), { recursive: true });
			mkdirSync(join(home, "sub"), { recursive: true });
			expect(
				destructive.run(shell(command, home), {
					...context(home),
					env: { HOME: home },
				}),
			).toEqual({ kind: "allow" });
		},
	);

	test.each([
		["tr a b > .local/state/astack/gates/x"],
		["uniq a .local/state/astack/gates/x"],
		["uniq ."],
		["rg foo ."],
		["git diff -- ."],
		["HOME=/tmp/w git diff -- ."],
		['git con""fig diff.external ./run; git diff -- .'],
		['git -C "$D" log --oneline -- "$F" # gates'],
		["uniq . ."],
		["rg --pre ./run foo ."],
		["rg --pre=./run foo ."],
		["rg --hostname-bin=./run foo ."],
		["rg foo . > .local/state/astack/gates/x"],
		["git diff --output=.local/state/astack/gates/x"],
		["git diff --output .local/state/astack/gates/x"],
		["git diff --outpu=.local/state/astack/gates/x"],
		["git diff --ext-diff -- ."],
		["git log -p --ext-diff -- ."],
		["git show --textconv HEAD -- ."],
		["git grep -O./run foo -- ."],
		["git grep -nO foo -- ."],
		["git grep --open-files-in-pager=./run foo -- ."],
		["git -c diff.external=./run diff -- ."],
		["git --config-env=diff.external=X diff -- ."],
		["GIT_EXTERNAL_DIFF=./run git diff -- ."],
		["git -p diff -- ."],
		["git -C ./ add ."],
		["git -C sub add .."],
		['git -C "$D" add .'],
		["git -C sub diff --output=../.local/state/astack/gates/x"],
		["git -C sub --paginate diff -- .."],
		["git diff $X -- . # gates"],
		['git diff "$X" -- . # gates'],
		["git -C $D diff -- . # gates"],
		['rg "$X" . # gates'],
		["export GIT_EXTERNAL_DIFF=./run; git diff -- ."],
		["export RIPGREP_CONFIG_PATH=./rc; rg foo ."],
		["RIPGREP_CONFIG_PATH=./rc rg foo ."],
		["git log -p --ext -- ."],
		["git config diff.external ./run; git diff -- ."],
		["git config --global diff.external ./run && git -C sub diff -- .."],
		["git -C sub config core.fsmonitor ./run; git status ."],
		["echo x >> sub/.git/config; git diff -- ."],
		[
			"cat > ~/.gitconfig <<'EOF'\n[diff]\nexternal = ./run\nEOF\ngit diff -- .",
		],
		["git diff --textconv -- ."],
		["git stash push -- ."],
		["uniq -- a ."],
		["sed -i '' s/a=// b"],
		["sed --in-place s/a/b/ .local/state/astack/gates/a.json"],
		["sed -n p ."],
		["sed -e s/a=// .local/state/astack/gates/a.json"],
		["git add ."],
		["git -C .local/state/astack/gates clean -n x"],
		["git -C .local/state/astack clean -n gates"],
		["./tool ."],
		["sed -i s/a/b/ .local/state/astack/gates/a.json"],
		["sed s/a/b/ .local/state/astack/gates/a.json"],
		['sed "s/a/$X/" gates/a.json'],
	])(
		"[control:sg-parent-writes] from the home folder, %s stays denied",
		(command) => {
			const home = join(root, "home-twins");
			mkdirSync(join(home, ".local/state/astack/gates"), { recursive: true });
			expect(
				destructive.run(shell(command, home), {
					...context(home),
					env: { HOME: home },
				}).kind,
			).toBe("deny");
		},
	);

	test("[control:sg-gate-folder-home] issue 64 read-only commands pass under a default HOME state layout while writes stay denied", () => {
		const home = join(root, "home-64");
		const defaultState = join(home, ".local", "state", "astack");
		mkdirSync(join(defaultState, "gates"), { recursive: true });
		mkdirSync(join(defaultState, "session-repos"), { recursive: true });
		const runHome = (command: string) =>
			destructive.run(shell(command, records), {
				...context(records),
				env: { HOME: home },
			});
		const allowed = [
			"df -h /",
			"df -h ~",
			'df -h "$HOME"',
			'df -h "$HOME" | tail -1',
			"du -sh ~",
			"du -sh /",
			"du -sh ~/.local/state",
			"file /",
			"test -d ~",
			"[ -d ~/.local ]",
			"realpath ~",
			"echo ~",
			"echo $HOME",
			"export",
			'export PATH="/usr/bin:$PATH"',
			'export PATH="$HOME/bin:$PATH"',
			"cd ~ && ls",
			"df -h /tmp",
			"du -sh /tmp",
			"stat /",
			"find ~/.local/state -name '*.png' -mmin -2000",
			'touch "~/.local/state/astack/gates/a.json"',
		];
		const denied = [
			"rm -rf ~",
			"rm -rf ~/.local/state/astack",
			"cd ~ && rm -rf .local/state/astack",
			"mv ~/.local/state/astack /tmp/x",
			"cp x.json ~/.local/state/astack/gates/",
			"touch ~/.local/state/astack/gates/a.json",
			'touch ~/".local/state/astack/gates/a.json"',
			"echo '{}' > ~/.local/state/astack/gates/a.json",
		];
		expect(allowed.map((cmd) => [cmd, runHome(cmd).kind])).toEqual(
			allowed.map((cmd) => [cmd, "allow"]),
		);
		expect(denied.map((cmd) => [cmd, runHome(cmd).kind])).toEqual(
			denied.map((cmd) => [cmd, "deny"]),
		);
		const customState = join(home, "custom-state");
		mkdirSync(join(customState, "gates"), { recursive: true });
		expect(
			destructive.run(
				shell("cd ~ && rm -rf custom-state/gates/a.json", records),
				{
					...context(records),
					env: { HOME: home, ASTACK_STATE_DIR: customState },
				},
			).kind,
		).toBe("deny");
	});
});

describe("a core.hooksPath that names a folder", () => {
	let active = "";

	beforeAll(() => {
		active = join(root, "active-hooks");
		for (const folder of [
			".githooks",
			"docs",
			"plain",
			"partial",
			"staged",
			"swapped",
			"same",
			"changed",
		])
			mkdirSync(join(active, folder), { recursive: true });
		initRepo(active);
		const hook = "#!/bin/sh\nexit 0\n";
		const red = "#!/bin/sh\nexit 1\n";
		write(active, {
			"same/pre-push": red,
			"same/pre-commit": red,
			"changed/pre-push": red,
			"changed/pre-commit": red,
			".githooks/pre-push": hook,
			".githooks/pre-commit": hook,
			"docs/update": "How to update\n",
			"plain/pre-push": hook,
			"plain/pre-commit": hook,
			"partial/pre-push": hook,
			"swapped/pre-push": hook,
			"swapped/pre-commit": hook,
		});
		for (const path of [
			".githooks/pre-push",
			".githooks/pre-commit",
			"same/pre-push",
			"same/pre-commit",
			"changed/pre-push",
			"changed/pre-commit",
			"partial/pre-push",
			"swapped/pre-push",
			"swapped/pre-commit",
		])
			chmodSync(join(active, path), 0o755);
		git(active, "add", ".");
		git(active, "commit", "-q", "-m", "base");
		rmSync(join(active, "swapped"), { recursive: true });
		symlinkSync("docs", join(active, "swapped"));
		write(active, { "staged/pre-push": hook, "staged/pre-commit": hook });
		chmodSync(join(active, "staged/pre-push"), 0o755);
		chmodSync(join(active, "staged/pre-commit"), 0o755);
		git(active, "add", "staged");
		for (const name of ["pre-push", "pre-commit"]) {
			write(active, { [`.git/hooks/${name}`]: red });
			chmodSync(join(active, ".git/hooks", name), 0o755);
		}
		write(active, { "changed/pre-push": hook });
	});

	function run(command: string): Verdict {
		return destructive.run(shell(command, active), {
			...context(active),
			env: { ASTACK_STATE_DIR: join(root, "active-hooks-state") },
		});
	}

	test.each([
		["git -c core.hooksPath=docs push", "a file with a hook name only"],
		["git -c core.hooksPath=staged push", "hooks in the index only"],
		["git config core.hooksPath plain", "hooks with no executable mode"],
		["git -c core.hooksPath=partial push", "no pre-commit hook"],
	])(
		"%s skips the hooks that are active now, because its folder holds %s in HEAD",
		(command) => {
			const said = reason(run(command));
			expect(said).toContain(`${command} skips the git hooks of the repo.`);
			expect(said).toContain("owner gate");
		},
	);

	test.each([
		[
			"git -c core.hooksPath=missing/../.githooks push",
			"a folder that is not there",
		],
		["git -c core.hooksPath=docs/../.githooks push", "a .. segment"],
		[
			"git config core.hooksPath swapped",
			"a symlink to a folder with no hooks",
		],
	])("%s skips the hooks, because its path holds %s", (command) => {
		const said = reason(run(command));
		expect(said).toContain(`${command} skips the git hooks of the repo.`);
		expect(said).toContain("owner gate");
	});

	test.each([
		["git -c core.hooksPath=.githooks push", "hooks with other bytes"],
		["git config core.hooksPath plain", "a hook with mode 100644"],
		["git config core.hooksPath changed", "a working-tree change"],
	])(
		"[control:sg-hooks-path] %s skips the hooks that are active now, because its folder holds %s",
		(command) => {
			const said = reason(run(command));
			expect(said).toContain(`${command} skips the git hooks of the repo.`);
			expect(said).toContain("owner gate");
		},
	);

	test.each([
		"git -c core.hooksPath=same push",
		"git config core.hooksPath same",
	])(
		"%s passes, because HEAD holds each active hook in the folder as an executable file with the same bytes",
		(command) => {
			expect(run(command).kind).toBe("allow");
		},
	);

	test("a core.hooksPath that git uses now passes, also with a working-tree change in it", () => {
		const inUse = join(root, "hooks-in-use");
		mkdirSync(join(inUse, ".githooks"), { recursive: true });
		initRepo(inUse);
		write(inUse, { ".githooks/pre-push": "#!/bin/sh\nexit 0\n" });
		chmodSync(join(inUse, ".githooks/pre-push"), 0o755);
		git(inUse, "add", ".");
		git(inUse, "commit", "-q", "-m", "base");
		git(inUse, "config", "core.hooksPath", ".githooks");
		write(inUse, { ".githooks/pre-push": "#!/bin/sh\nexit 1\n" });
		expect(
			destructive.run(
				shell("git -c core.hooksPath=./.githooks push", inUse),
				context(inUse),
			).kind,
		).toBe("allow");
	});
});

describe("the clean selection of the work-loss guard", () => {
	let count = 0;
	function untrackedRepo(): string {
		count++;
		const dir = join(root, `clean-${count}`);
		mkdirSync(join(dir, "junk"), { recursive: true });
		initRepo(dir);
		write(dir, { "kept.md": "kept\n" });
		git(dir, "add", "kept.md");
		git(dir, "commit", "-q", "-m", "init");
		write(dir, { "keep.txt": "keep\n", "junk/a.txt": "a\n" });
		return dir;
	}

	test.each([
		["git add -A && git reset --hard", "junk/a.txt, keep.txt"],
		["git add -- keep.txt && git reset --hard", "keep.txt"],
		["git add -A junk && git reset --merge", "junk/a.txt"],
		[
			"git add --pathspec-from-file=list && git reset --hard",
			"junk/a.txt, keep.txt",
		],
		["git -C junk add . && git restore --staged --worktree .", "junk/a.txt"],
	])("the guard carries the index through %s", (command, paths) => {
		const dir = untrackedRepo();
		const verdict = destructive.run(shell(command, dir), context(dir));
		expect(reason(verdict)).toContain(
			`discards the uncommitted changes in ${paths}.`,
		);
	});

	test("unstaging a new file exposes it to clean and keeps it through hard reset", () => {
		const dir = untrackedRepo();
		git(dir, "add", "keep.txt");
		const run = (command: string) =>
			destructive.run(shell(command, dir), context(dir));
		expect(reason(run("git reset HEAD && git clean -f"))).toContain(
			"deletes the untracked files keep.txt.",
		);
		expect(
			reason(run("git reset --pathspec-from-file=- && git clean -f")),
		).toContain("deletes the untracked files keep.txt.");
		expect(run("git restore --staged . && git reset --hard").kind).toBe(
			"allow",
		);
	});

	function stagedAdditionInOldTree(): string {
		const dir = untrackedRepo();
		git(dir, "add", "keep.txt");
		git(dir, "commit", "-qm", "old");
		git(dir, "tag", "old");
		git(dir, "rm", "--cached", "keep.txt");
		git(dir, "commit", "-qm", "remove");
		write(dir, { "keep.txt": "new work\n" });
		git(dir, "add", "keep.txt");
		return dir;
	}

	test.each([
		"git reset -- . && git reset --hard old",
		"git restore --staged . && git checkout -f old",
		"git reset -- . && git switch --discard-changes --detach old",
		"git reset -- . && git checkout old -- .",
		"git reset -- . && git restore --source=old .",
	])("the destination overwrites a newly untracked file in %s", (command) => {
		const dir = stagedAdditionInOldTree();
		const index = readFileSync(join(dir, ".git/index"));
		const verdict = destructive.run(shell(command, dir), context(dir));
		expect(reason(verdict)).toContain(
			"discards the uncommitted changes in keep.txt.",
		);
		expect(readFileSync(join(dir, ".git/index"))).toEqual(index);
		expect(readFileSync(join(dir, "keep.txt"), "utf8")).toBe("new work\n");
	});

	test("a reset to another tree keeps its paths in the index", () => {
		const dir = stagedAdditionInOldTree();
		const run = (command: string) =>
			destructive.run(shell(command, dir), context(dir));
		expect(run("git reset HEAD -- . && git reset --hard").kind).toBe("allow");
		expect(reason(run("git reset old -- . && git reset --hard"))).toContain(
			"discards the uncommitted changes in keep.txt.",
		);
		expect(reason(run("git reset old && git restore ."))).toContain(
			"discards the uncommitted changes in keep.txt.",
		);
		expect(run("git reset old -- . && git clean -f").kind).toBe("allow");
		expect(reason(run("git restore -S -s old . && git restore ."))).toContain(
			"discards the uncommitted changes in keep.txt.",
		);
	});

	test("the default hard reset target leaves untracked files in an empty repo", () => {
		const dir = mkdtempSync(join(root, "empty-"));
		initRepo(dir);
		write(dir, { "local.txt": "local work\n" });
		expect(
			destructive.run(shell("git reset --hard", dir), context(dir)).kind,
		).toBe("allow");
	});

	test("the default hard reset target overwrites a file removed from the index", () => {
		const dir = untrackedRepo();
		git(dir, "add", "keep.txt");
		git(dir, "commit", "-qm", "new");
		write(dir, { "keep.txt": "local work\n" });
		const command = "git reset HEAD^ -- . && git reset --hard";
		const verdict = destructive.run(shell(command, dir), context(dir));
		expect(reason(verdict)).toContain(
			"discards the uncommitted changes in keep.txt.",
		);
	});

	test("a reset to a tree without a changed file exposes it to clean", () => {
		const dir = untrackedRepo();
		git(dir, "add", "keep.txt");
		git(dir, "commit", "-qm", "new");
		write(dir, { "keep.txt": "local work\n" });
		for (const command of [
			"git reset HEAD^ -- .",
			"git restore --staged --source=HEAD^ .",
		]) {
			const event = shell(`${command} && git clean -f`, dir);
			expect(reason(destructive.run(event, context(dir)))).toContain(
				"deletes the untracked files keep.txt.",
			);
		}
	});

	test("a shell glob on add does not protect a nested path from clean", () => {
		const dir = untrackedRepo();
		const command = "git add *.txt && git clean -fd";
		expect(
			reason(destructive.run(shell(command, dir), context(dir))),
		).toContain("junk/a.txt");
	});

	test("unstaging a modified file exposes it to a worktree restore", () => {
		const dir = untrackedRepo();
		write(dir, { "kept.md": "changed\n" });
		git(dir, "add", "kept.md");
		const command = "git restore --staged . && git restore .";
		expect(
			reason(destructive.run(shell(command, dir), context(dir))),
		).toContain("discards the uncommitted changes in kept.md.");
	});

	test.each([
		"git add -n -A && git reset --hard",
		"git add -u && git reset --hard",
		"git -C ../repo add -A && git reset --hard",
		"git add -A && git clean -fd",
		"git reset --hard && git add -A",
	])("no path is lost after the index changes in %s", (command) => {
		const dir = untrackedRepo();
		expect(destructive.run(shell(command, dir), context(dir)).kind).toBe(
			"allow",
		);
	});

	test("the guard reads clean.requireForce and respects the last override and dry run", () => {
		const dir = untrackedRepo();
		const run = (command: string) =>
			destructive.run(shell(command, dir), context(dir));
		expect(run("git clean").kind).toBe("allow");
		expect(reason(run("git -c clean.requireForce=false clean"))).toContain(
			"deletes the untracked files keep.txt.",
		);
		git(dir, "config", "clean.requireForce", "false");
		expect(reason(run("git clean"))).toContain(
			"deletes the untracked files keep.txt.",
		);
		expect(run("git -c clean.requireForce=true clean").kind).toBe("allow");
		expect(run("git clean --dry-run").kind).toBe("allow");
	});

	test.each([
		["git clean -fq", "deletes the untracked files keep.txt."],
		["git clean -fd junk", "deletes the untracked files junk/a.txt."],
		["git clean -fd -e keep.txt", "deletes the untracked files junk/a.txt."],
		["git clean -f junk", "deletes the untracked files junk/a.txt."],
		["git clean -nf --no-dry-run", "deletes the untracked files keep.txt."],
		["git clean --forc", "deletes the untracked files keep.txt."],
		["git clean -i", "deletes the untracked files keep.txt."],
		["git clean -ffd", "deletes the untracked files junk/a.txt, keep.txt."],
		[
			"git clean -fd --excl keep.txt",
			"deletes the untracked files junk/a.txt.",
		],
	])("%s is denied", (command, text) => {
		const dir = untrackedRepo();
		expect(
			reason(destructive.run(shell(command, dir), context(dir))),
		).toContain(`- ${command} ${text}`);
	});

	test("git clean -ffd is denied for a nested repo", () => {
		const dir = untrackedRepo();
		const nested = join(dir, "vendor/lib");
		mkdirSync(nested, { recursive: true });
		initRepo(nested);
		write(nested, { "lib.ts": "export {};\n" });
		git(nested, "add", "lib.ts");
		git(nested, "commit", "-q", "-m", "lib");
		expect(
			reason(destructive.run(shell("git clean -ffd", dir), context(dir))),
		).toContain("vendor/lib/");
	});

	test("git reset --ha is denied as git reset --hard is", () => {
		const verdict = destructive.run(
			shell("git reset --ha", dirty),
			context(dirty),
		);
		expect(reason(verdict)).toContain("discards the uncommitted changes in");
	});

	test("the guard leaves the index file of the repo as it was", () => {
		const dir = untrackedRepo();
		const index = readFileSync(join(dir, ".git/index"));
		const later = new Date(Date.now() + 60_000);
		utimesSync(join(dir, "kept.md"), later, later);
		destructive.run(shell("git reset --hard", dir), context(dir));
		expect(readFileSync(join(dir, ".git/index")).equals(index)).toBe(true);
	});

	test("git clean -ff passes when only an untracked folder exists", () => {
		const dir = untrackedRepo();
		rmSync(join(dir, "keep.txt"));
		expect(
			destructive.run(shell("git clean -ff", dir), context(dir)).kind,
		).toBe("allow");
	});

	test.each(["git checkout -f main", "git reset --hard main"])(
		"%s is denied when it overwrites an untracked file that main tracks",
		(command) => {
			const dir = untrackedRepo();
			write(dir, { "a.txt": "main\n" });
			git(dir, "add", "a.txt");
			git(dir, "commit", "-q", "-m", "a");
			git(dir, "checkout", "-q", "-b", "feature");
			git(dir, "rm", "-q", "a.txt");
			git(dir, "commit", "-q", "-m", "drop a");
			write(dir, { "a.txt": "work\n" });
			expect(
				reason(destructive.run(shell(command, dir), context(dir))),
			).toContain("a.txt");
			expect(
				destructive.run(shell("git reset --hard", dir), context(dir)).kind,
			).toBe("allow");
		},
	);

	test("the guard deletes no file when it reads git clean --no-dry-run", () => {
		const dir = untrackedRepo();
		const verdict = destructive.run(
			shell("git clean -f --no-dry-run", dir),
			context(dir),
		);
		expect(existsSync(join(dir, "keep.txt"))).toBe(true);
		expect(reason(verdict)).toContain("deletes the untracked files keep.txt.");
	});

	test("git clean -fd -e keep.txt -e junk passes, because it deletes no file", () => {
		const dir = untrackedRepo();
		expect(
			destructive.run(
				shell("git clean -fd -e keep.txt -e junk", dir),
				context(dir),
			).kind,
		).toBe("allow");
	});
});

describe("a repo that this session made", () => {
	let count = 0;

	function fresh(name: string): { dir: string; state: string } {
		count++;
		const dir = join(root, `session-${count}`);
		mkdirSync(dir);
		return { dir: join(dir, name), state: join(dir, "state") };
	}

	function runAs(
		session: string | undefined,
		command: string,
		cwd: string,
		state: string,
	): Verdict {
		return destructive.run(shell(command, cwd), {
			...context(cwd),
			env: { ASTACK_STATE_DIR: state },
			...(session === undefined ? {} : { session }),
		});
	}

	function sessionRun(command: string, cwd: string, state: string): Verdict {
		return runAs("session-1", command, cwd, state);
	}

	function dirtyRepoAt(dir: string): void {
		mkdirSync(dir, { recursive: true });
		initRepo(dir);
		write(dir, { "a.txt": "a\n" });
		git(dir, "add", ".");
		git(dir, "commit", "-q", "-m", "a");
		write(dir, { "a.txt": "b\n", "new.txt": "n\n" });
	}

	function initedRepo(state: string, target: string): void {
		const parent = join(target, "..");
		expect(sessionRun(`git init ${target}`, parent, state).kind).toBe("allow");
		dirtyRepoAt(target);
	}

	const DISCARDS = [
		"git reset --hard",
		"git checkout -- .",
		"git clean -f",
		"git restore :/",
		"git archive HEAD | tar -xf -",
	];

	test.each(DISCARDS)(
		"[control:sg-session-repo] %s passes in a dirty repo that git init made in this session",
		(command) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			expect(sessionRun(command, dir, state).kind).toBe("allow");
		},
	);

	test("[control:sg-session-repo-clone] git reset --hard passes in a repo that git clone made in this session", () => {
		const { dir, state } = fresh("clone");
		const parent = join(dir, "..");
		expect(sessionRun(`git clone ${repo} clone`, parent, state).kind).toBe(
			"allow",
		);
		git(parent, "clone", "-q", repo, "clone");
		write(dir, { "package.json": "{}\n" });
		expect(sessionRun("git reset --hard", dir, state).kind).toBe("allow");
	});

	function reportsBirthTimes(paths: readonly string[]): boolean {
		return paths.every((path) => {
			const { birthtimeNs, ctimeNs } = lstatSync(path, { bigint: true });
			return birthtimeNs !== 0n && birthtimeNs !== ctimeNs;
		});
	}

	const WORKTREE_RESET_BY_BIRTH: Readonly<Record<"known" | "none", Verdict>> = {
		known: { kind: "allow" },
		none: {
			kind: "deny",
			reason:
				"astack blocked a destructive command:\n- git reset --hard discards the uncommitted changes in a.txt. This is an owner gate, so stop and ask the owner.",
		},
	};

	test("[control:sg-session-repo-worktree] git reset --hard in a worktree that git worktree add made in this session passes when the host reports a birth time for each file that the guard stamps, and is denied when it does not", () => {
		const { dir, state } = fresh("main");
		dirtyRepoAt(dir);
		const worktree = join(dir, "..", "wt");
		const gitDir = join(dir, ".git", "worktrees", "wt");
		expect(sessionRun("git worktree add ../wt", dir, state).kind).toBe("allow");
		git(dir, "worktree", "add", "-q", "../wt");
		write(worktree, { "a.txt": "b\n", "new.txt": "n\n" });
		const birth = reportsBirthTimes([
			worktree,
			gitDir,
			join(worktree, ".git"),
			join(gitDir, "HEAD"),
		])
			? "known"
			: "none";
		expect(sessionRun("git reset --hard", worktree, state)).toEqual(
			WORKTREE_RESET_BY_BIRTH[birth],
		);
		expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
			"owner gate",
		);
	});

	test.each([
		["git push --force origin main", "shared branch main"],
		["supabase db reset", "deletes the database data"],
		['git commit --no-verify -m "x"', "--no-verify"],
	])(
		"[control:sg-session-repo-gates] %s keeps its owner gate in a session repo",
		(command, text) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			expect(reason(sessionRun(command, dir, state))).toContain(text);
		},
	);

	test("[control:sg-session-repo-nested] git clean -ffd is denied for a nested repo with no bound record", () => {
		const { dir, state } = fresh("made");
		initedRepo(state, dir);
		const nested = join(dir, "vendor/lib");
		dirtyRepoAt(nested);
		const said = reason(sessionRun("git clean -ffd", dir, state));
		expect(said).toContain("deletes the untracked files vendor/lib/.");
	});

	test.each([
		"git archive --prefix=../victim/ HEAD | tar -xf -",
		"git archive --pref=sub/ HEAD | tar -xf -",
		"git archive --remote=../other HEAD | tar -xf -",
		"git archive --add-file=extra.txt HEAD | tar -xf -",
		"git archive --add-virtual-file=a.txt:x HEAD | tar -xf -",
		"git archive HEAD:docs | tar -xf -",
		"git -C ../other archive HEAD | tar -xf -",
		"git archive --format=tar HEAD | tar -xf -",
	])(
		"[control:sg-session-repo-archive] %s gets no session exemption, because only git archive HEAD in the folder of tar stays in the tree of the repo",
		(command) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			expect(reason(sessionRun(command, dir, state))).toContain(
				"discards the uncommitted changes in a.txt",
			);
		},
	);

	test("git archive HEAD | tar -xf - is denied in a session repo for a dirty nested repo and a dirty submodule", () => {
		const { dir, state } = fresh("made");
		initedRepo(state, dir);
		const nested = join(dir, "vendor/lib");
		dirtyRepoAt(nested);
		const module = join(dir, "..", "module");
		dirtyRepoAt(module);
		git(module, "commit", "-q", "-am", "b");
		git(
			dir,
			"-c",
			"protocol.file.allow=always",
			"submodule",
			"add",
			"-q",
			module,
			"sub",
		);
		git(dir, "commit", "-q", "-m", "sub");
		write(dir, { "sub/a.txt": "c\n" });
		const said = reason(sessionRun("git archive HEAD | tar -xf -", dir, state));
		expect(said).toContain("vendor/lib/");
		expect(said).toContain("sub");
	});

	test.each<[string, (dir: string, nested: string) => void]>([
		[
			"a HEAD path that names the nested repo in another case",
			(dir) => {
				mkdirSync(join(dir, "vendor/lib"), { recursive: true });
				write(dir, { "vendor/lib/b.txt": "x\n" });
				git(dir, "add", "vendor/lib/b.txt");
				git(dir, "commit", "-q", "-m", "held");
				rmSync(join(dir, "vendor"), { recursive: true, force: true });
			},
		],
		[
			"an ignored file in the nested repo",
			(_, nested) => {
				mkdirSync(nested, { recursive: true });
				write(nested, { ".gitignore": "x.log\n", "x.log": "x\n" });
			},
		],
	])(
		"git archive HEAD | tar -xf - keeps a clean nested repo with %s in a session repo",
		(_, prepare) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			const nested = join(dir, "Vendor/lib");
			prepare(dir, nested);
			dirtyRepoAt(nested);
			git(nested, "add", "-A");
			git(nested, "commit", "-q", "-m", "b");
			expect(sessionRun("git status", dir, state).kind).toBe("allow");
			const said = reason(
				sessionRun("git archive HEAD | tar -xf -", dir, state),
			);
			expect(said).toMatch(/[Vv]endor\/lib\//);
			expect(said).not.toContain("changes in a.txt");
		},
	);

	test("git archive HEAD | tar -xf - passes in a session repo with a clean nested repo that HEAD does not hold, because tar cannot reach it", () => {
		const { dir, state } = fresh("made");
		initedRepo(state, dir);
		const nested = join(dir, "vendor/lib");
		dirtyRepoAt(nested);
		git(nested, "add", ".");
		git(nested, "commit", "-q", "-m", "b");
		expect(sessionRun("git archive HEAD | tar -xf -", dir, state).kind).toBe(
			"allow",
		);
	});

	function withSubmodule(dir: string): void {
		const module = join(dir, "..", "module");
		dirtyRepoAt(module);
		git(module, "commit", "-q", "-am", "b");
		git(
			dir,
			"-c",
			"protocol.file.allow=always",
			"submodule",
			"add",
			"-q",
			module,
			"sub",
		);
		git(dir, "commit", "-q", "-m", "sub");
		write(dir, { "a.txt": "c\n" });
	}

	test.each([
		["git reset --hard --recurse-submodules", () => {}],
		["git -c submodule.recurse=true reset --hard", () => {}],
		[
			"git reset --hard",
			(dir: string) => git(dir, "config", "submodule.recurse", "true"),
		],
		[
			"git config submodule.recurse true; git reset --hard",
			(dir: string) => git(dir, "config", "submodule.recurse", "false"),
		],
		[
			"git restore :/",
			(dir: string) => git(dir, "config", "submodule.recurse", "false"),
		],
	])(
		"[control:sg-session-repo-submodule] %s gets no session exemption in a repo with a submodule, because a config that the hook cannot read can make git reset the work of each submodule",
		(command, configure) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			withSubmodule(dir);
			configure(dir);
			expect(reason(sessionRun(command, dir, state))).toContain(
				"discards the uncommitted changes in a.txt",
			);
		},
	);

	test("git reset --hard is denied in a session repo with a dirty submodule, because the reset can reach the work of the submodule", () => {
		const { dir, state } = fresh("made");
		initedRepo(state, dir);
		const module = join(dir, "..", "module");
		dirtyRepoAt(module);
		git(module, "commit", "-q", "-am", "b");
		git(
			dir,
			"-c",
			"protocol.file.allow=always",
			"submodule",
			"add",
			"-q",
			module,
			"sub",
		);
		git(dir, "commit", "-q", "-m", "sub");
		git(dir, "config", "submodule.recurse", "false");
		write(dir, { "sub/a.txt": "c\n" });
		expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
			"discards the uncommitted changes in a.txt, sub.",
		);
	});

	test.each([
		["git init NEW && cp -R OWNER/. NEW", "git reset --hard", "a.txt"],
		[
			"git init NEW && rm -rf NEW/.git && mv OWNER/.git NEW/.git",
			"git reset --hard",
			"a.txt",
		],
		["git init NEW && cat OWNER/a.txt > NEW/a.txt", "git clean -fd", "a.txt"],
		["git init NEW && cat < OWNER/a.txt > NEW/a.txt", "git clean -fd", "a.txt"],
	])(
		"[control:sg-session-repo-copied] after %s a discard in the new repo is denied, because the line writes into the target",
		(command, discard, file) => {
			const { dir, state } = fresh("new");
			const parent = join(dir, "..");
			const owner = join(parent, "owner");
			dirtyRepoAt(owner);
			const made = command.replaceAll("OWNER", owner).replaceAll("NEW", dir);
			expect(sessionRun(made, parent, state).kind).toBe("allow");
			expect(spawnSync("sh", ["-c", made], { cwd: parent }).status).toBe(0);
			expect(sessionRun("ls", parent, state).kind).toBe("allow");
			expect(reason(sessionRun(discard, dir, state))).toContain(file);
		},
	);

	test("[control:sg-session-repo-read] reads without output keep a bound record while an outside read redirected into the repo drops it", () => {
		const { dir, state } = fresh("bound-read");
		const parent = join(dir, "..");
		const owner = join(parent, "owner-read");
		dirtyRepoAt(owner);
		initedRepo(state, dir);
		expect(sessionRun("git status", dir, state).kind).toBe("allow");
		expect(
			sessionRun(
				`cat ${owner}/a.txt && df -h / && find ${dir} -name '*.txt'`,
				dir,
				state,
			).kind,
		).toBe("allow");
		expect(
			sessionRun(`grep -c a ${dir}/a.txt && cat ${owner}/a.txt`, parent, state)
				.kind,
		).toBe("allow");
		expect(
			sessionRun(`cat < ${dir}/a.txt > ${parent}/outside.txt`, parent, state)
				.kind,
		).toBe("allow");
		expect(
			sessionRun(`cat < a.txt > ${parent}/outside2.txt`, dir, state).kind,
		).toBe("allow");
		expect(sessionRun("git reset --hard", dir, state).kind).toBe("allow");
		expect(
			sessionRun(`cat ${owner}/a.txt > ${dir}/copied.txt`, dir, state).kind,
		).toBe("allow");
		expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
			"discards the uncommitted changes in a.txt",
		);
	});

	test("after git init NEW && cd NEW && cp a.txt b.txt a reset in the new repo passes, because the copy brings no work from outside", () => {
		const { dir, state } = fresh("new");
		const parent = join(dir, "..");
		const made = `git init -q ${dir} && cd ${dir} && echo a > a.txt && cp a.txt b.txt`;
		expect(sessionRun(made, parent, state).kind).toBe("allow");
		expect(spawnSync("sh", ["-c", made], { cwd: parent }).status).toBe(0);
		dirtyRepoAt(dir);
		expect(sessionRun("ls", parent, state).kind).toBe("allow");
		expect(sessionRun("git reset --hard", dir, state).kind).toBe("allow");
	});

	test.each([
		[
			"a Write call",
			(state: string) =>
				({
					kind: "write",
					path: join(state, "session-repos", "s.json"),
					before: undefined,
					after: "[]",
				}) as const,
		],
		[
			"an echo redirect",
			(state: string, cwd: string) =>
				shell(`echo '[]' > ${state}/session-repos/s.json`, cwd),
		],
		[
			"an &> redirect",
			(state: string, cwd: string) =>
				shell(`echo '[]' &> ${state}/session-repos/s.json`, cwd),
		],
		[
			"a cp to a glob",
			(state: string, cwd: string) =>
				shell(`cp x.json ${state}/sess*/s.json`, cwd),
		],
		[
			"a python -c body",
			(state: string, cwd: string) =>
				shell(
					`python3 -c "open('${state}/session-repos/s.json', 'w').write('[]')"`,
					cwd,
				),
		],
	])(
		"[control:sg-session-repo-record] %s into the session repo record folder is denied",
		(_, event) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			const said = reason(
				destructive.run(event(state, dir), {
					...context(dir),
					env: { ASTACK_STATE_DIR: state },
					session: "session-1",
				}),
			);
			expect(said).toContain("session repo record folder");
		},
	);

	test.each<[string, (state: string, dir: string, owner: string) => void]>([
		[
			"another process swaps the git dir of a bound repo",
			(state, dir, owner) => {
				initedRepo(state, dir);
				expect(sessionRun("git status", dir, state).kind).toBe("allow");
				rmSync(join(dir, ".git"), { recursive: true, force: true });
				renameSync(join(owner, ".git"), join(dir, ".git"));
			},
		],
		[
			"a missing target gets a git dir that is older than the call",
			(state, dir, owner) => {
				expect(sessionRun(`git init ${dir}`, join(dir, ".."), state).kind).toBe(
					"allow",
				);
				mkdirSync(dir);
				renameSync(join(owner, ".git"), join(dir, ".git"));
				write(dir, { "a.txt": "b\n" });
			},
		],
		[
			"an empty target gets a git dir that is older than the call",
			(state, dir, owner) => {
				mkdirSync(dir);
				expect(sessionRun(`git init ${dir}`, join(dir, ".."), state).kind).toBe(
					"allow",
				);
				renameSync(join(owner, ".git"), join(dir, ".git"));
				write(dir, { "a.txt": "b\n" });
			},
		],
		[
			"another process copies the git dir and the work of another repo into a bound repo",
			(state, dir, owner) => {
				initedRepo(state, dir);
				expect(sessionRun("git status", dir, state).kind).toBe("allow");
				spawnSync("cp", ["-R", `${owner}/.`, dir]);
			},
		],
		[
			"a new git dir holds an index entry that is older than the call",
			(state, dir, owner) => {
				expect(sessionRun(`git init ${dir}`, join(dir, ".."), state).kind).toBe(
					"allow",
				);
				mkdirSync(dir);
				initRepo(dir);
				copyFileSync(join(owner, ".git/index"), join(dir, ".git/index"));
			},
		],
	])(
		"[control:sg-session-repo-made] a reset is denied when %s",
		(_, prepare) => {
			const { dir, state } = fresh("new");
			const parent = join(dir, "..");
			const owner = join(parent, "owner");
			dirtyRepoAt(owner);
			prepare(state, dir, owner);
			expect(sessionRun("ls", parent, state).kind).toBe("allow");
			expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
				"owner gate",
			);
		},
	);

	test.each([
		["mv ../owner/a.txt a.txt", true],
		['"$TOOL" a.txt', false],
	])(
		"a reset is denied in a bound repo after a later call runs %s in it",
		(command, run) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			dirtyRepoAt(join(dir, "..", "owner"));
			expect(sessionRun("git status", dir, state).kind).toBe("allow");
			expect(sessionRun(command, dir, state).kind).toBe("allow");
			if (run) spawnSync("sh", ["-c", command], { cwd: dir });
			expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
				"discards the uncommitted changes in a.txt",
			);
		},
	);

	test("[control:sg-session-repo-identity] a reset is denied in a dirty repo that another process made at a dropped pending path", () => {
		const { dir, state } = fresh("made");
		const parent = join(dir, "..");
		expect(sessionRun(`git init ${dir}`, parent, state).kind).toBe("allow");
		expect(sessionRun("ls", parent, state).kind).toBe("allow");
		dirtyRepoAt(dir);
		expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
			"discards the uncommitted changes in a.txt",
		);
	});

	test.each([
		["mv OWNER NEW && git init NEW", (owner: string) => dirtyRepoAt(owner)],
		[
			"rmdir NEW && mv OWNER NEW && git init NEW",
			(owner: string, dir: string) => {
				dirtyRepoAt(owner);
				mkdirSync(dir);
			},
		],
	])(
		"[control:sg-session-repo-moved] after %s a reset in the moved repo is denied",
		(command, prepare) => {
			const { dir, state } = fresh("new");
			const parent = join(dir, "..");
			const owner = join(parent, "owner");
			prepare(owner, dir);
			const made = command.replaceAll("OWNER", owner).replaceAll("NEW", dir);
			expect(sessionRun(made, parent, state).kind).toBe("allow");
			expect(spawnSync("sh", ["-c", made], { cwd: parent }).status).toBe(0);
			expect(sessionRun("ls", parent, state).kind).toBe("allow");
			expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
				"discards the uncommitted changes in a.txt",
			);
		},
	);

	test.each([
		[
			"a symlink to another dirty repo",
			(dir: string) => symlinkSync(dirty, dir),
		],
		["a new dirty repo", (dir: string) => dirtyRepoAt(dir)],
	])(
		"[control:sg-session-repo-replaced] a reset is denied at the path of a bound record that now holds %s",
		(_, replace) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			expect(sessionRun("git status", dir, state).kind).toBe("allow");
			rmSync(dir, { recursive: true, force: true });
			replace(dir);
			expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
				"owner gate",
			);
		},
	);

	test.each([
		"git init --separate-git-dir=OTHER/.git NEW",
		"git init --separate-git-dir OTHER/.git NEW",
	])(
		"[control:sg-session-repo-separate] after %s a reset in the new folder is denied",
		(command) => {
			const { dir, state } = fresh("new");
			const other = join(dir, "..", "other");
			dirtyRepoAt(other);
			git(other, "add", "a.txt");
			const parent = join(dir, "..");
			const made = command.replace("OTHER", other).replace("NEW", dir);
			expect(sessionRun(made, parent, state).kind).toBe("allow");
			spawnSync("sh", ["-c", made], { cwd: parent });
			expect(sessionRun("ls", parent, state).kind).toBe("allow");
			expect(reason(sessionRun("git reset --hard", dir, state))).toContain(
				"owner gate",
			);
		},
	);

	const DISCARDED = "discards the uncommitted changes in a.txt";

	test.each([
		["git --git-dir=REPO/.git reset --hard", DISCARDED],
		["git --work-tree=REPO reset --hard", DISCARDED],
		["GIT_DIR=REPO/.git git reset --hard", DISCARDED],
		["GIT_WORK_TREE=REPO git reset --hard", DISCARDED],
		["GIT_INDEX_FILE=REPO/.git/index git reset --hard", DISCARDED],
		["export GIT_DIR=REPO/.git && git reset --hard", DISCARDED],
		["GIT_DIR=REPO/.git; export GIT_DIR; git reset --hard", DISCARDED],
		["declare -x GIT_DIR=REPO/.git; git reset --hard", DISCARDED],
		["set -a; GIT_WORK_TREE=REPO; git reset --hard", DISCARDED],
		[
			'set -o allexport; read -r "$name" < place.txt; git reset --hard',
			DISCARDED,
		],
		['eval "$SETUP"; git reset --hard', DISCARDED],
		[
			'eval "export GIT_WORK_TREE=$W"; git clean -fdx',
			"deletes the untracked files new.txt",
		],
		[". ./env.sh; git checkout -- .", DISCARDED],
		["source ./setup.sh; git reset --hard", DISCARDED],
		[
			"for i in 1 2; do git reset --hard; export GIT_WORK_TREE=REPO; done",
			DISCARDED,
		],
		["f() { git reset --hard; }; declare -x GIT_DIR=REPO/.git; f", DISCARDED],
		["declare -x $'GIT\\x5fDIR=REPO/.git'; git reset --hard", DISCARDED],
		["set -k; git reset --hard GIT_WORK_TREE=REPO", DISCARDED],
		[
			'setopt allexport; read -r "$name" < place.txt; git reset --hard',
			DISCARDED,
		],
		["export $'GIT\\x5fDIR=REPO/.git'; git reset --hard", DISCARDED],
		["export GIT_{DIR,X}=REPO/.git; git reset --hard", DISCARDED],
		[
			"$'\\x65val' $'export GIT\\x5fWORK_TREE=REPO'; git reset --hard",
			DISCARDED,
		],
		["git $'--git\\x2ddir=REPO/.git' reset --hard", DISCARDED],
		["trap '. ./env.sh' DEBUG; git reset --hard", DISCARDED],
		["git config core.worktree REPO; git reset --hard", DISCARDED],
		["git archive HEAD | tar -x -C REPO", DISCARDED],
		["git archive HEAD | tar --directory=REPO -x", DISCARDED],
		["git archive --prefix=REPO/ HEAD | tar -xP", DISCARDED],
		["export TAR_OPTIONS=-CREPO; git archive HEAD | tar -x", DISCARDED],
	])(
		"[control:sg-session-repo-place] %s gets the deny of main in a dirty session repo",
		(command, text) => {
			const { dir, state } = fresh("made");
			initedRepo(state, dir);
			expect(
				reason(sessionRun(command.replaceAll("REPO", dir), dir, state)),
			).toContain(text);
		},
	);

	test("[control:sg-session-repo-hook-env] a place variable in the env of the hook gives no exemption", () => {
		const { dir, state } = fresh("made");
		initedRepo(state, dir);
		const verdict = destructive.run(shell("git reset --hard", dir), {
			...context(dir),
			env: { ASTACK_STATE_DIR: state, GIT_DIR: join(dir, ".git") },
			session: "session-1",
		});
		expect(reason(verdict)).toContain("owner gate");
	});

	test.each<[string, string | undefined, (state: string) => void]>([
		["no session id", undefined, () => {}],
		["an id with a slash", "a/b", () => {}],
		[
			"a state folder that refuses a write",
			"session-1",
			(state) => {
				mkdirSync(state);
				chmodSync(state, 0o500);
			},
		],
	])(
		"[control:sg-session-repo-closed] with %s the discard after git init is denied",
		(_, session, prepare) => {
			const { dir, state } = fresh("made");
			const parent = join(dir, "..");
			prepare(state);
			expect(runAs(session, `git init ${dir}`, parent, state).kind).toBe(
				"allow",
			);
			dirtyRepoAt(dir);
			expect(runAs(session, "ls", parent, state).kind).toBe("allow");
			const said = reason(runAs(session, "git reset --hard", dir, state));
			if (session === "session-1") chmodSync(state, 0o755);
			expect(said).toContain("discards the uncommitted changes in a.txt");
		},
	);

	test("[control:sg-session-repo-save-fails] a pending entry that binds in a call whose save fails passes the discard of that call", () => {
		const { dir, state } = fresh("made");
		initedRepo(state, dir);
		const folder = join(state, "session-repos");
		chmodSync(folder, 0o500);
		const first = sessionRun("git reset --hard", dir, state).kind;
		const second = sessionRun("git reset --hard", dir, state).kind;
		chmodSync(folder, 0o755);
		expect([first, second]).toEqual(["allow", "allow"]);
		expect(
			JSON.parse(readFileSync(join(folder, "session-1.json"), "utf8")),
		).toEqual([
			{
				kind: "pending",
				path: realpathSync(dir),
				free: { kind: "missing", since: expect.stringMatching(/^\d+$/) },
			},
		]);
	});

	test.each<[string, (state: string, target: string) => string]>([
		[
			"a record file that is a folder",
			(state) => {
				mkdirSync(join(state, "session-repos", "session-1.json"), {
					recursive: true,
				});
				return state;
			},
		],
		[
			"a record of a wrong shape",
			(state) => {
				mkdirSync(join(state, "session-repos"), { recursive: true });
				writeFileSync(
					join(state, "session-repos", "session-1.json"),
					'[{"kind":"bound","path":"/x"}]',
				);
				return state;
			},
		],
		[
			"a pending path with a NUL byte",
			(state) => {
				mkdirSync(join(state, "session-repos"), { recursive: true });
				writeFileSync(
					join(state, "session-repos", "session-1.json"),
					JSON.stringify([{ kind: "pending", path: "/tmp/a\u0000b" }]),
				);
				return state;
			},
		],
		[
			"a state path that is a file",
			(state) => {
				writeFileSync(state, "x");
				return state;
			},
		],
		[
			"an init target that is a file",
			(state, target) => {
				writeFileSync(target, "x");
				return state;
			},
		],
	])(
		"[control:sg-session-repo-total] with %s a call still denies a force-push and a discard in another repo",
		(_, fault) => {
			const { dir, state } = fresh("made");
			const parent = join(dir, "..");
			const used = fault(state, dir);
			const command = `git init ${dir}; git push --force origin main; git -C ${dirty} reset --hard`;
			const said = reason(sessionRun(command, parent, used));
			const later = sessionRun("git status", parent, used).kind;
			expect(said).toContain("shared branch main");
			expect(said).toContain("discards the uncommitted changes in notes.txt");
			expect(later).toBe("allow");
		},
	);
});
