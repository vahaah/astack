import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const SKILLS = "marketplace/plugins/astack/skills";
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8");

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
			["ls-files", "*.md", "*.json", "*.ts", "*.allow", "*.mmd", "*.yaml"],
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
		expect(findStale(files)).toEqual([]);
		expect(
			findStale([
				["a.md", "Run `/astack:architect` first."],
				["b.json", '"marketplace/plugins/astack/skills/swarm/SKILL.md"'],
				["c.allow", "astack-control-cli: tmux"],
				["d.md", "Keep the `architect runners` and `swarm workers` roles."],
				["e.md", "Read `astack:arena` and `astack:setup`."],
			]),
		).toEqual(["a.md:1", "b.json:1", "c.allow:1"]);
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

	test("[control:sc-status] the read-only resume part is Status and starts no work", () => {
		const resume = read(`${SKILLS}/mode/references/resume.md`);
		expect(resume).toMatch(/^## Status$/m);
		expect(resume).not.toMatch(/^## Catch up$/m);
		expect(resume).toMatch(/only reads and starts no work/);
	});
});
