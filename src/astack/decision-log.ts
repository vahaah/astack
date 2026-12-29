import {
	type AdrFile,
	type AdrFolder,
	type AdrProblem,
	adrNumber,
	adrStatus,
	decisionIds,
} from "./adr.ts";
import { err, ok, type Result } from "./result.ts";

export const REPO_CONTEXT = "Repo";

export type Evidence =
	| { readonly kind: "control"; readonly id: string }
	| { readonly kind: "model"; readonly property: string }
	| {
			readonly kind: "source";
			readonly path: string;
			readonly symbol: string | undefined;
	  }
	| { readonly kind: "review" };

export type LiveDecision = {
	readonly id: string;
	readonly context: string;
	readonly line: number;
	readonly claim: string;
	readonly lines: readonly string[];
	readonly why: string;
	readonly over: readonly string[];
	readonly by: readonly Evidence[];
};

export type GoneDecision = {
	readonly id: string;
	readonly line: number;
	readonly to: readonly string[];
};

type LineProblem = { readonly line: number; readonly message: string };

export type DecisionLog = {
	readonly live: readonly LiveDecision[];
	readonly gone: readonly GoneDecision[];
	readonly problems: readonly LineProblem[];
};

export type LogFacts = {
	readonly contexts: ReadonlySet<string> | undefined;
	readonly controls: ReadonlySet<string>;
	readonly properties: ReadonlySet<string>;
	readonly prose: (sentence: string) => readonly string[];
	readonly source: (path: string) => string | undefined;
};

type Key = "why" | "over" | "by";
type Part = { readonly lines: string[]; readonly line: number };
type Draft = {
	readonly id: string;
	readonly context: string;
	readonly claim: Part;
	readonly parts: Map<Key, Part>;
};

const ID = String.raw`\d{4}\.D[1-9]\d*`;
const ENTRY = new RegExp(`^(${ID}) (\\S.*)$`);
const GONE = new RegExp(`^gone (${ID}) -> (none|${ID}(?:, ${ID})*)$`);
const FIELD = /^ {2}(why|over|by) +(\S.*)$/;
const MORE = /^ {3,}(\S.*)$/;

function evidence(text: string): Evidence | undefined {
	const [, scheme, name = ""] = /^(control|model):(\S+)$/.exec(text) ?? [];
	if (scheme === "control") return { kind: "control", id: name };
	if (scheme === "model")
		return /^\w+\.\w+$/.test(name)
			? { kind: "model", property: name }
			: undefined;
	if (text === "review") return { kind: "review" };
	const [, path, symbol] =
		/^([\w.@-]+(?:\/[\w.@-]+)*)(?:#([\w$]+))?$/.exec(text) ?? [];
	return path === undefined || !/[./]/.test(path)
		? undefined
		: { kind: "source", path, symbol };
}

function textOf(part: Part | undefined): string {
	return part?.lines.join(" ") ?? "";
}

function split(text: string, mark: string): string[] {
	return text
		.split(mark)
		.map((one) => one.trim())
		.filter((one) => one !== "");
}

export function parseLog(text: string): DecisionLog {
	const live: LiveDecision[] = [];
	const gone: GoneDecision[] = [];
	const problems: LineProblem[] = [];
	const problem = (line: number, message: string) =>
		problems.push({ line, message });
	let context = "";
	let fence: { readonly info: string; readonly line: number } | undefined;
	let draft: Draft | undefined;
	let last: Part | undefined;
	const close = () => {
		const done = draft;
		draft = undefined;
		last = undefined;
		if (done === undefined) return;
		const { id, claim, parts } = done;
		const why = parts.get("why");
		const by = parts.get("by");
		if (why === undefined) problem(claim.line, `${id} has no why line`);
		const cited = split(textOf(by), ",");
		if (cited.length === 0) problem(claim.line, `${id} has no by line`);
		const refs = cited.flatMap((ref) => {
			const found = evidence(ref);
			if (found === undefined)
				problem(
					by?.line ?? claim.line,
					`${id} cites "${ref}". Evidence is control:<id>, model:<Name>.<Property>, <path>, <path>#<symbol> or review`,
				);
			return found === undefined ? [] : [found];
		});
		live.push({
			id,
			context: done.context,
			line: claim.line,
			claim: textOf(claim),
			lines: claim.lines,
			why: textOf(why),
			over: split(textOf(parts.get("over")), " | "),
			by: refs,
		});
	};
	text.split(/\r?\n/).forEach((raw, index) => {
		const line = index + 1;
		const row = raw.trimEnd();
		if (fence === undefined) {
			const heading = /^## +(\S.*)$/.exec(row)?.[1];
			if (heading !== undefined) context = heading;
			const open = /^```(\S*)$/.exec(row)?.[1];
			if (open !== undefined) fence = { info: open, line };
			else if (ENTRY.test(row) || GONE.test(row))
				problem(line, "a decision goes in an adr fence");
			return;
		}
		if (row === "```") {
			close();
			fence = undefined;
			return;
		}
		if (fence.info !== "adr" || row === "") return;
		const [, dead, to] = GONE.exec(row) ?? [];
		if (dead !== undefined && to !== undefined) {
			close();
			gone.push({ id: dead, line, to: to === "none" ? [] : split(to, ",") });
			return;
		}
		const [, id, claim] = ENTRY.exec(row) ?? [];
		if (id !== undefined && claim !== undefined) {
			close();
			last = { lines: [claim], line };
			draft = { id, context, claim: last, parts: new Map() };
			return;
		}
		const [, name, value] = FIELD.exec(row) ?? [];
		const more = MORE.exec(row)?.[1];
		if (draft !== undefined && value !== undefined) {
			const key: Key = name === "why" ? "why" : name === "over" ? "over" : "by";
			if (draft.parts.has(key))
				problem(line, `${draft.id} has a second ${key} line`);
			else {
				last = { lines: [value], line };
				draft.parts.set(key, last);
			}
		} else if (last !== undefined && more !== undefined) last.lines.push(more);
		else
			problem(
				line,
				"this line is no entry. Write NNNN.Dn <claim>, then indented why, over and by lines, or gone NNNN.Dn -> <ids or none>",
			);
	});
	close();
	if (fence !== undefined)
		problem(fence.line, "this fence has no end. Close it with ```");
	return { live, gone, problems };
}

const PEOPLE = new Set(
	(
		"an the is are was were be been being am has have had having do does did done " +
		"must should shall will would can could may might and or but nor so " +
		"this that these those which who whom whose what it its they them their there here " +
		"when while because although unless until whenever every each any " +
		"to for from with without into onto upon about between of"
	).split(" "),
);
const ARTICLES = new Set(["a", "an", "the"]);
const RELATION =
	/::|->|=>|<=>|==|\/=|<=|>=|<>|&&|\|\||[=<>|∈∀∃⇒⇔≡≤≥∧∨]|\b(?:elem|notElem|forall|exists)\b/;
const CAPS = { claim: 160, sentence: 20, why: 20, over: 14, quote: 6 } as const;

function wordsOf(text: string): string[] {
	return text.split(/\s+/).filter((word) => word !== "");
}

function without(text: string): string {
	return text.replace(/"[^"]*"|`[^`]*`/g, " ");
}

function peopleWords(text: string, words: ReadonlySet<string>): string[] {
	const found =
		without(text).match(/(?<![\w.'-])[A-Za-z]+(?![\w.'-]\w)/g) ?? [];
	return [...new Set(found.filter((word) => words.has(word.toLowerCase())))];
}

function sentenceProblems(
	id: string,
	line: string,
	prose: LogFacts["prose"],
): string[] {
	return [
		...line.split(/(?<=\.) (?=[A-Z`])/).flatMap((sentence) => {
			const size = wordsOf(sentence).length;
			return size > CAPS.sentence
				? [
						`${id} has a sentence of ${size} words, and the cap is ${CAPS.sentence}`,
					]
				: [];
		}),
		...prose(line).map((message) => `${id}: ${message}`),
	];
}

function languageProblems(
	one: LiveDecision,
	prose: LogFacts["prose"],
): string[] {
	const { id, claim, lines, why, over } = one;
	const problems: string[] = [];
	const long = (part: string, text: string, cap: number) => {
		const size = wordsOf(text).length;
		if (size > cap)
			problems.push(`${part} has ${size} words, and the cap is ${cap}`);
	};
	const isSentence = (line: string) => line.endsWith(".");
	const notation = lines.filter((line) => !isSentence(line)).join(" ");
	const people = peopleWords(notation, PEOPLE);
	if (people.length > 0)
		problems.push(
			`${id} is in people language: ${people.join(", ")}. Write notation, such as f x = y or p => q, or one STE sentence with a period`,
		);
	if (!RELATION.test(without(notation)))
		problems.push(
			`${id} has no line of notation. Use a signature, an equation or an implication`,
		);
	for (const line of lines.filter(isSentence))
		problems.push(...sentenceProblems(id, line, prose));
	for (const [quote] of claim.matchAll(/"[^"]*"|`[^`]*`/g)) {
		const size = wordsOf(quote).length;
		if (size > CAPS.quote)
			problems.push(`${id} quotes ${size} words, and the cap is ${CAPS.quote}`);
	}
	long(id, claim, CAPS.claim);
	const parts = [
		{ name: "why line", text: why, cap: CAPS.why },
		...over.map((text) => ({ name: "over line", text, cap: CAPS.over })),
	];
	for (const { name, text, cap } of parts) {
		const articles = peopleWords(text, ARTICLES);
		if (articles.length > 0)
			problems.push(
				`the ${name} of ${id} has an article: ${articles.join(", ")}. Leave it out`,
			);
		long(`the ${name} of ${id}`, text, cap);
	}
	return problems;
}

function evidenceProblems(one: LiveDecision, facts: LogFacts): string[] {
	return one.by.flatMap((ref) => {
		switch (ref.kind) {
			case "control":
				return facts.controls.has(ref.id)
					? []
					: [`${one.id} cites control:${ref.id}, and no test file declares it`];
			case "model":
				return facts.properties.has(ref.property)
					? []
					: [
							`${one.id} cites model:${ref.property}, and formal/models.json has no such property`,
						];
			case "source": {
				const text = facts.source(ref.path);
				if (text === undefined)
					return [`${one.id} cites ${ref.path}, and the repo has no such file`];
				const { symbol } = ref;
				return symbol === undefined ||
					new RegExp(
						`(?<![\\w$])${symbol.replaceAll("$", "\\$")}(?![\\w$])`,
					).test(text)
					? []
					: [
							`${one.id} cites ${ref.path}#${symbol}, and the file does not name ${symbol}`,
						];
			}
			case "review":
				return one.by.length === 1
					? []
					: [
							`${one.id} cites review with other evidence. review means that nothing else holds the decision`,
						];
			default: {
				const unreachable: never = ref;
				return unreachable;
			}
		}
	});
}

function contextProblem(
	one: LiveDecision,
	contexts: ReadonlySet<string> | undefined,
): string[] {
	if (contexts === undefined) return [];
	const known = new Set([...contexts, REPO_CONTEXT]);
	return known.has(one.context)
		? []
		: [
				`${one.id} is under ## ${one.context}, and the contexts are ${[...known].sort().join(", ")}`,
			];
}

function orderOf(id: string): number {
	return Number(id.slice(id.indexOf("D") + 1));
}

function totalProblems(
	file: AdrFile,
	log: DecisionLog,
	folder: AdrFolder,
): AdrProblem[] {
	const problems: AdrProblem[] = [];
	const problem = (path: string, line: number, message: string) =>
		problems.push({ file: path, line, message });
	const first = new Map<string, number>();
	for (const { id, line } of [...log.live, ...log.gone].sort(
		(a, b) => a.line - b.line,
	)) {
		const seen = first.get(id);
		if (seen === undefined) first.set(id, line);
		else
			problem(
				file.path,
				line,
				`${id} is in the log twice, first at line ${seen}`,
			);
	}
	const live = new Set(log.live.map((one) => one.id));
	for (const { id, line, to } of log.gone)
		for (const next of to)
			if (!live.has(next))
				problem(
					file.path,
					line,
					`${id} is gone to ${next}, and the log has no live ${next}`,
				);
	for (const old of folder.files) {
		const number = adrNumber(old.path);
		if (number === undefined) continue;
		const ids = decisionIds(old.text).map(({ id, line }) => ({
			id: `${number}.${id}`,
			line,
		}));
		for (const { id, line } of ids)
			if (!first.has(id))
				problem(
					old.path,
					line,
					`${id} of ${old.path} is not in ${file.path}. Add it, or a gone line`,
				);
		const own = log.live.filter(({ id }) => id.startsWith(`${number}.`));
		if (
			ids.length === 0 &&
			own.length === 0 &&
			!log.gone.some(({ id }) => id.startsWith(`${number}.`))
		)
			problem(
				old.path,
				1,
				`${old.path} has no decision in ${file.path}. Add ${number}.D1, or a gone line`,
			);
		const status = adrStatus(old.text);
		const over =
			status.ok && status.value.lifecycle.kind === "Superseded"
				? status.value.text
				: undefined;
		const known = new Set(ids.map(({ id }) => id));
		const highest = Math.max(0, ...ids.map(({ id }) => orderOf(id)));
		for (const one of own)
			if (!known.has(one.id) && orderOf(one.id) < highest)
				problem(
					file.path,
					one.line,
					`${one.id} is in the log, and ${old.path} has no ### ${one.id.slice(5)}. heading`,
				);
			else if (over !== undefined)
				problem(
					file.path,
					one.line,
					`${one.id} is live, and ${old.path} has the status ${over}`,
				);
	}
	return problems;
}

export function logProblems(
	folder: AdrFolder,
	facts: LogFacts,
): readonly AdrProblem[] {
	const file = folder.log;
	if (file === undefined) return [];
	const log = parseLog(file.text);
	const at = (line: number, messages: readonly string[]) =>
		messages.map((message) => ({ file: file.path, line, message }));
	return [
		...log.problems.flatMap(({ line, message }) => at(line, [message])),
		...log.live.flatMap((one) =>
			at(one.line, [
				...contextProblem(one, facts.contexts),
				...languageProblems(one, facts.prose),
				...evidenceProblems(one, facts),
			]),
		),
		...totalProblems(file, log, folder),
	];
}

export function logChanges(
	base: AdrFolder,
	head: AdrFolder,
): {
	readonly problems: readonly AdrProblem[];
	readonly notes: readonly AdrProblem[];
} {
	if (base.log === undefined) return { problems: [], notes: [] };
	const { path } = base.log;
	if (head.log === undefined)
		return {
			problems: [
				{
					file: path,
					line: 1,
					message: "the base has this decision log, and the tree does not",
				},
			],
			notes: [],
		};
	const before = parseLog(base.log.text);
	const after = parseLog(head.log.text);
	const live = new Map(after.live.map((one) => [one.id, one]));
	const kept = new Set([...live.keys(), ...after.gone.map(({ id }) => id)]);
	const problems: AdrProblem[] = [];
	const notes: AdrProblem[] = [];
	for (const { id, claim } of before.live) {
		const now = live.get(id);
		if (!kept.has(id))
			problems.push({
				file: path,
				line: 1,
				message: `${id} left the log. Keep it, or write gone ${id} -> <its successor>`,
			});
		else if (now !== undefined && now.claim !== claim)
			notes.push({
				file: path,
				line: now.line,
				message: `${id} has another claim than at the base. A new meaning takes a new number`,
			});
	}
	for (const { id } of before.gone) {
		const now = live.get(id);
		if (now !== undefined)
			problems.push({
				file: path,
				line: now.line,
				message: `${id} was gone at the base, and a gone number never returns`,
			});
		else if (!kept.has(id))
			problems.push({
				file: path,
				line: 1,
				message: `${id} left the log. Keep its gone line`,
			});
	}
	const files = new Set(base.files.map((file) => file.path));
	for (const file of head.files)
		if (!files.has(file.path))
			problems.push({
				file: file.path,
				line: 1,
				message: `${file.path} is a new prose ADR. This repo keeps each decision in ${path}, in astack language`,
			});
	return { problems, notes };
}

export function liveIn(
	file: AdrFile,
	id: string,
): Result<LiveDecision, string> {
	const { live, gone } = parseLog(file.text);
	const found = live.find((one) => one.id === id);
	if (found !== undefined) return ok(found);
	return err(
		gone.some((one) => one.id === id)
			? `${file.path} has ${id} as gone, and a change cites a live decision`
			: `${file.path} has no decision ${id}`,
	);
}

export function logCount({ live, gone }: DecisionLog): string {
	const run = live.filter(({ by }) =>
		by.some(({ kind }) => kind === "control" || kind === "model"),
	).length;
	const review = live.filter(({ by }) =>
		by.some(({ kind }) => kind === "review"),
	).length;
	return `decisions: ${live.length} live, ${gone.length} gone; ${run} with a control or a model, ${live.length - run - review} with a source only, ${review} by review`;
}
