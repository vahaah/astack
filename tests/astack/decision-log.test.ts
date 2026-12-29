import { describe, expect, test } from "bun:test";
import { adrFolder } from "../../src/astack/adr.ts";
import {
	type LogFacts,
	logChanges,
	logCount,
	logProblems,
	parseLog,
} from "../../src/astack/decision-log.ts";

const DIR = "docs/adr";
const LOG = `${DIR}/DECISIONS.md`;
const OLD = `${DIR}/0001-alpha-holds.md`;

const ENTRY = [
	"0001.D1 merge pr = ownerAsks pr && green pr",
	"  why host rules saw no owner ask",
	"  over bot merge | merge queue",
	"  by control:merge-ask, src/merge.ts#merge",
];

function log(entries: readonly string[], context = "Proof"): string {
	return [
		"# Decisions",
		"",
		`## ${context}`,
		"",
		"```adr",
		...entries,
		"```",
		"",
	].join("\n");
}

function old(...decisions: string[]): string {
	return [
		"# 0001. Alpha holds",
		"",
		"Status: Accepted",
		"",
		...decisions.flatMap((id) => [`### ${id}. Text`, "", "Body.", ""]),
	].join("\n");
}

const FACTS: LogFacts = {
	contexts: new Set(["Proof", "Guards"]),
	controls: new Set(["merge-ask"]),
	properties: new Set(["Merge.OwnerAsked"]),
	prose: (sentence) =>
		sentence.includes(";") ? ["Write two sentences, not a semicolon"] : [],
	source: (path) =>
		path === "src/merge.ts" ? "export function merge() {}\n" : undefined,
};

const folder = (...files: { path: string; text: string }[]) =>
	adrFolder(DIR, files);
const alpha = (...decisions: string[]) => ({
	path: OLD,
	text: old(...decisions),
});

const messages = (text: string, file = alpha("D1")) =>
	logProblems(folder(file, { path: LOG, text }), FACTS).map(
		(one) => one.message,
	);

describe("the decision log", () => {
	test("[control:dl-parse] an entry gives its id, context, claim, reason, alternatives and evidence, and a long part goes on", () => {
		const parsed = parseLog(
			log([
				"0001.D1 merge pr",
				"    = ownerAsks pr && green pr",
				...ENTRY.slice(1),
				"",
				"gone 0001.D2 -> 0001.D1",
				"gone 0001.D3 -> none",
			]),
		);
		expect(parsed.problems).toEqual([]);
		expect(parsed.live).toEqual([
			{
				id: "0001.D1",
				context: "Proof",
				line: 6,
				claim: "merge pr = ownerAsks pr && green pr",
				lines: ["merge pr", "= ownerAsks pr && green pr"],
				why: "host rules saw no owner ask",
				over: ["bot merge", "merge queue"],
				by: [
					{ kind: "control", id: "merge-ask" },
					{ kind: "source", path: "src/merge.ts", symbol: "merge" },
				],
			},
		]);
		expect(parsed.gone.map(({ id, to }) => [id, to])).toEqual([
			["0001.D2", ["0001.D1"]],
			["0001.D3", []],
		]);
	});

	test("[control:dl-shape] an entry with no reason, no evidence, a repeated part or a line of another form gives a problem at its line", () => {
		const at = (entries: readonly string[]) =>
			parseLog(log(entries)).problems.map(({ line, message }) => [
				line,
				message,
			]);
		expect(at(["0001.D1 a = b", "  by review"])).toEqual([
			[6, "0001.D1 has no why line"],
		]);
		expect(at(["0001.D1 a = b", "  why x"])).toEqual([
			[6, "0001.D1 has no by line"],
		]);
		expect(at([...ENTRY, "  why again"])).toEqual([
			[10, "0001.D1 has a second why line"],
		]);
		expect(at(["0001.D01 a = b"])[0]?.[0]).toBe(6);
		expect(at(["gone 0001.D1"])[0]?.[0]).toBe(6);
		expect(at(["  why x"])[0]?.[0]).toBe(6);
		expect(
			at(["0001.D1 a = b", "  why x", "  by somewhere nice"])[0]?.[0],
		).toBe(8);
		expect(parseLog("## Proof\n\n0001.D1 a = b\n").problems[0]?.line).toBe(3);
	});

	test("[control:dl-open-fence] a fence with no end keeps its last entry and gives a problem at its first line", () => {
		const parsed = parseLog(log(ENTRY).replace(/```\n$/, ""));
		expect(parsed.live.map(({ id }) => id)).toEqual(["0001.D1"]);
		expect(parsed.problems).toEqual([
			{ line: 5, message: "this fence has no end. Close it with ```" },
		]);
		const other = parseLog(`${log(ENTRY)}\n\`\`\`md\ntext\n`);
		expect(other.problems.map(({ line }) => line)).toEqual([12]);
	});

	test.each([",", ", ,"])(
		"[control:dl-empty-evidence] a by line that holds only %j is no evidence",
		(refs) => {
			const parsed = parseLog(log([...ENTRY.slice(0, 3), `  by ${refs}`]));
			expect(parsed.problems).toEqual([
				{ line: 6, message: "0001.D1 has no by line" },
			]);
		},
	);

	test("[control:dl-language] a claim in people language fails, and the same claim in astack language passes", () => {
		expect(messages(log(ENTRY))).toEqual([]);
		const claim = (text: string) =>
			messages(log([`0001.D1 ${text}`, ...ENTRY.slice(1)]));
		expect(claim("The owner must ask before a merge")).toEqual([
			"0001.D1 is in people language: The, must. Write notation, such as f x = y or p => q, or one STE sentence with a period",
			"0001.D1 has no line of notation. Use a signature, an equation or an implication",
		]);
		expect(
			claim("merge = owner asks for it and the checks are green")[0],
		).toStartWith("0001.D1 is in people language: for, it, and, the, are.");
		expect(claim("merge pr => ownerAsks pr")).toEqual([]);
		expect(claim("combine a (combine b c) == d")).toEqual([]);
		expect(claim('ask == "merge the PR"')).toEqual([]);
		expect(claim("ask == `the`")).toEqual([]);
		expect(
			claim('merge = "the owner must ask before any merge can go in"')[0],
		).toContain("quotes 10 words");
		expect(claim(`f x = ${"y ".repeat(160)}`)[0]).toContain("has 163 words");
		const why = (text: string) =>
			messages(log([ENTRY[0] ?? "", `  why ${text}`, "  by review"]));
		expect(why("the host saw no ask")[0]).toContain("why line of 0001.D1");
		expect(why("word ".repeat(21).trim())[0]).toContain("has 21 words");
	});

	test("[control:dl-mixed] a claim line is notation or one STE sentence with a period, and an entry needs a line of notation", () => {
		const claim = (...lines: string[]) =>
			messages(
				log([
					`0001.D1 ${lines[0]}`,
					...lines.slice(1).map((line) => `    ${line}`),
					...ENTRY.slice(1),
				]),
			);
		expect(
			claim(
				"merge pr => ownerAsks pr && green pr",
				"The owner can ask in any session.",
				"`astack check pr` reads the body of the PR.",
				"rung diff",
				"  | touchesModel diff = R4",
				"  | otherwise = R1",
			),
		).toEqual([]);
		expect(claim("The owner merges each PR.")).toEqual([
			"0001.D1 has no line of notation. Use a signature, an equation or an implication",
		]);
		expect(claim("a => b", "The owner merges each PR")[0]).toStartWith(
			"0001.D1 is in people language: The, each.",
		);
		expect(claim("a => b", `The owner ${"very ".repeat(18)}merges.`)).toEqual([
			"0001.D1 has a sentence of 21 words, and the cap is 20",
		]);
		expect(claim("a => b", "The owner merges; the host agrees.")).toEqual([
			"0001.D1: Write two sentences, not a semicolon",
		]);
	});

	test("[control:dl-evidence] each control, model property, path and symbol of a by line exists", () => {
		const by = (refs: string) =>
			messages(log([...ENTRY.slice(0, 3), `  by ${refs}`]));
		expect(
			by("control:merge-ask, model:Merge.OwnerAsked, src/merge.ts"),
		).toEqual([]);
		expect(by("review")).toEqual([]);
		expect(by("control:none")).toEqual([
			"0001.D1 cites control:none, and no test file declares it",
		]);
		expect(by("model:Merge.Other")).toEqual([
			"0001.D1 cites model:Merge.Other, and formal/models.json has no such property",
		]);
		expect(by("src/gone.ts")).toEqual([
			"0001.D1 cites src/gone.ts, and the repo has no such file",
		]);
		expect(by("src/merge.ts#merg")).toEqual([
			"0001.D1 cites src/merge.ts#merg, and the file does not name merg",
		]);
		expect(by("review, src/merge.ts")).toEqual([
			"0001.D1 cites review with other evidence. review means that nothing else holds the decision",
		]);
	});

	test("[control:dl-total] each decision of an old ADR file is live or gone in the log, once", () => {
		expect(messages(log(ENTRY), alpha("D1", "D2"))).toEqual([
			"0001.D2 of docs/adr/0001-alpha-holds.md is not in docs/adr/DECISIONS.md. Add it, or a gone line",
		]);
		expect(messages(log([...ENTRY, ...ENTRY]))).toEqual([
			"0001.D1 is in the log twice, first at line 6",
		]);
		expect(messages(log([...ENTRY, "gone 0001.D1 -> none"]))).toEqual([
			"0001.D1 is in the log twice, first at line 6",
		]);
		expect(messages(log(ENTRY), alpha("D2"))[1]).toBe(
			"0001.D1 is in the log, and docs/adr/0001-alpha-holds.md has no ### D1. heading",
		);
		expect(
			messages(log([...ENTRY, "gone 0001.D2 -> 0009.D1"]), alpha("D1", "D2")),
		).toEqual(["0001.D2 is gone to 0009.D1, and the log has no live 0009.D1"]);
		const superseded = old("D1").replace("Accepted", "Superseded by 0002");
		expect(messages(log(ENTRY), { path: OLD, text: superseded })).toEqual([
			"0001.D1 is live, and docs/adr/0001-alpha-holds.md has the status Superseded by 0002",
		]);
		expect(messages(log(ENTRY, "Billing"))).toEqual([
			"0001.D1 is under ## Billing, and the contexts are Guards, Proof, Repo",
		]);
	});

	test("[control:dl-no-heading] an old ADR with no decision heading needs one entry or gone line, and takes each number of its file", () => {
		const plain = {
			path: OLD,
			text: "# 0001. Alpha holds\n\nStatus: Accepted\n\n## Decision\n\nBody.\n",
		};
		const second = ENTRY.map((line) => line.replace("0001.D1", "0001.D2"));
		expect(messages(log(ENTRY), plain)).toEqual([]);
		expect(messages(log([...ENTRY, ...second]), plain)).toEqual([]);
		expect(messages(log(["gone 0001.D1 -> none"]), plain)).toEqual([]);
		expect(
			messages(log(ENTRY.map((line) => line.replace("0001", "0009"))), plain),
		).toEqual([
			"docs/adr/0001-alpha-holds.md has no decision in docs/adr/DECISIONS.md. Add 0001.D1, or a gone line",
		]);
		const superseded = {
			path: OLD,
			text: plain.text.replace("Accepted", "Superseded by 0002"),
		};
		expect(messages(log(ENTRY), superseded)).toEqual([
			"0001.D1 is live, and docs/adr/0001-alpha-holds.md has the status Superseded by 0002",
		]);
	});

	test("[control:dl-split] a later number of an old ADR splits its last heading, and a number inside its headings needs that heading", () => {
		const entry = (id: string) =>
			ENTRY.map((line) => line.replace("0001.D1", id));
		expect(messages(log([...ENTRY, ...entry("0001.D2")]))).toEqual([]);
		expect(
			messages(
				log([...ENTRY, ...entry("0001.D2"), ...entry("0001.D3")]),
				alpha("D1", "D3"),
			),
		).toEqual([
			"0001.D2 is in the log, and docs/adr/0001-alpha-holds.md has no ### D2. heading",
		]);
	});

	test("[control:dl-change] a number stays, a gone number never returns, and a new prose ADR is refused", () => {
		const base = log([...ENTRY, "gone 0001.D2 -> none"]);
		const files = [alpha("D1", "D2")];
		const change = (text: string, after = files) =>
			logChanges(
				folder(...files, { path: LOG, text: base }),
				folder(...after, { path: LOG, text }),
			);
		expect(change(base)).toEqual({ problems: [], notes: [] });
		expect(change(log(["gone 0001.D2 -> none"])).problems[0]?.message).toBe(
			"0001.D1 left the log. Keep it, or write gone 0001.D1 -> <its successor>",
		);
		const back = log([
			...ENTRY,
			...ENTRY.map((line) => line.replace("D1", "D2")),
		]);
		expect(change(back).problems.map((one) => one.message)).toEqual([
			"0001.D2 was gone at the base, and a gone number never returns",
		]);
		const moved = change(base.replace("green pr", "approved pr"));
		expect(moved.problems).toEqual([]);
		expect(moved.notes.map((one) => one.message)).toEqual([
			"0001.D1 has another claim than at the base. A new meaning takes a new number",
		]);
		const prose = [...files, { path: `${DIR}/0002-beta.md`, text: old("D1") }];
		expect(change(base, prose).problems.map((one) => one.message)).toEqual([
			"docs/adr/0002-beta.md is a new prose ADR. This repo keeps each decision in docs/adr/DECISIONS.md, in astack language",
		]);
	});

	test("[control:dl-count] the count tells the decisions that a check runs from those that only a review holds", () => {
		const parsed = parseLog(
			log([
				...ENTRY,
				"0001.D2 a = b",
				"  why x",
				"  by src/merge.ts",
				"0001.D3 a = c",
				"  why x",
				"  by review",
				"gone 0001.D4 -> none",
			]),
		);
		expect(logCount(parsed)).toBe(
			"decisions: 3 live, 1 gone; 1 with a control or a model, 1 with a source only, 1 by review",
		);
	});
});
