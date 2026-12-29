import { all, err, ok, type Result } from "../result.ts";
import type { View } from "./view.ts";

type Variables = ReadonlyMap<string, string>;

export type Step = {
	readonly from: string;
	readonly action: string;
	readonly to: string;
};

export type Graph = {
	readonly states: ReadonlyMap<string, Variables>;
	readonly starts: ReadonlySet<string>;
	readonly steps: readonly Step[];
};

export type ViewState = readonly string[];

export type ViewStep = readonly [
	from: ViewState,
	action: string,
	to: ViewState,
];

export type Chart = {
	readonly view: View;
	readonly states: readonly ViewState[];
	readonly starts: readonly ViewState[];
	readonly steps: readonly ViewStep[];
};

const EDGE = /^(-?\d+) -> (-?\d+) \[label="([^"]*)"/;
const NODE = /^(-?\d+) \[label="((?:[^"\\]|\\.)*)"(,style = filled)?/;

function variables(label: string): Result<Variables, string> {
	const body = label.replace(/\\(.)/g, (_match, char: string) =>
		char === "n" ? "\n" : char,
	);
	const found = new Map<string, string>();
	for (const part of body.replace(/^\/\\ /, "").split("\n/\\ ")) {
		const at = part.indexOf(" = ");
		if (at < 0) return err(`cannot read the state line ${part}`);
		found.set(part.slice(0, at), part.slice(at + 3));
	}
	return ok(found);
}

export function parseGraph(dot: string): Result<Graph, string> {
	const states = new Map<string, Variables>();
	const starts = new Set<string>();
	const steps: Step[] = [];
	for (const line of dot.split("\n")) {
		const edge = EDGE.exec(line);
		if (edge !== null) {
			const [, from = "", to = "", action = ""] = edge;
			steps.push({ from, action, to });
			continue;
		}
		const node = NODE.exec(line);
		if (node === null) continue;
		const [, id = "", label = "", start] = node;
		const read = variables(label);
		if (!read.ok) return read;
		states.set(id, read.value);
		if (start !== undefined) starts.add(id);
	}
	if (states.size === 0 || starts.size === 0)
		return err("the model run wrote no state");
	const lost = steps.find(
		({ from, to }) => !states.has(from) || !states.has(to),
	);
	return lost === undefined
		? ok({ states, starts, steps })
		: err(`the step ${lost.action} names a state that the run did not write`);
}

export function stateKey(state: ViewState): string {
	return state.join(", ");
}

function shown(value: string): string {
	return value.replace(/^"([^"]*)"$/, "$1");
}

function distinct<T>(items: readonly T[]): readonly T[] {
	return [...new Set(items.map((item) => JSON.stringify(item)))]
		.sort()
		.map((text): T => JSON.parse(text));
}

function collision(raw: readonly ViewState[]): string | undefined {
	const names = new Map<string, string>();
	for (const state of raw) {
		const key = stateKey(state.map(shown));
		const exact = JSON.stringify(state);
		const other = names.get(key);
		if (other !== undefined && other !== exact)
			return `two states of the model have the one name ${key}: ${other} and ${exact}`;
		names.set(key, exact);
	}
	return undefined;
}

function wordProblem(chart: Chart): string | undefined {
	const { view, states, steps } = chart;
	const known = new Set(states.map(stateKey));
	const actions = new Set(steps.map(([, action]) => action));
	const state = Object.keys(view.states).find((key) => !known.has(key));
	if (state !== undefined) return `the view names the unknown state ${state}`;
	const action = [...Object.keys(view.actions), ...view.hide].find(
		(name) => !actions.has(name),
	);
	return action === undefined
		? undefined
		: `the view names the unknown action ${action}`;
}

export function project(graph: Graph, view: View): Result<Chart, string> {
	const seen = new Map<string, ViewState>();
	for (const [id, vars] of graph.states) {
		const values = all(
			view.by.map((name) => {
				const value = vars.get(name);
				return value === undefined
					? err(`the view names the unknown variable ${name}`)
					: ok(value);
			}),
		);
		if (!values.ok) return values;
		seen.set(id, values.value);
	}
	const twice = collision([...seen.values()]);
	if (twice !== undefined) return err(twice);
	const at = (id: string): ViewState => (seen.get(id) ?? []).map(shown);
	const chart: Chart = {
		view,
		states: distinct([...seen.keys()].map(at)),
		starts: distinct([...graph.starts].map(at)),
		steps: distinct(
			graph.steps.map(
				({ from, action, to }): ViewStep => [at(from), action, at(to)],
			),
		),
	};
	const problem = wordProblem(chart);
	return problem === undefined ? ok(chart) : err(problem);
}
