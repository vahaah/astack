import { afterAll, describe, expect, test } from "bun:test";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { leanOutcome } from "../../src/astack/laws/lean.ts";
import { parseGraph, project } from "../../src/astack/statechart/graph.ts";
import { mermaid, stepTable } from "../../src/astack/statechart/render.ts";
import { parseView } from "../../src/astack/statechart/view.ts";
import { writeRepoFile } from "../../src/astack/statechart/write.ts";

const DOT = [
	"strict digraph DiskGraph {",
	"nodesep=0.35;",
	'-12 [label="/\\\\ job = \\"queued\\"\\n/\\\\ tries = 0",style = filled]',
	'34 [label="/\\\\ job = \\"sent\\"\\n/\\\\ tries = 0"];',
	'-12 -> 34 [label="Send",color="black",fontcolor="black"];',
	'56 [label="/\\\\ job = \\"failed\\"\\n/\\\\ tries = 1"];',
	'-12 -> 56 [label="Fail",color="black",fontcolor="black"];',
	'56 -> -12 [label="Retry",color="black",fontcolor="black"];',
	'34 -> 34 [label="Done",color="black",fontcolor="black"];',
	"{rank = same; -12;}",
	"}",
	"",
].join("\n");

function graph() {
	const parsed = parseGraph(DOT);
	if (!parsed.ok) throw new Error(parsed.error);
	return parsed.value;
}

function view(change: Readonly<Record<string, unknown>> = {}) {
	return parseView(
		JSON.stringify({
			by: ["job"],
			states: { queued: "Waiting to go out" },
			actions: { Send: "The provider accepts it" },
			hide: ["Done"],
			...change,
		}),
		"Job.view.json",
	);
}

function viewed(change: Readonly<Record<string, unknown>> = {}) {
	const parsed = view(change);
	if (!parsed.ok) throw new Error(parsed.error);
	return project(graph(), parsed.value);
}

describe("the graph of a model run", () => {
	test("[control:sc-graph] each state, start and labelled step of the dump is read", () => {
		const { states, starts, steps } = graph();
		expect([...states.values()].map((vars) => vars.get("job"))).toEqual([
			'"queued"',
			'"sent"',
			'"failed"',
		]);
		expect([...starts]).toEqual(["-12"]);
		expect(steps).toHaveLength(4);
	});

	test("[control:sc-graph-stops] a dump with no state or with a step to an unknown state stops", () => {
		expect(parseGraph("strict digraph DiskGraph {\n}\n").ok).toBe(false);
		expect(parseGraph(DOT.replace("34 [label", "99 [label")).ok).toBe(false);
	});
});

describe("the chart and the step table", () => {
	test("[control:sc-chart] the chart uses the words of the view, and a comment names each hidden action", () => {
		const chart = viewed();
		if (!chart.ok) throw new Error(chart.error);
		expect(mermaid(chart.value)).toBe(
			[
				"stateDiagram-v2",
				"  %% hidden: Done",
				'  state "failed" as s0',
				'  state "Waiting to go out" as s1',
				'  state "sent" as s2',
				"  [*] --> s1",
				"  s0 --> s1: Retry",
				"  s1 --> s0: Fail",
				"  s1 --> s2: The provider accepts it",
				"",
			].join("\n"),
		);
	});

	test("[control:sc-steps] the step table holds each step of the view with the names of the model, also a hidden one", () => {
		const chart = viewed();
		if (!chart.ok) throw new Error(chart.error);
		expect(JSON.parse(stepTable("Job", chart.value))).toEqual({
			model: "Job",
			by: ["job"],
			starts: [["queued"]],
			steps: [
				[["failed"], "Retry", ["queued"]],
				[["queued"], "Fail", ["failed"]],
				[["queued"], "Send", ["sent"]],
				[["sent"], "Done", ["sent"]],
			],
		});
	});

	test("[control:sc-stable] the order and the numbers of the dump change nothing", () => {
		const turned = DOT.replaceAll("-12", "7")
			.split("\n")
			.reverse()
			.join("\n")
			.replaceAll("34", "1");
		const other = parseGraph(turned);
		const parsed = view();
		if (!other.ok || !parsed.ok) throw new Error("no graph");
		const again = project(other.value, parsed.value);
		const first = viewed();
		if (!again.ok || !first.ok) throw new Error("no chart");
		expect(mermaid(again.value)).toBe(mermaid(first.value));
		expect(stepTable("Job", again.value)).toBe(stepTable("Job", first.value));
	});

	test("[control:sc-own-words] a state or an action named like an object method keeps its own name", () => {
		const parsed = parseGraph(
			DOT.replaceAll('"sent\\"', '"constructor\\"').replaceAll(
				'"Retry"',
				'"toString"',
			),
		);
		const words = parseView('{ "by": ["job"] }', "Job.view.json");
		if (!parsed.ok || !words.ok) throw new Error("no graph");
		const chart = project(parsed.value, words.value);
		if (!chart.ok) throw new Error(chart.error);
		expect(mermaid(chart.value)).toContain('state "constructor" as');
		expect(mermaid(chart.value)).toContain(": toString");
	});

	test("[control:sc-no-collision] two states that the chart would name alike stop the view, so no step disappears", () => {
		const dot = (first: string, second: string) =>
			[
				`1 [label="/\\\\ a = ${first}\\n/\\\\ b = ${second}",style = filled]`,
				'2 [label="/\\\\ a = \\"x\\"\\n/\\\\ b = \\"y, z\\""];',
				'1 -> 2 [label="Appear",color="black"];',
			].join("\n");
		const read = (text: string) => {
			const parsed = parseGraph(text);
			const by = parseView('{ "by": ["a", "b"] }', "a.view.json");
			if (!parsed.ok || !by.ok) throw new Error("no graph");
			return project(parsed.value, by.value);
		};
		const quoted = (text: string) => `\\"${text}\\"`;
		expect(read(dot(quoted("x, y"), quoted("z"))).ok).toBe(false);
		expect(read(dot(quoted("0"), quoted("z"))).ok).toBe(true);
		const mixed = dot("0", quoted("z"))
			.replace(quoted("x"), quoted("0"))
			.replace(quoted("y, z"), quoted("z"));
		expect(read(mixed).ok).toBe(false);
	});

	test("[control:sc-view-stops] a view that names an unknown variable, state or action stops, so a renamed state cannot lose its words", () => {
		expect(viewed({ by: ["work"] }).ok).toBe(false);
		expect(viewed({ states: { gone: "Gone" } }).ok).toBe(false);
		expect(viewed({ actions: { Drop: "Drop" } }).ok).toBe(false);
		expect(viewed({ hide: ["Drop"] }).ok).toBe(false);
		expect(view({ by: [] }).ok).toBe(false);
	});
});

describe("a Lean proof counts by its axioms, not by its exit code", () => {
	test.each([
		["a closed proof", "'join_assoc' depends on axioms: [propext]", "proved"],
		[
			"a proof with no axiom",
			"'join_assoc' does not depend on any axioms",
			"proved",
		],
		["sorry", "'join_assoc' depends on axioms: [sorryAx]", "open"],
		["an invented axiom", "'join_assoc' depends on axioms: [magic]", "open"],
		[
			"native code",
			"'join_assoc' depends on axioms: [join_assoc._native.native_decide.ax_1_1]",
			"open",
		],
		["another theorem", "'join_comm' does not depend on any axioms", "unknown"],
		[
			"a printed line that a later line corrects",
			"'join_assoc' depends on axioms: [propext]\n'join_assoc' depends on axioms: [propext,\n sorryAx]",
			"open",
		],
	])("[control:lean-axioms] %s", (_name, text, outcome) => {
		expect<string>(leanOutcome("join_assoc", 0, text).kind).toBe(outcome);
		expect(leanOutcome("join_assoc", 1, text).kind).not.toBe("proved");
	});
});

describe("the write of a chart", () => {
	const folder = mkdtempSync(join(tmpdir(), "astack-chart-"));
	afterAll(() => rmSync(folder, { recursive: true, force: true }));

	test("[control:sc-write-links] replaces a link and never writes through it, and a linked folder stops", () => {
		const root = realpathSync(folder);
		const outside = join(root, "outside.txt");
		writeFileSync(outside, "keep");
		const repo = join(root, "repo");
		mkdirSync(join(repo, "formal"), { recursive: true });
		symlinkSync(outside, join(repo, "formal/Job.mmd"));
		expect(
			writeRepoFile(repo, { path: "formal/Job.mmd", text: "chart" }).ok,
		).toBe(true);
		expect(readFileSync(join(repo, "formal/Job.mmd"), "utf8")).toBe("chart");
		expect(readFileSync(outside, "utf8")).toBe("keep");

		mkdirSync(join(root, "elsewhere"));
		symlinkSync(join(root, "elsewhere"), join(repo, "linked"));
		expect(
			writeRepoFile(repo, { path: "linked/Job.mmd", text: "chart" }).ok,
		).toBe(false);
		expect(existsSync(join(root, "elsewhere/Job.mmd"))).toBe(false);
	});
});
