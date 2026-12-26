import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRegistry } from "../../src/astack/change-proof/registry.ts";
import { REGISTRY_PATH } from "../../src/astack/change-proof/rung.ts";

type TlaValue =
	| string
	| boolean
	| readonly TlaValue[]
	| { readonly [field: string]: TlaValue };

export type Command = {
	readonly name: string;
	readonly lost: string;
	readonly scope: string;
	readonly effect: string;
};

export type Change = { readonly kind: string; readonly place: string };

export type FileFact = {
	readonly inProject: boolean;
	readonly inTemp: boolean;
	readonly git: boolean;
	readonly marked: boolean;
};

interface HookCase {
	readonly input: unknown;
	readonly checks: Readonly<Record<string, boolean>>;
}

export type SessionGuardsModel = {
	readonly path: string;
	readonly text: string;
	readonly nativeGuards: readonly string[];
	readonly hooks: readonly HookCase[];
	readonly kinds: readonly string[];
	readonly places: readonly string[];
	readonly changes: readonly Change[];
	readonly commands: readonly Command[];
	readonly files: readonly FileFact[];
	readonly targets: readonly string[];
};

const DEFINITION = /^([A-Za-z]\w*)(?:\([^)]*\))?\s*==/;

export function definition(text: string, name: string): string {
	const lines = text.split("\n");
	const start = lines.findIndex((line) => DEFINITION.exec(line)?.[1] === name);
	if (start < 0) throw new Error(`the model defines no ${name}`);
	const body = [lines[start] ?? ""];
	for (const line of lines.slice(start + 1)) {
		if (!/^\s+\S/.test(line)) break;
		body.push(line);
	}
	return body.join(" ").replace(/\s+/g, " ").trim();
}

const TOKEN = /\s*("(?:[^"\\]|\\.)*"|\\cup|\|->|[A-Za-z_]\w*|[{}[\](),:])/y;

function tokens(source: string): string[] {
	const found: string[] = [];
	TOKEN.lastIndex = 0;
	while (TOKEN.lastIndex < source.length) {
		if (/^\s*$/.test(source.slice(TOKEN.lastIndex))) break;
		const at = TOKEN.lastIndex;
		const match = TOKEN.exec(source);
		if (!match?.[1])
			throw new Error(`cannot read the model at "${source.slice(at)}"`);
		found.push(match[1]);
	}
	return found;
}

function key(value: TlaValue): string {
	return JSON.stringify(value);
}

function setOf(values: readonly TlaValue[]): readonly TlaValue[] {
	const unique = new Map(values.map((value) => [key(value), value]));
	return [...unique.keys()].sort().map((name) => unique.get(name) ?? name);
}

function product(
	fields: readonly (readonly [string, readonly TlaValue[]])[],
): readonly TlaValue[] {
	return fields.reduce<readonly Record<string, TlaValue>[]>(
		(rows, [field, values]) =>
			rows.flatMap((row) =>
				values.map((value) => ({ ...row, [field]: value })),
			),
		[{}],
	);
}

class Reader {
	private at = 0;

	constructor(
		private readonly words: readonly string[],
		private readonly resolve: (name: string) => TlaValue,
	) {}

	read(): TlaValue {
		const value = this.union();
		if (this.at !== this.words.length)
			throw new Error(`unread model text at ${this.words[this.at]}`);
		return value;
	}

	private peek(offset = 0): string | undefined {
		return this.words[this.at + offset];
	}

	private take(expected?: string): string {
		const word = this.words[this.at++];
		if (word === undefined || (expected !== undefined && word !== expected))
			throw new Error(`the model reader expected ${expected} at ${word}`);
		return word;
	}

	private union(): TlaValue {
		let value = this.term();
		while (this.peek() === "\\cup") {
			this.take();
			value = setOf([...this.set(value), ...this.set(this.term())]);
		}
		return value;
	}

	private set(value: TlaValue): readonly TlaValue[] {
		if (!Array.isArray(value))
			throw new Error("the model reader expected a set");
		return value;
	}

	private term(): TlaValue {
		const word = this.peek();
		if (word === "{") return this.setLiteral();
		if (word === "[")
			return this.peek(2) === "|->" ? this.record() : this.recordSet();
		const name = this.take();
		if (name === "BOOLEAN") return [false, true];
		if (name.startsWith('"')) return JSON.parse(name);
		return this.resolve(name);
	}

	private setLiteral(): TlaValue {
		this.take("{");
		const values: TlaValue[] = [];
		while (this.peek() !== "}") {
			values.push(this.term());
			if (this.peek() === ",") this.take();
		}
		this.take("}");
		return setOf(values);
	}

	private record(): TlaValue {
		this.take("[");
		const fields: Record<string, TlaValue> = {};
		while (this.peek() !== "]") {
			const field = this.take();
			this.take("|->");
			fields[field] = this.term();
			if (this.peek() === ",") this.take();
		}
		this.take("]");
		return fields;
	}

	private recordSet(): TlaValue {
		this.take("[");
		const fields: (readonly [string, readonly TlaValue[]])[] = [];
		while (this.peek() !== "]") {
			const field = this.take();
			this.take(":");
			fields.push([field, this.set(this.union())]);
			if (this.peek() === ",") this.take();
		}
		this.take("]");
		return setOf(product(fields));
	}
}

function evaluate(text: string, name: string): TlaValue {
	const body = definition(text, name);
	return new Reader(tokens(body.slice(body.indexOf("==") + 2)), (other) =>
		evaluate(text, other),
	).read();
}

function members(text: string, name: string): readonly TlaValue[] {
	const value = evaluate(text, name);
	if (!Array.isArray(value)) throw new Error(`${name} is not a set`);
	return value;
}

function strings(text: string, name: string): readonly string[] {
	return members(text, name).map((value) => {
		if (typeof value !== "string")
			throw new Error(`${name} holds a value that is not a string`);
		return value;
	});
}

function field(value: TlaValue, name: string): TlaValue {
	if (typeof value !== "object" || Array.isArray(value))
		throw new Error(`a model row is not a record`);
	const found = Reflect.get(value, name);
	if (found === undefined) throw new Error(`a model row has no ${name}`);
	return found;
}

function stringField(value: TlaValue, name: string): string {
	const found = field(value, name);
	if (typeof found !== "string") throw new Error(`${name} is not a string`);
	return found;
}

function booleanField(value: TlaValue, name: string): boolean {
	const found = field(value, name);
	if (typeof found !== "boolean") throw new Error(`${name} is not a boolean`);
	return found;
}

function hookCases(text: string): readonly HookCase[] {
	const groups = strings(text, "HookGroups");
	const defaults = evaluate(text, "DefaultGroups");
	return members(text, "HookInputs").map((row) => {
		const profile = stringField(row, "profile");
		const base = field(defaults, profile);
		if (!Array.isArray(base)) throw new Error("expected a set of hook groups");
		const flags: Record<string, boolean> = {};
		const checks: Record<string, boolean> = {};
		for (const group of groups) {
			const flag = stringField(row, group);
			if (flag !== "inherit")
				flags[group] = oneOf({ on: true, off: false }, flag);
			checks[group] =
				profile !== "invalid" && (flags[group] ?? base.includes(group));
		}
		const input =
			profile === "missing"
				? undefined
				: profile === "none"
					? flags
					: { profile, ...flags };
		return { input, checks };
	});
}

export function modelPath(root: string): string {
	const registry = parseRegistry(
		readFileSync(join(root, REGISTRY_PATH), "utf8"),
	);
	if (!registry.ok) throw new Error(registry.error);
	const entry = registry.value.models.find(
		(model) => model.name === "SessionGuards",
	);
	if (entry === undefined) throw new Error("the registry has no SessionGuards");
	return entry.model.module;
}

export function readSessionGuards(
	path: string,
	text: string,
): SessionGuardsModel {
	return {
		path,
		text,
		nativeGuards: strings(text, "NativeGuards"),
		hooks: hookCases(text),
		kinds: strings(text, "Kinds"),
		places: strings(text, "Places"),
		changes: members(text, "Changes").map((row) => ({
			kind: stringField(row, "kind"),
			place: stringField(row, "place"),
		})),
		commands: members(text, "Commands").map((row) => ({
			name: stringField(row, "name"),
			lost: stringField(row, "lost"),
			scope: stringField(row, "scope"),
			effect: stringField(row, "effect"),
		})),
		files: members(text, "Files").map((row) => ({
			inProject: booleanField(row, "inProject"),
			inTemp: booleanField(row, "inTemp"),
			git: booleanField(row, "git"),
			marked: booleanField(row, "marked"),
		})),
		targets: strings(text, "Targets"),
	};
}

export function loadSessionGuards(root: string): SessionGuardsModel {
	const path = modelPath(root);
	return readSessionGuards(path, readFileSync(join(root, path), "utf8"));
}

export const PINS = {
	Configured:
		'Configured(h) == IF h.profile = "invalid" THEN {} ELSE (DefaultGroups[h.profile] \\ {g \\in HookGroups : h[g] = "off"}) \\cup {g \\in HookGroups : h[g] = "on"}',
	Scratch: "Scratch(f) == ~f.inProject /\\ ~(f.git \\/ f.marked)",
	CodeKindLost:
		'CodeKindLost(lost, kind) == CASE lost = "untracked" -> kind = "untracked" [] lost = "tracked" -> kind # "untracked" [] lost = "unstaged" -> kind \\in {"unstaged", "both"} [] OTHER -> FALSE',
	CodeScopeHit:
		'CodeScopeHit(scope, place) == scope = "tree" \\/ (scope = "folder" /\\ place = "folder")',
	CodeLost:
		"CodeLost(cmd, t) == {c \\in t : CodeKindLost(cmd.lost, c.kind) /\\ CodeScopeHit(cmd.scope, c.place)}",
	GitScope: 'GitScope(scope, place) == scope = "tree" \\/ scope = place',
	Loses:
		'Loses(effect, kind) == CASE effect = "tracked" -> kind # "untracked" [] effect = "worktree" -> kind \\in {"unstaged", "both"} [] effect = "untracked" -> kind = "untracked" [] effect = "index" -> kind = "both" [] OTHER -> FALSE',
	Touches:
		'Touches(effect, kind) == \\/ Loses(effect, kind) \\/ effect = "index" /\\ kind = "staged" \\/ effect = "stash" /\\ kind # "untracked"',
	Rest: 'Rest(effect, kind) == CASE effect = "worktree" /\\ kind = "both" -> "staged" [] effect = "index" /\\ kind \\in {"staged", "both"} -> "unstaged" [] OTHER -> "gone"',
	GitLost:
		"GitLost(cmd, t) == {c \\in t : GitScope(cmd.scope, c.place) /\\ Loses(cmd.effect, c.kind)}",
	Touched:
		"Touched(cmd, t) == {c \\in t : GitScope(cmd.scope, c.place) /\\ Touches(cmd.effect, c.kind)}",
	After:
		'After(cmd, t) == (t \\ Touched(cmd, t)) \\cup {[c EXCEPT !.kind = Rest(cmd.effect, c.kind)] : c \\in {d \\in Touched(cmd, t) : Rest(cmd.effect, d.kind) # "gone"}}',
	GatesRun:
		'GatesRun == /\\ concern = "push" /\\ ~acted /\\ recorded\' = (recorded \\/ green \\/ edited) /\\ UNCHANGED <<concern, green, acted, ungated, edited, hookVars, writeVars, gitVars>>',
	Push: 'Push == /\\ concern = "push" /\\ ~acted /\\ \\E skips \\in BOOLEAN, target \\in Targets : /\\ ~skips \\/ (target = "head" /\\ recorded /\\ ~edited) /\\ acted\' = TRUE /\\ ungated\' = (skips /\\ ~(target = "head" /\\ green)) /\\ UNCHANGED <<concern, green, recorded, edited, hookVars, writeVars, gitVars>>',
} as const;

export function pinFailures(text: string): readonly string[] {
	return Object.entries(PINS).flatMap(([name, pin]) =>
		definition(text, name) === pin ? [] : [name],
	);
}

export function scratch(f: FileFact): boolean {
	return !f.inProject && !(f.git || f.marked);
}

export function codeKindLost(lost: string, kind: string): boolean {
	if (lost === "untracked") return kind === "untracked";
	if (lost === "tracked") return kind !== "untracked";
	if (lost === "unstaged") return kind === "unstaged" || kind === "both";
	return false;
}

export function codeScopeHit(scope: string, place: string): boolean {
	return scope === "tree" || (scope === "folder" && place === "folder");
}

export function codeLost(
	cmd: Command,
	t: readonly Change[],
): readonly Change[] {
	return t.filter(
		(c) => codeKindLost(cmd.lost, c.kind) && codeScopeHit(cmd.scope, c.place),
	);
}

export function gitScope(scope: string, place: string): boolean {
	return scope === "tree" || scope === place;
}

export function loses(effect: string, kind: string): boolean {
	if (effect === "tracked") return kind !== "untracked";
	if (effect === "worktree") return kind === "unstaged" || kind === "both";
	if (effect === "untracked") return kind === "untracked";
	if (effect === "index") return kind === "both";
	return false;
}

export function touches(effect: string, kind: string): boolean {
	return (
		loses(effect, kind) ||
		(effect === "index" && kind === "staged") ||
		(effect === "stash" && kind !== "untracked")
	);
}

export function rest(effect: string, kind: string): string {
	if (effect === "worktree" && kind === "both") return "staged";
	if (effect === "index" && (kind === "staged" || kind === "both"))
		return "unstaged";
	return "gone";
}

export function gitLost(cmd: Command, t: readonly Change[]): readonly Change[] {
	return t.filter(
		(c) => gitScope(cmd.scope, c.place) && loses(cmd.effect, c.kind),
	);
}

export function touched(cmd: Command, t: readonly Change[]): readonly Change[] {
	return t.filter(
		(c) => gitScope(cmd.scope, c.place) && touches(cmd.effect, c.kind),
	);
}

export function after(cmd: Command, t: readonly Change[]): readonly Change[] {
	const hit = touched(cmd, t);
	return [
		...t.filter(
			(c) => !(gitScope(cmd.scope, c.place) && touches(cmd.effect, c.kind)),
		),
		...hit.flatMap((c) => {
			const kind = rest(cmd.effect, c.kind);
			return kind === "gone" ? [] : [{ ...c, kind }];
		}),
	];
}

export function push(
	skips: boolean,
	target: string,
	recorded: boolean,
	edited: boolean,
): boolean {
	return !skips || (target === "head" && recorded && !edited);
}

export function oneOf<T>(table: Readonly<Record<string, T>>, name: string): T {
	const found = table[name];
	if (found === undefined) throw new Error(`no conformance form for ${name}`);
	return found;
}
