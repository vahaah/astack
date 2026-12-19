import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const skills = join(import.meta.dir, "../marketplace/plugins/astack/skills");
const read = (path: string) => readFileSync(join(skills, path), "utf8");
const seats = read("arena/references/external-seats.md");
const solLoop = read("sol-loop/SKILL.md");
const setupModels = read("setup/references/models.md");

const readOnlyFlag: Readonly<Record<string, string>> = {
	codex: "-s read-only",
	gemini: "--approval-mode plan",
	"cursor-agent": "--mode ask",
	claude: "--permission-mode plan",
};

function section(text: string, heading: string): string {
	const from = text.indexOf(`\n## ${heading}\n`);
	if (from === -1) throw new Error(`no section ${heading}`);
	const to = text.indexOf("\n## ", from + 1);
	return text.slice(from, to === -1 ? undefined : to);
}

function lineWith(text: string, start: string): string {
	const line = text.split("\n").find((entry) => entry.includes(start));
	if (line === undefined) throw new Error(`no line holds "${start}"`);
	return line;
}

const valuesIn = (text: string): string[] => [
	...new Set(
		[
			...text.matchAll(
				/`((?:codex|gemini|claude|cursor-agent)(?::<model>)?)`/g,
			),
		].map((match) => match[1] ?? ""),
	),
];

const cliOf = (value: string): string => value.split(":")[0] ?? value;

function listedValues(text: string): string[] {
	const intro = text.slice(0, text.indexOf("\n## "));
	return intro
		.split("\n")
		.filter((line) => line.startsWith("- "))
		.flatMap(valuesIn);
}

function formsAfter(text: string, intro: string): string[] {
	const block = text.slice(text.indexOf(intro)).split("```")[1] ?? "";
	return block.split("\n").filter((line) => line.trim() !== "");
}

const readOnlyForms = (text: string): string[] =>
	formsAfter(text, "Use these forms for a read-only reviewer or judge:");

function missingSeats(text: string, values: readonly string[]): string[] {
	const listed = listedValues(text);
	const forms = readOnlyForms(text);
	return values.filter((value) => {
		const cli = cliOf(value);
		const flag = readOnlyFlag[cli];
		return (
			!listed.includes(value) ||
			flag === undefined ||
			!forms
				.map((form) => form.replace(/^cd \S+ && /, ""))
				.some((form) => form.startsWith(`${cli} `) && form.includes(flag))
		);
	});
}

function familiesOf(text: string): ReadonlyMap<string, string> {
	const sentence = lineWith(text, "is OpenAI");
	return new Map(
		[...sentence.matchAll(/`([^`]+)` is (\w+)/g)].map((match) => [
			match[1] ?? "",
			match[2] ?? "",
		]),
	);
}

const selection =
	"Take the first value of that line whose family is not the family of the session model.";
const defaults =
	/With no line, take `([^`]+)` under an (\w+) model and `([^`]+)` otherwise\./;
const blocker =
	"With no listed value of another family, report the blocker and stop.";
const noStandIn =
	"When the CLI is missing or signed out, report the blocker and stop. Never put another model in its place.";

const solLoopValues = () => valuesIn(section(solLoop, "The reviewer"));
const setupValues = () =>
	valuesIn(lineWith(setupModels, "For `sol-loop reviewer`, accept"));

describe("the seats of the sol-loop reviewer", () => {
	test("[control:sl-seat] each value that sol-loop or the setup models reference takes for the reviewer has a listed read-only form", () => {
		const values = [...solLoopValues(), ...setupValues()];
		expect(values).toEqual(
			expect.arrayContaining(["codex", "gemini", "gemini:<model>", "claude"]),
		);
		expect(missingSeats(seats, values)).toEqual([]);
		expect(
			missingSeats(
				seats.replace(
					/^(cd \S+ && )?claude -p .*$/m,
					"$1claude -p --add-dir <out>",
				),
				values,
			),
		).toEqual(values.filter((value) => cliOf(value) === "claude"));
	});

	test("[control:sl-family] sol-loop takes a seat of another family than the session model, also with no role line", () => {
		const families = familiesOf(seats);
		expect(families.get("codex")).toBe("OpenAI");
		expect(families.get("claude")).toBe("Anthropic");
		expect(families.get("gemini")).toBe("Google");
		expect(solLoop).toContain(selection);
		expect(solLoop).not.toContain("When the role is missing, use `codex`.");
		const [, underFamily, familyModel, otherwise] =
			defaults.exec(solLoop) ?? [];
		expect(familyModel).toBe("OpenAI");
		expect(families.get(underFamily ?? "")).not.toBe(familyModel);
		expect(families.get(otherwise ?? "")).toBe(familyModel);
	});

	test("the rule header of the setup models reference and the cross-family row of the mode name each value that it accepts for the reviewer", () => {
		const subagents = read("mode/references/subagents.md");
		const header = lineWith(setupModels, "# External seats (");
		const row = lineWith(subagents, "| Cross-family reviewer |");
		const values = setupValues();
		expect(values).toEqual(
			expect.arrayContaining(["claude", "claude:<model>"]),
		);
		expect(values.filter((value) => !header.includes(value))).toEqual([]);
		expect(values.filter((value) => !valuesIn(row).includes(value))).toEqual(
			[],
		);
	});

	test("each sol-loop round reads a diff of the current tree, because the next round writes the diff and status files again into one named folder", () => {
		const outFolder =
			"`<out>` is a new folder from `mktemp -d`, outside the checkout.";
		const rewrite =
			"Write `<out>/diff.txt` and `<out>/status.txt` again with the commands of step 1.";
		expect(solLoop.indexOf(outFolder)).toBeGreaterThan(-1);
		expect(solLoop.indexOf(outFolder)).toBeLessThan(solLoop.indexOf("<out>/"));
		expect(section(solLoop, "4. Start the next round")).toContain(rewrite);
	});

	test("setup offers plain gemini to a reviewer or judge, and offers gemini:<model> only for a newer Pro generation of a working login", () => {
		const bullet = setupModels.slice(
			setupModels.indexOf("- Run `command -v gemini`."),
			setupModels.indexOf("- Run `command -v cursor-agent`."),
		);
		expect(bullet).toContain(
			"Offer `gemini` for a reviewer or a judge, because plan mode sends `gemini` to the Pro model of the CLI.",
		);
		expect(bullet).toContain(
			"After the login check passes, list the models with `gemini --list-models`, because a failed login gives a default catalog.",
		);
		expect(bullet).toContain(
			"Offer `gemini:<model>` only for a Pro model of a newer generation than the Pro model that the `auto` entry names.",
		);
		expect(bullet).not.toContain("the newest listed model by version");
	});

	test("a gemini reviewer or judge reads the <out> folder and gets the diff from its brief or a file, because plan mode blocks git", () => {
		const noGit =
			"A gemini seat in plan mode cannot run a shell command, such as `git diff`.";
		const diffFile =
			"Inline the diff in its brief, or write the diff to `<out>/diff.txt` before the seat starts.";
		expect(
			readOnlyForms(seats).filter((form) => form.includes("gemini ")),
		).toEqual([expect.stringContaining(" --include-directories <out> ")]);
		expect(section(seats, "Write the brief")).toContain(
			`${noGit}\n${diffFile}`,
		);
	});

	test("[control:gemini-write] a gemini seat runs with write approval only in its own worktree, a reviewer or judge runs it read-only, and each form trusts its folder", () => {
		const isGemini = (form: string) => form.includes("gemini ");
		const geminiCommands = (line: string): string[] =>
			[...line.matchAll(/`(gemini [^`]*)`/g)].map((match) => match[1] ?? "");
		const unsafeReaders = (text: string) =>
			readOnlyForms(text)
				.filter(isGemini)
				.filter((form) => !form.includes("--approval-mode plan"));
		const writer = formsAfter(
			seats,
			"Give a runner or worker its own worktree before it writes:",
		).filter(isGemini);
		expect(writer).toEqual([
			expect.stringMatching(/^cd <dir> && gemini --approval-mode yolo /),
		]);
		expect(unsafeReaders(seats)).toEqual([]);
		expect(
			unsafeReaders(
				seats.replace(
					"gemini --approval-mode plan",
					"gemini --approval-mode yolo",
				),
			),
		).toHaveLength(1);
		expect(seats.match(/--approval-mode yolo/g)?.length).toBe(2);
		const forms = [
			...readOnlyForms(seats).filter(isGemini),
			...writer,
			...geminiCommands(lineWith(setupModels, "Check login with `gemini")),
			...geminiCommands(
				lineWith(
					read("mode/references/subagents.md"),
					"| Cross-family reviewer |",
				),
			),
		];
		expect(forms.map((form) => form.includes(" --skip-trust "))).toEqual([
			true,
			true,
			true,
			true,
		]);
	});

	test("[control:sl-block] sol-loop reports a blocker when no seat of another family can run, and never puts another model in its place", () => {
		const reviewer = section(solLoop, "The reviewer");
		expect(reviewer).toContain(blocker);
		expect(reviewer).toContain(noStandIn);
		expect(reviewer).not.toContain("sonnet");
		expect(lineWith(seats, "escalation")).toContain("A refusal is a blocker.");
	});
});
