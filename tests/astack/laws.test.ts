import { describe, expect, test } from "bun:test";
import { unregisteredNames } from "../../src/astack/laws/names.ts";
import { parseLaws } from "../../src/astack/laws/registry.ts";
import {
	commandFor,
	isRunner,
	type LawTest,
	type Outcome,
	packageOf,
	type Runner,
	runOutcome,
} from "../../src/astack/laws/runners.ts";
import {
	lawsOf,
	STRUCTURE_NAMES,
	structureTable,
} from "../../src/astack/laws/structures.ts";

const LAW: LawTest = {
	runner: "bun",
	file: "tests/a.test.ts",
	name: "idem",
};

const junit = (...cases: readonly string[]): string =>
	`<?xml version="1.0"?>\n<testsuites>\n${cases.join("\n")}\n</testsuites>\n`;
const PASSED = '<testcase name="idem" time="0.1" />';
const FAILED =
	'<testcase name="idem" time="0.1">\n<failure message="a &lt; b" />\n</testcase>';
const SKIPPED = '<testcase name="other">\n<skipped />\n</testcase>';
const vitest = (...rows: readonly (readonly [string, string])[]): string =>
	JSON.stringify({
		testResults: [
			{
				assertionResults: rows.map(([fullName, status]) => ({
					fullName,
					status,
				})),
			},
		],
	});
const go = (...rows: readonly (readonly [string, string?])[]): string =>
	rows
		.map(([Action, Test]) => JSON.stringify({ Action, Package: "x", Test }))
		.join("\n");

type Row = readonly [
	outcome: Outcome,
	status: number,
	text: string,
	report?: string,
];

const RUNS: Readonly<Record<Runner, readonly Row[]>> = {
	bun: [
		["green", 0, " 1 pass\n", junit(PASSED, SKIPPED)],
		["green", 0, " 1 fail\n 1 error\n 1 pass\n", junit(PASSED)],
		["red", 1, "", junit(FAILED, SKIPPED)],
		["empty", 1, 'error: regex "idem" matched 0 tests. Searched 1 file'],
		["many", 0, "", junit(PASSED, '<testcase name="idem example" />')],
		[
			"many",
			1,
			"",
			junit(
				'<testcase name="idem" classname="one" line="3" />',
				'<testcase name="idem" classname="two" line="7"><failure /></testcase>',
			),
		],
		[
			"many",
			0,
			"",
			junit(
				'<testcase name="idem" classname="" line="3" />',
				'<testcase name="idem" classname="" line="7" />',
			),
		],
		["crash", 1, " 0 pass\n 1 fail\n 1 error\n"],
	],
	vitest: [
		["green", 0, "", vitest(["idem", "passed"], ["other", "skipped"])],
		["red", 1, "", vitest(["idem", "failed"])],
		["empty", 0, "", vitest(["other", "skipped"])],
		["many", 0, "", vitest(["idem", "passed"], ["idem two", "passed"])],
		["crash", 1, "", vitest()],
	],
	pytest: [
		["green", 0, "", junit(PASSED)],
		[
			"green",
			0,
			"",
			junit('<testcase name="idem[1]" />', '<testcase name="idem[2]" />'),
		],
		["red", 1, "", junit(FAILED)],
		["empty", 4, "", junit()],
		["crash", 2, "", junit()],
		[
			"crash",
			4,
			"",
			junit(
				'<testcase name="tests.test_a"><error message="collection failure">x</error></testcase>',
			),
		],
		[
			"crash",
			1,
			"",
			junit(
				'<testcase name="idem"><error message="failed on setup" /></testcase>',
			),
		],
	],
	go: [
		["green", 0, go(["run", "idem"], ["pass", "idem"], ["pass"])],
		["red", 1, go(["fail", "idem"], ["fail"])],
		["empty", 0, go(["pass"])],
		["empty", 0, go(["pass", "Parent"], ["pass"])],
		["crash", 1, go(["build-fail"], ["fail"])],
	],
	swift: [
		["green", 0, "\t Executed 1 test, with 0 failures (0 unexpected) in 0.1\n"],
		["red", 1, "\t Executed 1 test, with 9 failures (0 unexpected) in 0.1\n"],
		["many", 0, "\t Executed 2 tests, with 0 failures (0 unexpected) in 0\n"],
		["empty", 0, "warning: No matching test cases were run\n"],
		["crash", 1, "error: Build failed\n"],
	],
	cargo: [
		["green", 0, "test result: ok. 1 passed; 0 failed; 0 ignored;\n"],
		["red", 101, "test result: FAILED. 0 passed; 1 failed; 0 ignored;\n"],
		["empty", 0, "test result: ok. 0 passed; 0 failed; 0 ignored;\n"],
		["many", 0, "test result: ok. 2 passed; 0 failed; 0 ignored;\n"],
		[
			"many",
			101,
			"test result: ok. 1 passed; 0 failed;\ntest result: FAILED. 0 passed; 1 failed;\n",
		],
		["crash", 101, "error: could not compile `usage`\n"],
	],
};

describe("the outcome of a law run comes from the report and the exit code together", () => {
	test.each(Object.entries(RUNS))("[control:laws-outcome] %s", (name, rows) => {
		if (!isRunner(name)) throw new Error(name);
		for (const [outcome, status, text, report] of rows)
			expect([
				outcome,
				text,
				runOutcome({ ...LAW, runner: name }, { status, text, report }),
			]).toEqual([outcome, text, outcome]);
	});

	test("[control:laws-command] each runner selects one test by its exact name", () => {
		const args = (test: LawTest) => commandFor(test, "/tmp/r")[1];
		expect(
			args({ runner: "go", file: "usage/law_test.go", name: "TestX/a.b" }),
		).toEqual([
			"test",
			"-count=1",
			"-json",
			"-run",
			"^TestX$/^a\\.b$",
			"./usage",
		]);
		expect(args({ ...LAW, name: "a+b is 1" })).toEqual([
			"test",
			"./tests/a.test.ts",
			"-t",
			"a\\+b is 1",
			"--reporter=junit",
			"--reporter-outfile=/tmp/r",
		]);
		expect(
			args({ runner: "pytest", file: "t/test_a.py", name: "test_x" }),
		).toContain("t/test_a.py::test_x");
	});

	test("[control:laws-target] a cargo test runs only in the target of its file, and cargo, go, swift and vitest run in the package that holds the file", () => {
		const cargo = (file: string) =>
			commandFor({ runner: "cargo", file, name: "idem" }, "/tmp/r")[1];
		const exact = ["--", "--exact", "idem"];
		expect(cargo("tests/a.rs")).toEqual(["test", "--test", "a", ...exact]);
		expect(cargo("tests/deep/main.rs")).toEqual([
			"test",
			"--test",
			"deep",
			...exact,
		]);
		expect(cargo("src/bin/side.rs")).toEqual([
			"test",
			"--bin",
			"side",
			...exact,
		]);
		expect(cargo("src/usage/tests/laws.rs")).toEqual(["test", ...exact]);

		const files = new Set([
			"Cargo.toml",
			"crates/one/Cargo.toml",
			"svc/go.mod",
		]);
		const place = (runner: LawTest["runner"], file: string) => {
			const at = packageOf({ runner, file, name: "idem" }, (path) =>
				files.has(path),
			);
			return [at.folder, at.test.file];
		};
		expect(place("cargo", "tests/a.rs")).toEqual([".", "tests/a.rs"]);
		expect(place("cargo", "crates/one/tests/a.rs")).toEqual([
			"crates/one",
			"tests/a.rs",
		]);
		expect(place("go", "svc/usage/law_test.go")).toEqual([
			"svc",
			"usage/law_test.go",
		]);
		expect(place("go", "other/law_test.go")).toEqual([
			".",
			"other/law_test.go",
		]);
		files.add("packages/widget/node_modules/.bin/vitest");
		expect(place("vitest", "packages/widget/test/a.test.ts")).toEqual([
			"packages/widget",
			"test/a.test.ts",
		]);
		expect(place("vitest", "packages/other/a.test.ts")).toEqual([
			".",
			"packages/other/a.test.ts",
		]);
		expect(place("bun", "crates/one/a.test.ts")).toEqual([
			".",
			"crates/one/a.test.ts",
		]);
	});
});

const ROW = {
	test: "tests/usage.test.ts",
	name: "usage is associative",
	break: { from: "a + b", to: "a - b" },
};

const LEFT = { ...ROW, name: "empty usage is the left identity" };
const RIGHT = { ...ROW, name: "empty usage is the right identity" };

function laws(change: Record<string, unknown> = {}): string {
	return JSON.stringify({
		version: 1,
		instances: [
			{
				name: "UsageMonoid",
				structure: "Monoid",
				module: "src/usage.ts",
				operations: { "<>": "addUsage", mempty: "emptyUsage" },
				laws: { assoc: ROW, idLeft: LEFT, idRight: RIGHT },
				...change,
			},
		],
		exempt: [],
	});
}

describe("the laws registry", () => {
	test("[control:laws-registry] a Monoid with its three laws parses, and each row takes the module as the broken file", () => {
		const parsed = parseLaws(laws());
		if (!parsed.ok) throw new Error(parsed.error);
		const [instance] = parsed.value.instances;
		expect(instance?.rows.map((row) => row.law)).toEqual([
			"assoc",
			"idLeft",
			"idRight",
		]);
		expect(instance?.rows[0]).toEqual({
			law: "assoc",
			lean: undefined,
			test: { runner: "bun", file: ROW.test, name: ROW.name },
			broken: { file: "src/usage.ts", from: "a + b", to: "a - b" },
		});
	});

	test.each([
		["a missing law", { laws: { assoc: ROW, idLeft: LEFT } }, "idRight"],
		[
			"a law of another structure",
			{
				laws: {
					assoc: ROW,
					idLeft: LEFT,
					idRight: RIGHT,
					comm: { ...ROW, name: "x" },
				},
			},
			"comm",
		],
		["an unknown structure", { structure: "Monoidish" }, "structure"],
		["a name with no structure", { name: "usage" }, "UsageMonoid"],
		["an operation with no code", { operations: { "<>": "add" } }, "mempty"],
		["a module outside the repo", { module: "../usage.ts" }, "module"],
		[
			"a break that changes nothing",
			{
				laws: {
					assoc: { ...ROW, break: { from: "a", to: "a" } },
					idLeft: LEFT,
					idRight: RIGHT,
				},
			},
			"break",
		],
		[
			"two laws with one test",
			{ laws: { assoc: ROW, idLeft: LEFT, idRight: LEFT } },
			"needs its own test",
		],
		[
			"a planted bug in the test itself",
			{
				laws: {
					assoc: { ...ROW, break: { file: ROW.test, from: "a", to: "b" } },
					idLeft: LEFT,
					idRight: RIGHT,
				},
			},
			"must not be the test file",
		],
		[
			"a test file with no known runner",
			{
				laws: {
					assoc: { ...ROW, test: "tests/usage.txt" },
					idLeft: LEFT,
					idRight: RIGHT,
				},
			},
			"runner",
		],
	])("[control:laws-registry-stops] %s stops", (_name, change, words) => {
		const parsed = parseLaws(laws(change));
		expect(parsed.ok).toBe(false);
		if (!parsed.ok) expect(parsed.error).toContain(words);
	});

	test("[control:laws-registry-shape] a repeated instance name and text that is no JSON stop", () => {
		const one = JSON.parse(laws());
		one.instances.push(one.instances[0]);
		expect(parseLaws(JSON.stringify(one)).ok).toBe(false);
		expect(parseLaws("{").ok).toBe(false);
	});
});

describe("structures", () => {
	test("[control:laws-structures] a structure that extends another holds each of its laws", () => {
		const sub = (small: string, large: string): boolean =>
			lawsOf(small).every((law) => lawsOf(large).includes(law));
		expect(sub("Semigroup", "Monoid")).toBe(true);
		expect(sub("Monoid", "CommutativeMonoid")).toBe(true);
		expect(sub("Retract", "Iso")).toBe(true);
		expect(sub("Monoid", "Semigroup")).toBe(false);
	});

	test("the table prints each structure with each of its equations", () => {
		const table = structureTable();
		for (const name of STRUCTURE_NAMES) {
			expect(lawsOf(name).length).toBeGreaterThan(0);
			for (const law of lawsOf(name)) expect(table).toContain(law);
		}
	});
});

describe("a structure name in code needs an instance", () => {
	const files = [
		{ path: "src/a.ts", text: "export const UsageMonoid = {};\n" },
		{ path: "src/b.py", text: "class ScoreSemigroup:\n    pass\n" },
		{ path: "src/c.go", text: "type RetryCoalgebra struct{}\n" },
		{ path: "src/d.swift", text: "public struct CartMonoid {}\n" },
		{ path: "src/e.rs", text: "pub struct PathFunctor;\n" },
		{
			path: "src/h.py",
			text: "UsageMonoid2 = 1\nCostMonoid = {}\nPeakMonoid: dict = {}\nif CostMonoid == {}:\n    pass\n",
		},
		{ path: "src/f.kt", text: "data class LedgerMonoid(val sum: Long)\n" },
		{ path: "src/g.ts", text: "export const JobTotalOrder = 1;\n" },
		{
			path: "src/i.ts",
			text: "export const DateRetract = {};\nexport const EmailIdempotent = {};\nexport const HashMonoid = {};\nexport const issueMonoid = {};\n",
		},
	];

	test("[control:laws-names] each unregistered declaration in six languages gets one finding at its line", () => {
		expect(unregisteredNames(files, new Set(["UsageMonoid"]))).toEqual([
			{ path: "src/b.py", line: 1, name: "ScoreSemigroup" },
			{ path: "src/c.go", line: 1, name: "RetryCoalgebra" },
			{ path: "src/d.swift", line: 1, name: "CartMonoid" },
			{ path: "src/e.rs", line: 1, name: "PathFunctor" },
			{ path: "src/h.py", line: 2, name: "CostMonoid" },
			{ path: "src/h.py", line: 3, name: "PeakMonoid" },
			{ path: "src/f.kt", line: 1, name: "LedgerMonoid" },
			{ path: "src/g.ts", line: 1, name: "JobTotalOrder" },
			{ path: "src/i.ts", line: 1, name: "DateRetract" },
			{ path: "src/i.ts", line: 2, name: "EmailIdempotent" },
			{ path: "src/i.ts", line: 3, name: "HashMonoid" },
			{ path: "src/i.ts", line: 4, name: "issueMonoid" },
		]);
	});

	test("[control:laws-names-quiet] a use, a comment, a date helper and a camera lens give no finding", () => {
		const quiet = [
			"// const UsageMonoid is planned",
			"use(UsageMonoid);",
			"export function todayIso(): string { return ''; }",
			"const cameraLens = 50;",
			"const isIdempotent = true;",
			"export function makeIdempotent(): void {}",
			"function isMonoid(value: unknown): boolean { return false; }",
			"const canRetract = false;",
			"const text = 'type UsageMonoid = 1';",
			"/*",
			"type CommentMonoid = 1;",
			"*/",
			"const code = `",
			"type TemplateMonoid = 1;",
			"`;",
		].join("\n");
		expect(
			unregisteredNames([{ path: "src/a.ts", text: quiet }], new Set()),
		).toEqual([]);
	});

	test.each([
		[
			"src/a.py",
			[
				'"""An example with a \\""" quote:',
				"class CartMonoid:",
				'"""',
				'# a lone """ in a comment',
				"URL = 'it\\'s # no comment'",
				"def checkout():",
				"    '''",
				"class DocMonoid:",
				"    '''",
				"class RealMonoid:",
			],
			10,
		],
		[
			"src/a.go",
			[
				"var help = `",
				"type CartMonoid struct",
				"`",
				"type RealMonoid struct{}",
			],
			4,
		],
		[
			"src/a.swift",
			['let help = """', "struct CartMonoid {}", '"""', "struct RealMonoid {}"],
			4,
		],
		[
			"src/a.kt",
			['val help = """', "class CartMonoid", '"""', "class RealMonoid"],
			4,
		],
	] as const)(
		"[control:laws-names-text] an example in a long string of %s gives no finding, and the declaration after it gives one",
		(path, lines, line) => {
			expect(
				unregisteredNames([{ path, text: lines.join("\n") }], new Set()),
			).toEqual([{ path, line, name: "RealMonoid" }]);
		},
	);

	test("[control:laws-names-bounded] a long string with no end and many backslashes takes no exponential time", () => {
		const text = `x = """${"\\\\".repeat(20_000)}`;
		const start = performance.now();
		unregisteredNames([{ path: "src/a.py", text }], new Set());
		expect(performance.now() - start).toBeLessThan(1000);
	});

	test("[control:laws-names-domain] a structure name in a domain fence needs an instance too", () => {
		const text = [
			"The word UsageMonoid in prose is free.",
			"```domain",
			"law  L1 U1 UsageMonoid is lawful   check: prop usage",
			"```",
		].join("\n");
		expect(
			unregisteredNames([{ path: "docs/adr/1.md", text }], new Set()),
		).toEqual([{ path: "docs/adr/1.md", line: 3, name: "UsageMonoid" }]);
	});
});
