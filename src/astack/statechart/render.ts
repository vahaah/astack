import { type Chart, stateKey, type ViewState } from "./graph.ts";
import type { Words } from "./view.ts";

function plain(text: string): string {
	return text.replace(/["#;:\n]/g, " ").trim();
}

function worded(words: Words, name: string): string {
	return Object.hasOwn(words, name) ? (words[name] ?? name) : name;
}

export function mermaid(chart: Chart): string {
	const { view, states, starts, steps } = chart;
	const ids = new Map(
		states.map((state, index) => [stateKey(state), `s${index}`]),
	);
	const id = (state: ViewState): string => ids.get(stateKey(state)) ?? "";
	const hidden = new Set(view.hide);
	const shown = steps.filter(([, action]) => !hidden.has(action));
	const moves = shown.filter(([from, , to]) => id(from) !== id(to));
	const still = shown.length - moves.length;
	return [
		"stateDiagram-v2",
		...(hidden.size === 0 ? [] : [`  %% hidden: ${view.hide.join(", ")}`]),
		...(still === 0 ? [] : [`  %% steps that keep their state: ${still}`]),
		...states.map((state) => {
			const key = stateKey(state);
			return `  state "${plain(worded(view.states, key))}" as ${id(state)}`;
		}),
		...starts.map((state) => `  [*] --> ${id(state)}`),
		...moves.map(
			([from, action, to]) =>
				`  ${id(from)} --> ${id(to)}: ${plain(worded(view.actions, action))}`,
		),
		"",
	].join("\n");
}

export function stepTable(model: string, chart: Chart): string {
	const { view, starts, steps } = chart;
	return [
		"{",
		`\t"model": ${JSON.stringify(model)},`,
		`\t"by": ${JSON.stringify(view.by)},`,
		`\t"starts": ${JSON.stringify(starts)},`,
		'\t"steps": [',
		steps.map((step) => `\t\t${JSON.stringify(step)}`).join(",\n"),
		"\t]",
		"}",
		"",
	].join("\n");
}
