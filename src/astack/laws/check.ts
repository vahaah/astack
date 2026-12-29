import type { LeanOutcome } from "./lean.ts";
import type { Instance, LawRow, Laws, LeanProof } from "./registry.ts";
import type { LawTest, Outcome } from "./runners.ts";

export type RowName = { readonly instance: string; readonly law: string };

export type Obligation = RowName & {
	readonly lean: LeanProof | undefined;
	readonly test: LawTest;
	readonly broken: LawRow["broken"];
};

export type LawFinding = {
	readonly path: string;
	readonly rule: string;
	readonly message: string;
};

export type ReadText = (path: string) => string | undefined;

export type TestRun = {
	readonly outcome: Outcome;
	readonly selected: string | undefined;
};

export function sharedTestFindings(
	runs: readonly (readonly [Obligation, TestRun])[],
): readonly LawFinding[] {
	const owners = new Map<string, string>();
	return runs.flatMap(([{ instance, law, test }, { outcome, selected }]) => {
		if (test.name === undefined || selected === undefined) return [];
		if (outcome !== "green" && outcome !== "red") return [];
		const key = JSON.stringify([instance, test.file, selected]);
		const owner = owners.get(key);
		if (owner === undefined) {
			owners.set(key, law);
			return [];
		}
		return [
			{
				path: test.file,
				rule: "shared",
				message: `${instance} ${law}: its name selects the test of ${owner}, and each law needs its own test`,
			},
		];
	});
}

export function obligationsOf(laws: Laws): readonly Obligation[] {
	return laws.instances.flatMap(({ name, rows }) =>
		rows.map(({ law, lean, test, broken }) => ({
			instance: name,
			law,
			lean,
			test,
			broken,
		})),
	);
}

function declares(text: string, symbol: string): boolean {
	const [base = symbol] = symbol.split(".");
	return new RegExp(
		`(?:^|[\\s(])(?:const|let|var|val|function|fun|def|class|struct|enum|trait|protocol|func|fn|type|static|object)\\s+(?:\\([^)]*\\)\\s*)?${base.replace(/\$/g, "\\$")}(?![\\w$])|^${base.replace(/\$/g, "\\$")}\\s*(?::[^=\\n]*)?=[^=]`,
		"m",
	).test(text);
}

function names(text: string, word: string): boolean {
	return new RegExp(`(?<![\\w$])${word.replace(/\$/g, "\\$")}(?![\\w$])`).test(
		text,
	);
}

function holds(text: string, symbol: string): boolean {
	const [, ...members] = symbol.split(".");
	return (
		declares(text, symbol) && members.every((member) => names(text, member))
	);
}

function unnamedOperations(
	{ name, operations, rows }: Instance,
	read: ReadText,
): readonly LawFinding[] {
	const files = new Set(rows.map(({ test }) => test.file));
	return [...files].flatMap((path) => {
		const text = read(path);
		if (text === undefined) return [];
		return operations
			.filter(({ code }) => !names(text, code.split(".")[0] ?? code))
			.map(({ math, code }) => ({
				path,
				rule: "operation",
				message: `${name} maps ${math} to ${code}, and this test file never names it, so its tests can examine another function`,
			}));
	});
}

function instanceFindings(
	instance: Instance,
	read: ReadText,
): readonly LawFinding[] {
	const text = read(instance.module);
	if (text === undefined)
		return [
			{
				path: instance.module,
				rule: "module",
				message: `${instance.name} names this module, and it is no file of the repo`,
			},
		];
	return [
		...instance.operations
			.filter(({ code }) => !holds(text, code))
			.map(({ math, code }) => ({
				path: instance.module,
				rule: "operation",
				message: `${instance.name} maps ${math} to ${code}, which the module does not declare`,
			})),
		...unnamedOperations(instance, read),
	];
}

export function breakProblem(
	{ instance, law, broken }: Obligation,
	read: ReadText,
): LawFinding | undefined {
	const count = (read(broken.file) ?? "").split(broken.from).length - 1;
	return count === 1
		? undefined
		: {
				path: broken.file,
				rule: "break",
				message: `${instance} ${law}: the text of its planted bug must be in the file once, and it is there ${count} times`,
			};
}

export function registryFindings(
	laws: Laws,
	read: ReadText,
): readonly LawFinding[] {
	return laws.instances.flatMap((instance) => instanceFindings(instance, read));
}

const MANY =
	"its test name selects more than one test, so another test can hide a vacuous one";

const NOT_GREEN: Readonly<Record<Exclude<Outcome, "green">, string>> = {
	many: MANY,
	red: "its test fails on the real code",
	empty: "its test name selects no test, so nothing examines the law",
	crash: "its test does not start on the real code",
};

const NOT_RED: Readonly<Record<Exclude<Outcome, "red">, string>> = {
	many: MANY,
	green: "its test still passes with the planted bug, so the test is vacuous",
	empty: "its test does not run with the planted bug",
	crash:
		"the planted bug stops the build or the load, so it shows nothing about the law",
};

export function realFinding(
	{ instance, law, test }: Obligation,
	outcome: Outcome,
): LawFinding | undefined {
	return outcome === "green"
		? undefined
		: {
				path: test.file,
				rule: outcome === "red" ? "law" : outcome,
				message: `${instance} ${law}: ${NOT_GREEN[outcome]}`,
			};
}

export function brokenFinding(
	{ instance, law, test }: Obligation,
	outcome: Outcome,
): LawFinding | undefined {
	return outcome === "red"
		? undefined
		: {
				path: test.file,
				rule: outcome === "green" ? "vacuous" : outcome,
				message: `${instance} ${law}: ${NOT_RED[outcome]}`,
			};
}

export function leanFinding(
	{ instance, law }: RowName,
	{ file, theorem }: LeanProof,
	outcome: LeanOutcome,
): LawFinding | undefined {
	const at = (message: string): LawFinding => ({
		path: file,
		rule: "lean",
		message: `${instance} ${law}: ${message}`,
	});
	switch (outcome.kind) {
		case "proved":
			return undefined;
		case "open":
			return at(
				`the proof of ${theorem} rests on ${outcome.axioms.join(", ")}, which Lean does not check`,
			);
		case "failed":
			return at(`Lean does not accept the file of ${theorem}`);
		case "unknown":
			return at(`the file has no theorem ${theorem}`);
		default: {
			const unreachable: never = outcome;
			return unreachable;
		}
	}
}
