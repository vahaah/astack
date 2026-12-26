import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const SKILLS = "marketplace/plugins/astack/skills";
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8");
const CATCH_UP = `${SKILLS}/catch-up/SKILL.md`;

const section = (text: string, heading: string): string => {
	const start = text.indexOf(`\n## ${heading}\n`);
	if (start < 0) throw new Error(`no section "${heading}"`);
	const end = text.indexOf("\n## ", start + 1);
	return text.slice(start, end < 0 ? text.length : end);
};

const inOrder = (text: string, parts: readonly string[]): readonly number[] =>
	parts.map((part) => text.indexOf(part));

const FOLDED = [
	"babysit-pr",
	"file-pr",
	"takeover",
	"modernize",
	"figure-it-out",
	"show-me-your-work",
	"reflect",
	"sharpen",
	"in-your-own-words",
	"benchmark-checklist",
	"recall",
	"architect",
	"swarm",
	"interrogate",
	"setup-models",
	"control-cli",
] as const;

const NAME = FOLDED.join("|");
const STALE = new RegExp(
	`\\bastack[:-](?:${NAME})(?![\\w-])|\\bskills/(?:${NAME})/`,
);

const findStale = (
	entries: readonly (readonly [path: string, text: string])[],
): readonly string[] =>
	entries.flatMap(([path, text]) =>
		text
			.split("\n")
			.flatMap((line, index) =>
				STALE.test(line) ? [`${path}:${index + 1}`] : [],
			),
	);

const EXEMPT = [
	"docs/adr/",
	"docs/plans/",
	".astack/proof/",
	"upstream/",
	"dist/",
	"tests/",
];

describe("skill consolidation", () => {
	test("[control:sc-no-stale-name] no live text, code or config names a folded skill", () => {
		const listed = spawnSync(
			"git",
			[
				"ls-files",
				"*.md",
				"*.json",
				"*.ts",
				"*.allow",
				"*.mmd",
				"*.yaml",
				"*.yml",
				"*.sh",
				"*.py",
			],
			{ cwd: ROOT, encoding: "utf8" },
		);
		expect(listed.status).toBe(0);
		const files = listed.stdout
			.split("\n")
			.filter(Boolean)
			.filter(
				(path) =>
					!EXEMPT.some((prefix) => path.startsWith(prefix)) &&
					path !== "CHANGELOG.md" &&
					existsSync(join(ROOT, path)),
			)
			.map((path) => [path, read(path)] as const);
		const kinds = new Set(files.map(([path]) => extname(path)));
		expect([".yml", ".sh", ".py"].filter((kind) => !kinds.has(kind))).toEqual(
			[],
		);
		expect(findStale(files)).toEqual([]);
		expect(
			findStale([
				["a.md", "Run `/astack:architect` first."],
				["b.json", '"marketplace/plugins/astack/skills/swarm/SKILL.md"'],
				["c.allow", "astack-control-cli: tmux"],
				["d.md", "Keep the `architect runners` and `swarm workers` roles."],
				["e.md", "Read `astack:arena` and `astack:setup`."],
				[
					"f.yml",
					"run: astack skill-path astack:architect references/design-red-flags.md",
				],
			]),
		).toEqual(["a.md:1", "b.json:1", "c.allow:1", "f.yml:1"]);
	});

	test("[control:sc-folded-gone] no skill folder of a folded skill stays", () => {
		const left = FOLDED.filter((name) => existsSync(join(ROOT, SKILLS, name)));
		expect(left).toEqual([]);
	});

	test("[control:sc-catch-up] catch-up drops or updates own work and never merges, rebases or force-pushes", () => {
		const text = read(`${SKILLS}/catch-up/SKILL.md`);
		expect(text).toMatch(/^disable-model-invocation: true$/m);
		expect(text).toContain('"catch up"');
		expect(text).toContain("gh api user");
		expect(text).toContain("references/refresh.md");
		expect(text).toMatch(/recorded handle/);
		expect(text).toMatch(/only when each close and each comment succeeded/);
		expect(text).toContain("Never pass `--delete-branch`");
		expect(text).not.toContain("--force-with-lease");
		expect(text).toContain("Never merge the PR");
		expect(text).toContain("Never rebase or force-push.");
	});

	test("catch-up checks out the named PR in a new worktree before the head check of Continue, and reads that PR by number", () => {
		const text = read(CATCH_UP);
		const order = [
			"`git worktree add --detach <dir>`",
			"`gh pr checkout <n> --detach`",
			"`astack check pr-head`",
			"`references/refresh.md`",
		];
		const continueSteps = section(text, "Continue");
		expect(order.filter((part) => !continueSteps.includes(part))).toEqual([]);
		const at = inOrder(continueSteps, order);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		expect(section(text, "Read the state")).not.toContain(
			"astack check pr-head",
		);
		expect(section(text, "Drop")).not.toContain("astack check pr-head");
		expect(text.match(/`gh pr view (?!<n> )[^`]+`/g)).toBeNull();
	});

	test("catch-up pushes the detached worktree to the PR branch by name with no force, then removes that worktree through the cleanup gates", () => {
		const text = read(CATCH_UP);
		const order = [
			"steps 1 to 8 of `references/refresh.md`",
			"`git push <head repository URL> HEAD:<headRefName>`",
			"`playbooks/worktree-cleanup.md`",
		];
		const continueSteps = section(text, "Continue");
		expect(order.filter((part) => !continueSteps.includes(part))).toEqual([]);
		const at = inOrder(continueSteps, order);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		expect(continueSteps).not.toContain("`git push`");
		expect(continueSteps).not.toContain("--force");
		const fields = (
			text.match(/`gh pr view <n> --json ([^`]*)`/)?.[1] ?? ""
		).split(",");
		expect(
			["headRefName", "headRepositoryOwner", "headRepository"].filter(
				(field) => !fields.includes(field),
			),
		).toEqual([]);
	});

	test("catch-up posts each close reason through leaving-pr-comments before the close, passes no inline comment, and holds each comment at the client gate", () => {
		const text = read(CATCH_UP);
		const drop = section(text, "Drop");
		expect(drop).not.toContain("--comment");
		const steps = drop.split("\n").filter((line) => /^\d+\. /.test(line));
		const commentSteps = steps.flatMap((step, index) =>
			step.includes("`astack:leaving-pr-comments`") ? [index + 1] : [],
		);
		const closeSteps = steps.flatMap((step, index) =>
			/`gh (?:pr|issue) close <n>`/.test(step) ? [index + 1] : [],
		);
		expect([commentSteps, closeSteps]).toEqual([
			[1, 4],
			[2, 3],
		]);
		expect(steps.find((step) => step.includes("client message"))).toContain(
			"steps 1 and 4",
		);
		expect(section(text, "Never")).toContain(
			"Post no comment other than the comments of Drop steps 1 and 4.",
		);
	});

	test("catch-up lists the result for each item without a reply limit", () => {
		const text = read(CATCH_UP);
		expect(text).toContain("Give each item for the owner its own line");
		expect(text).not.toMatch(/\b6 lines\b/);
	});

	test.each([`${SKILLS}/council/SKILL.md`, `${SKILLS}/sol-loop/SKILL.md`])(
		"%s records BASE_SHA and FIRST_REVIEWED as full SHAs before the review-growth command, which refuses a ref name or a short SHA",
		(path) => {
			const text = read(path);
			const growth =
				"`astack check review-growth --base <BASE_SHA> --first-reviewed <FIRST_REVIEWED> --head HEAD`";
			expect(
				text
					.split("\n")
					.filter((line) => line.includes("astack check review-growth")),
			).toEqual([expect.stringContaining(growth)]);
			const growthAt = text.indexOf(growth);
			expect(
				["BASE_SHA", "FIRST_REVIEWED"].filter((name) => {
					const at = text.search(
						new RegExp(
							`\`git (?:rev-parse|merge-base) [^\`]+\` as \`${name}\``,
						),
					);
					return at < 0 || at > growthAt;
				}),
			).toEqual([]);
		},
	);

	test("full-stop holds the draft on pushback and checks for automatic merges before each push", () => {
		const text = read(`${SKILLS}/full-stop/SKILL.md`);
		const draft = section(text, "Draft on pushback");
		expect(section(text, "No merge")).toContain("Never merge the PR");
		expect(text).toMatch(/before each push.*auto-merge/i);
		expect(draft).toContain("Keep the PR a draft until the hand-off reply");
		expect(draft).toContain("Never merge");
		expect(draft).toContain("--allow-draft");
	});

	test("[control:sc-status] the read-only resume part is Status and starts no work", () => {
		const resume = read(`${SKILLS}/mode/references/resume.md`);
		expect(resume).toMatch(/^## Status$/m);
		expect(resume).not.toMatch(/^## Catch up$/m);
		expect(resume).toMatch(/only reads and starts no work/);
	});

	test("council gives each seat the diff as a file, because a gemini seat in plan mode cannot run git", () => {
		const council = read(`${SKILLS}/council/SKILL.md`);
		expect(council).toContain("`git diff <BASE_SHA> > <out>/diff.txt`");
		expect(council).toContain("Read: <out>/diff.txt.");
		expect(council).not.toContain("Read: git diff <BASE_SHA>.");
	});

	test("[control:sc-code-model] all skill and worker instructions keep the native model and merge tools available", () => {
		const files = [SKILLS, "marketplace/plugins/astack/agents"].flatMap((dir) =>
			readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })
				.filter((name) => name.endsWith(".md"))
				.map((name) => join(dir, name)),
		);
		const entries = files.filter((path) => path.endsWith("/SKILL.md"));
		expect(entries).toHaveLength(28);
		const forced =
			/^(?:model: (?!inherit$)|effort: )|(?:defaults? to|missing, use) `(?:opus|sonnet|haiku)`|merge guard|merge grant|with no merge authority|gh pr merge|pull_request_merge|run_in_background: true|write every reply in/i;
		const violations = (text: string) =>
			text.split("\n").filter((line) => forced.test(line));
		expect(
			violations("model: inherit\nmodel: opus\nRun `gh pr merge`."),
		).toEqual(["model: opus", "Run `gh pr merge`."]);
		expect(
			files.flatMap((file) =>
				violations(read(file)).map((line) => `${file}: ${line}`),
			),
		).toEqual([]);
		expect(read(`${SKILLS}/mode/references/subagents.md`)).toContain(
			"Use the host model",
		);
		expect(read(`${SKILLS}/setup/references/models.md`)).toContain(
			"inherit-parent",
		);
	});

	test("Shipping reads repo rules from the base and applies only explicit merge settings", () => {
		const shipping = read(`${SKILLS}/mode/playbooks/shipping.md`);
		const policy = section(shipping, "Merge policy");
		expect(policy).toMatch(
			/base branch.*`AGENTS\.md`.*`\.astack\/profile\.json`/,
		);
		expect(policy).toMatch(
			/`merge\.authority: turn`.*approval.*`merge\.standingBases`/,
		);
		expect(policy).toMatch(/`merge\.authority: standing`.*permits/);
		expect(policy).toMatch(/`merge\.requireChecks: true`.*current head/);
		expect(policy).toContain(
			"Without a merge policy, follow the task and the host",
		);
		expect(policy).toMatch(/full stop.*review only.*never merge/i);
		for (const file of [
			"full-send/SKILL.md",
			"mode/playbooks/autopilot-full.md",
			"mode/playbooks/autopilot-stack.md",
			"pr-review-hardening/SKILL.md",
			"mode/references/create-pr.md",
		]) {
			expect(read(join(SKILLS, file))).toContain("playbooks/shipping.md");
		}
	});

	test("the default route uses the repo workflow and keeps formal proof optional", () => {
		for (const file of [
			"mode/references/card.md",
			"mode/SKILL.md",
			"coding-guide/SKILL.md",
			"mode/references/worker.md",
		]) {
			const text = read(join(SKILLS, file));
			expect(text).toMatch(/user.*repo/i);
			expect(text).toMatch(/native tools/i);
			expect(text).toMatch(/ChangeProof.*only when the user or repo/i);
			expect(text).not.toMatch(
				/every change follows|a delegation grant|6 lines or fewer|only .* grants a merge/i,
			);
		}
	});

	test("domain terms separate concepts within a context and allow local meanings across contexts", () => {
		const domain = read(`${SKILLS}/domain-modeling/SKILL.md`);
		expect(domain).toMatch(/one context.*distinct names/i);
		expect(domain).toMatch(/across contexts.*same noun/i);
	});
});
