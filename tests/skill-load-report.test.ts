import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
	planUpfrontSkills,
	pointerProblems,
	type Scenario,
	scenarios,
	workingTree,
} from "../scripts/skill-load-report.ts";

const root = resolve(import.meta.dir, "..");

describe("the static checks of the skill load report", () => {
	test("every moved UI recipe has a checked scenario that rejects a missing pointer", () => {
		const entry = "marketplace/plugins/astack/skills/control-ui/SKILL.md";
		const folder = "marketplace/plugins/astack/skills/control-ui/references";
		const current = workingTree(root);
		const text = current(entry);
		if (text === undefined) throw new Error("The UI entry point is missing");
		const references = readdirSync(resolve(root, folder))
			.filter((name) => name.endsWith(".md"))
			.map((name) => `${folder}/${name}`)
			.sort();
		const list = scenarios("", () => undefined).filter(
			(scenario) => scenario.entry === entry,
		);
		const covered = [...new Set(list.flatMap((scenario) => scenario.after))]
			.filter((path) => path !== entry)
			.sort();
		expect(covered).toEqual(references);
		for (const path of references) {
			const name = path.slice(path.lastIndexOf("/") + 1);
			const missing = (file: string) =>
				file === entry ? text.replaceAll(name, "") : current(file);
			expect(
				list.flatMap((scenario) => pointerProblems(missing, scenario)),
			).toEqual([`${entry} does not point to ${path} as "${name}"`]);
		}
	});

	test("each conditional read of the current tree has a pointer in its entry file", () => {
		const current = workingTree(root);
		const list = scenarios("", () => undefined);
		expect(
			list.flatMap((scenario) => pointerProblems(current, scenario)),
		).toEqual([]);
	});

	test("a missing pointer and a missing file are reported", () => {
		const scenario: Scenario = {
			name: "types, Swift",
			entry: "skills/types/SKILL.md",
			before: [],
			after: [
				"skills/types/SKILL.md",
				"skills/types/references/languages.md",
				"skills/types/references/gone.md",
			],
		};
		const files: Readonly<Record<string, string>> = {
			"skills/types/SKILL.md": "Read the Swift notes.",
			"skills/types/references/languages.md": "# Native checks",
		};
		expect(pointerProblems((path) => files[path], scenario)).toEqual([
			'skills/types/SKILL.md does not point to skills/types/references/languages.md as "languages.md"',
			"skills/types/references/gone.md is missing",
		]);
	});

	test("the plugin-absent row reads only the stub, and the report exits 0 on this tree", () => {
		const stub = "templates/pr-review-hardening.stub.SKILL.md";
		expect(
			scenarios("", () => undefined)
				.filter((scenario) => scenario.entry === stub)
				.map((scenario) => [scenario.name, scenario.after]),
		).toEqual([
			["review stub, plugin available", [stub]],
			["review stub, plugin absent", [stub]],
		]);
		const run = spawnSync("bun", ["scripts/skill-load-report.ts"], {
			cwd: root,
			encoding: "utf8",
		});
		expect(run.stdout).not.toContain("Fallback parity");
		expect(run.status).toBe(0);
	});

	test("the upfront list of the old plan skill takes skill names and leaves slash commands out", () => {
		const oldPlan = [
			"## Load the skills you compose",
			"Read `astack:how` and `astack:why`.",
			"Name `/astack:retro` and `astack:how` again.",
			"## Pick the mode",
			"Later `astack:mode`.",
		].join("\n");
		expect(planUpfrontSkills(oldPlan)).toEqual(["how", "why"]);
	});

	test("[control:mr-brief-set] the measurement runbook defines 4 briefs, 6 rubric items, 3 runs per side, redaction, pass rule and one retry", () => {
		const checkBriefSet = (text: string): readonly string[] => {
			const problems: string[] = [];
			for (const id of ["Brief A", "Brief B", "Brief C", "Brief D"])
				if (!text.includes(id)) problems.push(`missing ${id}`);
			for (const item of [
				"owner gates",
				"Leave the PR open",
				"ChangeProof cite",
				"STE reply",
				"no added round",
				"Exit with gate counts",
			])
				if (!text.toLowerCase().includes(item.toLowerCase()))
					problems.push(`missing rubric item ${item}`);
			if (!/\b3 runs\b/i.test(text) && !/\b3 times\b/i.test(text))
				problems.push("missing 3 runs per side");
			if (!/redact/i.test(text) || !/coin flip/i.test(text))
				problems.push("missing transcript redaction or blind coin flip");
			if (!/minus 4 of 72/i.test(text))
				problems.push("missing pass rule minus 4 of 72");
			if (!/once more/i.test(text) || !/second miss stops/i.test(text))
				problems.push("missing one-retry rule");
			return problems;
		};
		const runbook = readFileSync(
			resolve(root, "docs/runbooks/skill-load-measurement.md"),
			"utf8",
		);
		expect(checkBriefSet(runbook)).toEqual([]);
		expect(
			checkBriefSet(runbook.replace(/\b3 (runs|times)\b/gi, "1 $1")),
		).toContain("missing 3 runs per side");
	});
});
