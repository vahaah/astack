import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import fc from "fast-check";
import type { Verdict } from "../../src/astack/hook/events.ts";
import { handler as destructive } from "../../src/astack/hook/handlers/destructive.ts";
import { processPorts } from "../../src/astack/ports.ts";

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

function verdict(command: string): Verdict {
	return destructive.run(
		{ kind: "shell", command, cwd: repo },
		{
			tool: "claude-code",
			event: "PreToolUse",
			cwd: repo,
			projectDir: repo,
			env: { ASTACK_STATE_DIR: join(root, "state") },
			today: "2026-11-22",
			ports: processPorts(),
			session: "law",
		},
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

const chains = fc.array(fc.constantFrom(...WRAPPERS), {
	minLength: 1,
	maxLength: 3,
});

describe("the wrapper law of the destructive guard", () => {
	test.each(COMMANDS)(
		"[control:sg-wrapper-law] the guard keeps the verdict and reason of %s under wrappers and its decision under xargs",
		(plain) => {
			const expected = verdict(plain);
			fc.assert(
				fc.property(chains, (chain) => {
					expect(verdict(`${chain.join(" ")} ${plain}`)).toEqual(expected);
				}),
				{ numRuns: 15 },
			);
			fc.assert(
				fc.property(chains, (chain) => {
					expect(verdict(`xargs ${chain.join(" ")} ${plain}`).kind).toBe(
						expected.kind,
					);
				}),
				{ numRuns: 10 },
			);
		},
	);
});
