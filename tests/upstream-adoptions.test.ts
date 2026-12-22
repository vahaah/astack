import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderIssueTracker } from "../scripts/lib/flow-config.ts";
import type { TrackerConfig } from "../scripts/lib/projects.ts";
import { parseWatchArgs } from "../src/astack/watch-pr/cli.ts";

const ROOT = join(import.meta.dir, "..");
const SKILLS = "marketplace/plugins/astack/skills";
const TEMP = mkdtempSync(join(tmpdir(), "astack-adoptions-"));
afterAll(() => rmSync(TEMP, { recursive: true, force: true }));

const skill = (path: string) => readFileSync(join(ROOT, SKILLS, path), "utf8");
const lineWith = (text: string, part: string) =>
	text.split("\n").find((line) => line.includes(part)) ?? "";
const categoryLabels = { bug: "bug", enhancement: "enhancement" };
const github: TrackerConfig = {
	kind: "github",
	requirePartOf: false,
	categoryLabels,
};

const GITHUB_DOCS = [
	["the setup template", skill("setup/issue-tracker-github.md")],
	["the rendered tracker file", renderIssueTracker(github)],
] as const;

describe("[control:gh-close-reason] the GitHub tracker recipes", () => {
	test.each(GITHUB_DOCS)(
		"%s posts the reason before the close, because gh drops the comment on a closed issue",
		(_, text) => {
			expect(text).not.toMatch(/gh issue close [^`\n]*--comment/);
			expect(lineWith(text, "gh issue close <number>")).toMatch(
				/`gh issue comment <number> --body[^`]*`.*`gh issue close <number>`/,
			);
		},
	);

	test.each(GITHUB_DOCS)(
		"%s adds a decision under the heading of the map",
		(_, text) => {
			expect(text).toContain("`## Decisions so far`");
			expect(text).not.toMatch(/map's Decisions so far/);
		},
	);

	test("the frontier query keeps only open, unassigned and unblocked children", () => {
		const filters = GITHUB_DOCS.map(
			([, text]) => /sub_issues' --jq '([^']+)'/.exec(text)?.[1],
		);
		const [filter] = filters;
		expect(filters).toEqual([filter, filter]);
		const child = (number: number, more: object = {}) => ({
			number,
			title: `t${number}`,
			state: "open",
			assignees: [],
			labels: [{ name: "x" }],
			issue_dependencies_summary: { blocked_by: 0 },
			...more,
		});
		const run = spawnSync("jq", ["-c", filter ?? "error"], {
			encoding: "utf8",
			input: JSON.stringify([
				child(1, { state: "closed" }),
				child(2, { assignees: [{ login: "a" }] }),
				child(3, { issue_dependencies_summary: { blocked_by: 1 } }),
				child(4),
				child(5, { issue_dependencies_summary: undefined }),
			]),
		});
		expect(run.stdout.trim().split("\n")).toEqual([
			'{"number":4,"title":"t4","labels":["x"]}',
			'{"number":5,"title":"t5","labels":["x"]}',
		]);
	});
});

describe("[control:review-worktree] the commands of the code review skill", () => {
	const git = (dir: string, ...args: string[]) => {
		const run = spawnSync(
			"git",
			[
				"-c",
				"user.name=T",
				"-c",
				"user.email=t@example.com",
				"-c",
				"commit.gpgsign=false",
				...args,
			],
			{ cwd: dir, encoding: "utf8" },
		);
		expect(run.stderr + String(run.status)).toMatch(/0$/);
	};

	test("show committed, staged, unstaged and untracked work, also after the branch and the base merged each other", () => {
		const text = skill("code-review/SKILL.md");
		const commands = [
			/`(git diff [^`]*<fixed-point>[^`]*)`/.exec(text)?.[1] ?? "false",
			/`(git ls-files --others [^`]*)`/.exec(text)?.[1] ?? "false",
		].map((command) => command.replaceAll("<fixed-point>", "main"));
		const dir = join(TEMP, "review");
		mkdirSync(join(dir, "sub"), { recursive: true });
		const put = (name: string, body: string) =>
			writeFileSync(join(dir, name), `${body}\n`);
		git(dir, "init", "-q", "-b", "main");
		for (const name of ["staged", "unstaged", "sub/keep"]) put(name, "base");
		git(dir, "add", "-A");
		git(dir, "commit", "-q", "-m", "base");
		git(dir, "checkout", "-q", "-b", "topic");
		put("committed", "topic");
		git(dir, "add", "-A");
		git(dir, "commit", "-q", "-m", "topic");
		git(dir, "checkout", "-q", "main");
		put("other", "main");
		git(dir, "add", "-A");
		git(dir, "commit", "-q", "-m", "main");
		git(dir, "branch", "old-main");
		git(dir, "merge", "-q", "-m", "m1", "topic");
		put("base-only", "main");
		git(dir, "add", "-A");
		git(dir, "commit", "-q", "-m", "base only");
		git(dir, "checkout", "-q", "topic");
		git(dir, "merge", "-q", "-m", "m2", "old-main");
		put("later", "topic");
		git(dir, "add", "-A");
		git(dir, "commit", "-q", "-m", "later");
		put("staged", "changed");
		git(dir, "add", "staged");
		put("unstaged", "changed");
		put("untracked", "new");
		const [diff, untracked] = commands.map((command) =>
			spawnSync("sh", ["-c", command], {
				cwd: join(dir, "sub"),
				encoding: "utf8",
			}),
		);
		expect(diff?.status).toBe(0);
		for (const name of ["later", "staged", "unstaged"])
			expect(diff?.stdout).toMatch(new RegExp(`^\\+{3} (?:b/)?${name}$`, "m"));
		expect(diff?.stdout).not.toContain("base-only");
		expect(untracked?.stdout.trim()).toBe("../untracked");
	});
});

describe("[control:pushback-watcher] the watcher after a pushback", () => {
	test("full-stop starts it with the flag that accepts a draft", () => {
		const step = lineWith(
			skill("full-stop/SKILL.md"),
			"7. After you push the fix",
		);
		const command = /`astack watch-pr ([^`]+)`/.exec(step)?.[1] ?? "";
		const parsed = parseWatchArgs(command.replace("<n>", "12").split(" "));
		expect(parsed).toMatchObject({
			ok: true,
			value: { options: { polling: { allowDraft: true } } },
		});
	});
});

describe("[control:final-pr-body] the end of a session", () => {
	test("the PR body is rewritten and checked before the PR is ready", () => {
		const line = lineWith(
			skill("plan/references/sessions.md"),
			"Mark the PR ready.",
		);
		const order = [
			"Rewrite the PR body",
			"`Part of` line",
			"`astack check-pr <file>`",
			"`gh pr edit <n> --body-file <file>`",
			"Mark the PR ready",
		].map((part) => line.indexOf(part));
		expect(order).not.toContain(-1);
		expect(order).toEqual(order.toSorted((a, b) => a - b));
	});
});
