import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import fc from "fast-check";
import {
	type ChangedPath,
	checkReferences,
	type FileRead,
	type RepoView,
	referenceStops,
} from "../../src/astack/change-proof/admission.ts";
import {
	groupedMessages,
	inReportOrder,
	parseChangeProof,
	type Rejection,
	readChangeProof,
	type Stage,
} from "../../src/astack/change-proof/contract.ts";
import { anyGlob, globMatches } from "../../src/astack/glob.ts";
import { andThen } from "../../src/astack/result.ts";
import {
	git,
	ladderRepo,
	PROOF_FILES,
	type Proof,
	proofRepo,
	scratchDir,
	validProof,
	writeFiles,
} from "./change-proof-fixture.ts";

const CLI = resolve(import.meta.dir, "../../src/astack/cli/bin.ts");
const MANIFEST = ".astack/proof.json";
const scratch = scratchDir("astack-proof-all-stops-");
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const javaLog = join(scratch, "java.log");
const javaHome = join(scratch, "java");
mkdirSync(join(javaHome, "bin"), { recursive: true });
writeFileSync(
	join(javaHome, "bin/java"),
	`#!/bin/sh\necho start >> '${javaLog}'\nexit 1\n`,
);
chmodSync(join(javaHome, "bin/java"), 0o755);

type Run = {
	readonly code: number | null;
	readonly lines: readonly string[];
	readonly rules: readonly string[];
	readonly javaStarts: boolean;
};

function check(root: string, ...args: readonly string[]): Run {
	rmSync(javaLog, { force: true });
	const run = spawnSync(process.execPath, [CLI, "check", "proof", ...args], {
		cwd: root,
		encoding: "utf8",
		timeout: 15_000,
		env: {
			PATH: process.env.PATH ?? "",
			HOME: scratch,
			JAVA_HOME: javaHome,
		},
	});
	return {
		code: run.status,
		lines: run.stdout.trimEnd().split("\n"),
		rules: [...run.stderr.matchAll(/read the section "([^"]+)"/g)].map(
			(match) => match[1] ?? "",
		),
		javaStarts: existsSync(javaLog),
	};
}

function edit(root: string, change: (proof: Proof) => void): void {
	const proof: Proof = JSON.parse(readFileSync(join(root, MANIFEST), "utf8"));
	change(proof);
	writeFiles(root, { [MANIFEST]: `${JSON.stringify(proof, null, 2)}\n` });
}

function unrelatedCommit(root: string): string {
	return git(root, "commit-tree", "HEAD^{tree}", "-m", "unrelated");
}

const matrix = (controls: readonly string[]): string =>
	`${JSON.stringify({
		version: 1,
		specs: ["spec/gate.md"],
		tests: ["tests/gate.txt"],
		links: [{ criterion: "P1", controls }],
	})}\n`;

describe("[control:proof-all-stops] a run prints each stop before the first model run", () => {
	test("a record with gaps in several sections needs two runs, and no run starts Java", () => {
		const repo = proofRepo(
			scratch,
			(proof) => {
				proof.scope.push({ path: "lib/**", obligation: "P1" });
			},
			{
				...PROOF_FILES,
				".astack/matrix.json": matrix(["C1", "C8", "C9"]),
				"tests/gate-types.ts": "export const witness = 1;\n",
			},
		);
		const { arrows } = JSON.parse(
			readFileSync(join(repo.root, MANIFEST), "utf8"),
		).category;
		const other = unrelatedCommit(repo.root);
		edit(repo.root, (proof) => {
			proof.category.arrows = [];
			proof.limits = [];
			proof.base = other;
		});
		writeFiles(repo.root, { "other/a.md": "a\n" });

		expect(check(repo.root)).toEqual({
			code: 2,
			lines: [
				"stop: proof schema: category.arrows must be an array with at least 1 entry",
				"stop: proof schema: limits must be an array with at least 1 entry",
				`stop: proof stale: the base ${other} is not an ancestor of HEAD`,
				"stop: proof controls: .astack/matrix.json has 2 spec-drift findings: links row for criterion P1 lists control C8, which no listed test declares; links row for criterion P1 lists control C9, which no listed test declares",
			],
			rules: ["Required records", "Base"],
			javaStarts: false,
		});

		writeFiles(repo.root, { ".astack/matrix.json": matrix(["C1"]) });
		edit(repo.root, (proof) => {
			proof.category.arrows = arrows;
			proof.limits = ["one gate"];
			proof.base = repo.base;
		});
		expect(check(repo.root)).toEqual({
			code: 1,
			lines: [
				"stop: proof category: the typed witness tests/gate-types.ts does not mention arrow parse (parseGate)",
				"stop: proof category: the typed witness tests/gate-types.ts does not mention arrow admit (admitGate)",
				"stop: proof controls: no scope row covers the changed path other/a.md; scope row lib/** covers no changed path",
			],
			rules: ["Category and abstraction", "Required records"],
			javaStarts: false,
		});
	});

	test("a stale base prints before a semantic domain stop", () => {
		const repo = proofRepo(scratch);
		const other = unrelatedCommit(repo.root);
		edit(repo.root, (proof) => {
			proof.domain.terms = ["Gate", "Gate"];
			proof.base = other;
		});
		expect(check(repo.root)).toEqual({
			code: 1,
			lines: [
				`stop: proof stale: the base ${other} is not an ancestor of HEAD`,
				'stop: proof domain: domain.terms holds "Gate" twice',
			],
			rules: ["Base", "Domain and decisions"],
			javaStarts: false,
		});
	});

	test("with --base, a stale manifest base does not hide the scope stop", () => {
		const repo = proofRepo(scratch);
		const other = unrelatedCommit(repo.root);
		git(repo.root, "branch", "trunk", repo.base);
		edit(repo.root, (proof) => {
			proof.base = other;
		});
		writeFiles(repo.root, { "other/a.md": "a\n" });
		expect(check(repo.root, "--base", "trunk", MANIFEST)).toEqual({
			code: 1,
			lines: [
				`stop: proof stale: the manifest base ${other} is not an ancestor of the merge base ${repo.base} of trunk and HEAD`,
				"stop: proof controls: no scope row covers the changed path other/a.md",
			],
			rules: ["Base", "Required records"],
			javaStarts: false,
		});
	});

	test("a rung stop and the model stop of the manifest print in one run", () => {
		const repo = ladderRepo(scratch, {
			change: { "src/guard/new.ts": "export const guard = 1;\n" },
			edit: (proof) => {
				proof.negative.original = "absent text";
			},
		});
		const run = check(repo.root);
		expect(run.lines.map((line) => line.split(": ")[1])).toEqual([
			"proof rung",
			"proof model",
		]);
		expect(run.code).toBe(1);
		expect(run.javaStarts).toBe(false);
	});

	test("a blank negative.original stops at schema and never plans the mutation", () => {
		const repo = proofRepo(scratch);
		edit(repo.root, (proof) => {
			proof.negative.original = "";
		});
		expect(check(repo.root)).toEqual({
			code: 2,
			lines: ["stop: proof schema: negative.original must be nonblank text"],
			rules: ["Required records"],
			javaStarts: false,
		});
	});

	test("--summary prints the stops of the manifest text and no git stop", () => {
		const repo = proofRepo(scratch);
		edit(repo.root, (proof) => {
			proof.domain.terms = ["Gate", "Gate"];
			proof.base = unrelatedCommit(repo.root);
			proof.category.composites = [{ arrows: ["parse", "admit"], op: "o" }];
		});
		const run = check(repo.root, "--summary");
		expect(run.code).toBe(1);
		expect(run.lines[0]).toBe(
			'stop: proof domain: domain.terms holds "Gate" twice',
		);
		expect(run.lines[1]).toBe(
			"stop: proof category: composite parse o admit uses o, but carrier result composes with >=>",
		);
	});
});

const FILES: ReadonlyMap<string, FileRead> = new Map(
	Object.entries(PROOF_FILES).map(([path, text]) => [
		path,
		{ kind: "text", text },
	]),
);
const CHANGED: readonly ChangedPath[] = [
	...Object.keys(PROOF_FILES),
	MANIFEST,
].map((path) => ({ path, present: true }));
const BASE = "a".repeat(40);
const VIEW: RepoView = {
	base: { manifest: BASE, diff: BASE },
	files: FILES,
	modelFiles: FILES,
	changed: CHANGED,
};

type Fault = {
	readonly phase: 0 | 1 | 2;
	readonly stage: Stage;
	readonly edit: (proof: Proof) => void;
};

const FAULTS: Readonly<Record<string, Fault>> = {
	"no limit": {
		phase: 0,
		stage: "schema",
		edit: (p) => p.limits.splice(0),
	},
	"no arrow": {
		phase: 0,
		stage: "schema",
		edit: (p) => p.category.arrows.splice(0),
	},
	"a blank context": {
		phase: 0,
		stage: "schema",
		edit: (p) => {
			p.domain.context = "";
		},
	},
	"a repeated term": {
		phase: 1,
		stage: "domain",
		edit: (p) => p.domain.terms.push("Gate"),
	},
	"a wrong operator": {
		phase: 1,
		stage: "category",
		edit: (p) => {
			for (const composite of p.category.composites) composite.op = "o";
		},
	},
	"an obligation with no criterion": {
		phase: 1,
		stage: "controls",
		edit: (p) => p.scope.push({ path: "spec/gate.md", obligation: "P9" }),
	},
	"a negative that changes nothing": {
		phase: 1,
		stage: "model",
		edit: (p) => {
			p.negative.replacement = p.negative.original;
		},
	},
	"an undefined term": {
		phase: 2,
		stage: "domain",
		edit: (p) => p.domain.terms.push("Stale input"),
	},
	"a witness with no arrow": {
		phase: 2,
		stage: "category",
		edit: (p) => {
			p.category.typedWitness = "spec/gate.md";
		},
	},
	"an idle scope row": {
		phase: 2,
		stage: "controls",
		edit: (p) => p.scope.push({ path: "lib/**", obligation: "P1" }),
	},
	"an unknown model action": {
		phase: 2,
		stage: "model",
		edit: (p) => {
			for (const row of p.abstraction.relation) row.modelAction = "Absent";
		},
	},
};
const ORDER: readonly Stage[] = [
	"schema",
	"domain",
	"category",
	"controls",
	"model",
];

function manifestWith(faults: readonly Fault[]): string {
	const proof = validProof(BASE);
	for (const fault of faults) fault.edit(proof);
	return JSON.stringify(proof);
}

function report(text: string): readonly Rejection[] {
	const { proof, stops, broken } = readChangeProof(text);
	return inReportOrder([...stops, ...referenceStops(proof, VIEW, broken)]);
}

describe("[control:proof-stop-sections] a check needs each section that it reads", () => {
	test.each<
		[string, (proof: Proof) => unknown, readonly (readonly [Stage, string])[]]
	>([
		[
			"no arrow hides the arrow check of the witness, and the scope still prints",
			(p) => {
				p.category.arrows = [];
				p.category.typedWitness = "spec/gate.md";
				p.scope.push({ path: "lib/**", obligation: "P1" });
			},
			[
				["schema", "category.arrows must be an array with at least 1 entry"],
				["controls", "scope row lib/** covers no changed path"],
			],
		],
		[
			"a blank obligation keeps the path check",
			(p) => p.scope.push({ path: "lib/**", obligation: "" }),
			[
				["schema", "scope[7].obligation must be a criterion ID"],
				["controls", "scope row lib/** covers no changed path"],
			],
		],
		[
			"a blank scope path hides the path check",
			(p) => p.scope.splice(0, 7, { path: "", obligation: "P9" }),
			[["schema", "scope[0].path must be nonblank text"]],
		],
		[
			"a domain that is no object gives one stop",
			(p) => Object.assign(p, { domain: 1 }),
			[["schema", "domain must be an object"]],
		],
		[
			"an empty list of negatives gives one stop",
			(p) => Object.assign(p, { negative: [] }),
			[["schema", "negative must be an array with at least 1 entry"]],
		],
		[
			"an unknown top key hides no check",
			(p) => {
				Object.assign(p, { extra: 1 });
				p.domain.terms.push("Stale input");
			},
			[
				["schema", 'the proof has the unknown key "extra"'],
				["domain", 'CONTEXT.md defines no term "Stale input"'],
			],
		],
	])("%s", (_name, change, expected) => {
		const proof = validProof(BASE);
		change(proof);
		expect(report(JSON.stringify(proof))).toEqual(
			expected.map(([stage, message]) => ({ stage, message })),
		);
	});

	test.each([
		["{", "the proof is not valid JSON"],
		["[]", "the proof must be an object"],
	])("the text %s gives one stop", (text, message) => {
		expect(report(text)).toEqual([{ stage: "schema", message }]);
	});

	test("each mix of faults stops, admission keeps its first stage, and the report starts at the earliest stage", () => {
		expect(report(manifestWith([]))).toEqual([]);
		fc.assert(
			fc.property(
				fc.subarray(Object.keys(FAULTS), { minLength: 1 }),
				(names) => {
					const faults = names.flatMap((name) => FAULTS[name] ?? []);
					const text = manifestWith(faults);
					const stageRank = (fault: Fault) => ORDER.indexOf(fault.stage);
					const [first] = faults.toSorted(
						(a, b) => a.phase - b.phase || stageRank(a) - stageRank(b),
					);
					const [earliest] = faults.toSorted(
						(a, b) => stageRank(a) - stageRank(b),
					);
					const admitted = andThen(parseChangeProof(text), (proof) =>
						checkReferences(proof, VIEW),
					);
					expect(admitted.ok ? "admitted" : admitted.error.stage).toBe(
						first?.stage ?? "no fault",
					);
					const stages = report(text).map((stop) => stop.stage);
					expect(stages[0]).toBe(earliest?.stage);
					expect(stages).toEqual(
						stages.toSorted((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)),
					);
				},
			),
			{ numRuns: 300 },
		);
	});
});

describe("groupedMessages", () => {
	test("rows that miss the same field give one line with their indexes", () => {
		expect(
			groupedMessages([
				"scope[0].obligation must be a criterion ID",
				"domain.context must be nonblank text",
				"scope[1].obligation must be a criterion ID",
				"scope[2].obligation must be a criterion ID",
				"scope[7].obligation must be a criterion ID",
				"scope[4].path must be nonblank text",
			]),
		).toEqual([
			"scope[0-2, 7].obligation must be a criterion ID",
			"domain.context must be nonblank text",
			"scope[4].path must be nonblank text",
		]);
	});

	test("each other message stays as it is and in its order", () => {
		fc.assert(
			fc.property(
				fc.uniqueArray(
					fc
						.string({ maxLength: 12 })
						.map((text) => `a ${text}`.replace(/\[/g, "(")),
				),
				(messages) => {
					expect(groupedMessages(messages)).toEqual(messages);
				},
			),
		);
	});
});

describe("inReportOrder", () => {
	test("one fault that two stages report prints once, at the earlier stage", () => {
		const fault = "docs/plans/gate.md:7: the block has a bad step";
		expect(
			inReportOrder([
				{ stage: "category", message: fault },
				{ stage: "domain", message: fault },
				{ stage: "stale", message: "another fault" },
			]),
		).toEqual([
			{ stage: "stale", message: "another fault" },
			{ stage: "domain", message: fault },
		]);
	});
});

describe("the scope check", () => {
	test("a record with 3000 scope rows stops fast, and it names each hole and idle row", () => {
		const paths = Array.from({ length: 3000 }, (_, at) => `src/f${at}.ts`);
		const proof = {
			...readChangeProof(JSON.stringify(validProof("a".repeat(40)))).proof,
			scope: [...paths, "idle/**", "docs/*.md"].map((path) => ({
				path,
				obligation: "P1",
			})),
		};
		const view: RepoView = {
			files: new Map(),
			modelFiles: new Map(),
			changed: [...paths, "docs/a.md", "hole.md"].map((path) => ({
				path,
				present: true,
			})),
			base: { manifest: "a", diff: "a" },
		};
		const started = performance.now();
		const stops = referenceStops(
			proof,
			view,
			new Set(["domain", "category", "abstraction", "model", "negative"]),
		);
		expect(performance.now() - started).toBeLessThan(3000);
		expect(stops.map(({ message }) => message)).toEqual([
			"no scope row covers the changed path hole.md; scope row idle/** covers no changed path",
		]);
	});

	const scopeStops = (rows: readonly string[], changed: readonly string[]) =>
		referenceStops(
			{
				...readChangeProof(JSON.stringify(validProof("a".repeat(40)))).proof,
				scope: rows.map((path) => ({ path, obligation: "P1" })),
			},
			{
				files: new Map(),
				modelFiles: new Map(),
				changed: changed.map((path) => ({ path, present: true })),
				base: { manifest: "a", diff: "a" },
			},
			new Set(["domain", "category", "abstraction", "model", "negative"]),
		).map(({ message }) => message);

	test("a row with no folder covers a nested file also when the root file changes", () => {
		expect(scopeStops(["README.md"], ["README.md", "pkg/README.md"])).toEqual(
			[],
		);
	});

	test("each mix of rows and paths gives the holes and idle rows of the glob rules", () => {
		const paths = ["a.md", "p/a.md", "p/q/a.md", "p/b.ts", "b.ts"];
		const rows = [
			...paths,
			"./p/a.md",
			"*.md",
			"p/*",
			"p/**",
			"**/a.md",
			"?.ts",
		];
		fc.assert(
			fc.property(
				fc.uniqueArray(fc.constantFrom(...rows), { minLength: 1 }),
				fc.uniqueArray(fc.constantFrom(...paths), { minLength: 1 }),
				(scope, changed) => {
					const problems = [
						...changed
							.filter((path) => !anyGlob(scope, path))
							.map((path) => `no scope row covers the changed path ${path}`),
						...scope
							.filter((row) => !changed.some((path) => globMatches(row, path)))
							.map((row) => `scope row ${row} covers no changed path`),
					];
					expect(scopeStops(scope, changed)).toEqual(
						problems.length === 0 ? [] : [problems.join("; ")],
					);
				},
			),
		);
	});
});
