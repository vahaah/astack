import { describe, expect, test } from "bun:test";
import { unregisteredNames } from "../../src/astack/laws/names.ts";
import { parseLaws } from "../../src/astack/laws/registry.ts";
import { commandFor, runOutcome } from "../../src/astack/laws/runners.ts";
import {
	lawsOf,
	STRUCTURE_NAMES,
	structureTable,
} from "../../src/astack/laws/structures.ts";

const OUTPUTS = {
	bun: {
		green: " 1 pass\n 2 filtered out\n 0 fail\n 100 expect() calls\n",
		red: " 0 pass\n 2 filtered out\n 1 fail\n 87 expect() calls\n",
		empty:
			'error: regex "nomatch" matched 0 tests. Searched 1 file (skipping 3 tests) [5.00ms]\n',
		crash: " 0 pass\n 1 fail\n 1 error\nRan 1 test across 1 file. [3.00ms]\n",
	},
	pytest: {
		green: "1 passed in 0.08s\n",
		red: "1 failed in 0.11s\n",
		empty: "no tests ran in 0.04s\n",
		crash: "1 error in 0.05s\n",
	},
	go: {
		green:
			"=== RUN   TestAppendAssoc\n--- PASS: TestAppendAssoc (0.00s)\nPASS\nok  \texample.com/usage\t0.168s\n",
		red: "=== RUN   TestAppendAssoc\n--- FAIL: TestAppendAssoc (0.00s)\nFAIL\nFAIL\texample.com/usage\t0.162s\n",
		empty:
			"testing: warning: no tests to run\nPASS\nok  \texample.com/usage\t0.052s [no tests to run]\n",
		crash: "FAIL\texample.com/usage [build failed]\nFAIL\n",
	},
	swift: {
		green:
			"\t Executed 1 test, with 0 failures (0 unexpected) in 0.001 seconds\n",
		red: "\t Executed 1 test, with 100 failures (0 unexpected) in 0.050 seconds\n",
		empty:
			"Build complete! (0.13 secs)\nwarning: No matching test cases were run\n",
		crash: "error: Build failed\nerror: fatalError\n",
	},
	cargo: {
		green:
			"running 1 test\ntest result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 3 filtered out\n",
		red: "running 1 test\ntest result: FAILED. 0 passed; 1 failed; 0 ignored; 0 measured; 3 filtered out\n",
		empty:
			"running 0 tests\ntest result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 4 filtered out\n",
		crash:
			"error: could not compile `usage` (lib test) due to 1 previous error\n",
	},
	vitest: {
		green: "      Tests  1 passed | 3 skipped (4)\n",
		red: "      Tests  1 failed | 3 skipped (4)\n",
		empty: "      Tests  4 skipped (4)\n",
		crash: " Test Files  1 failed (1)\n      Tests  no tests\n",
	},
} as const;

const RUNNERS = [
	"bun",
	"pytest",
	"go",
	"swift",
	"cargo",
	"vitest",
] as const satisfies readonly (keyof typeof OUTPUTS)[];

describe("the outcome of a law run counts tests, not the exit code", () => {
	test.each(RUNNERS)(
		"[control:laws-outcome] %s gives green, red, empty and crash",
		(runner) => {
			for (const kind of ["green", "red", "empty", "crash"] as const)
				expect([kind, runOutcome(runner, OUTPUTS[runner][kind])]).toEqual([
					kind,
					kind,
				]);
		},
	);

	test("[control:laws-command] each runner selects one test by its name", () => {
		const test = { runner: "go", file: "usage/law_test.go", name: "TestX" };
		expect(commandFor({ ...test, runner: "go" })).toEqual([
			"go",
			["test", "-count=1", "-v", "-run", "^TestX$", "./usage"],
		]);
		expect(
			commandFor({ runner: "bun", file: "tests/a.test.ts", name: "a+b is 1" }),
		).toEqual(["bun", ["test", "./tests/a.test.ts", "-t", "a\\+b is 1"]]);
		expect(
			commandFor({ runner: "pytest", file: "t/test_a.py", name: "test_x" })[1],
		).toContain("t/test_a.py::test_x");
	});
});

const ROW = {
	test: "tests/usage.test.ts",
	name: "usage is associative",
	break: { from: "a + b", to: "a - b" },
};

function laws(change: Record<string, unknown> = {}): string {
	return JSON.stringify({
		version: 1,
		instances: [
			{
				name: "UsageMonoid",
				structure: "Monoid",
				module: "src/usage.ts",
				operations: { "<>": "addUsage", mempty: "emptyUsage" },
				laws: { assoc: ROW, idLeft: ROW, idRight: ROW },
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
		["a missing law", { laws: { assoc: ROW, idLeft: ROW } }, "idRight"],
		[
			"a law of another structure",
			{ laws: { assoc: ROW, idLeft: ROW, idRight: ROW, comm: ROW } },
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
					idLeft: ROW,
					idRight: ROW,
				},
			},
			"break",
		],
		[
			"a test file with no known runner",
			{
				laws: {
					assoc: { ...ROW, test: "tests/usage.txt" },
					idLeft: ROW,
					idRight: ROW,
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
	];

	test("[control:laws-names] each unregistered declaration in five languages gets one finding at its line", () => {
		expect(unregisteredNames(files, new Set(["UsageMonoid"]))).toEqual([
			{ path: "src/b.py", line: 1, name: "ScoreSemigroup" },
			{ path: "src/c.go", line: 1, name: "RetryCoalgebra" },
			{ path: "src/d.swift", line: 1, name: "CartMonoid" },
			{ path: "src/e.rs", line: 1, name: "PathFunctor" },
		]);
	});

	test("[control:laws-names-quiet] a use, a comment, a date helper and a camera lens give no finding", () => {
		const quiet = [
			"// const UsageMonoid is planned",
			"use(UsageMonoid);",
			"export function todayIso(): string { return ''; }",
			"const cameraLens = 50;",
			"const text = 'type UsageMonoid = 1';",
		].join("\n");
		expect(
			unregisteredNames([{ path: "src/a.ts", text: quiet }], new Set()),
		).toEqual([]);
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
