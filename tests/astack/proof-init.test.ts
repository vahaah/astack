import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { readChangeProof } from "../../src/astack/change-proof/contract.ts";
import {
	proofSkeleton,
	type SkeletonFacts,
} from "../../src/astack/change-proof/skeleton.ts";
import { anyGlob, globMatches } from "../../src/astack/glob.ts";
import {
	BASE_FILES,
	type Files,
	git,
	LADDER_FILES,
	PLAN_RECORD,
	PROOF_FILES,
	planText,
	scratchDir,
	validProof,
	writeFiles,
} from "./change-proof-fixture.ts";

const CLI = resolve(import.meta.dir, "../../src/astack/cli/bin.ts");
const scratch = scratchDir("astack-proof-init-");
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const OLD = ".astack/proof/old.json";
const NEW = ".astack/proof/gate.json";

const FACTS: SkeletonFacts = {
	change: "gate",
	base: "a".repeat(40),
	paths: ["src/gate.ts", NEW],
	groups: [],
	glossary: "",
	matrix: "",
	plan: undefined,
	model: undefined,
	indent: "\t",
};
const { model, negative } = readChangeProof(
	JSON.stringify(validProof(FACTS.base)),
).proof;
const GATE = { model, negative };

const MODEL_FIELDS = [
	"model.module",
	"model.config",
	"model.bounds",
	"model.invariants",
	"negative.file",
	"negative.action",
	"negative.original",
];
const EXPECT_FIELDS = ["negative.expect.kind", "negative.expect.name"];
const CATEGORY_FIELDS = [
	"category.carrier",
	"category.objects",
	"category.arrows",
	"category.equality",
	"category.typedWitness",
];

function emptyFields(options: {
	readonly names: boolean;
	readonly plan: boolean;
	readonly model: boolean;
}): readonly string[] {
	return [
		"scope[0].obligation",
		"scope[1].obligation",
		"domain.context",
		...(options.names ? [] : ["domain.glossary"]),
		"domain.aggregate.path",
		"domain.aggregate.symbol",
		"domain.terms",
		"domain.invariants",
		"domain.adrs",
		...(options.names ? [] : ["domain.controls.matrix"]),
		"domain.controls.criteria",
		...(options.plan ? [] : CATEGORY_FIELDS),
		"abstraction.hides",
		"abstraction.callersKnow",
		"abstraction.deletionTest",
		"abstraction.alternatives",
		"abstraction.relation",
		...(options.model ? [] : MODEL_FIELDS),
		"negative.defect",
		...(options.model ? [] : EXPECT_FIELDS),
		"limits",
	];
}

type Run = {
	readonly code: number | null;
	readonly out: string;
	readonly err: string;
};

function astack(root: string, ...args: readonly string[]): Run {
	const run = spawnSync(process.execPath, [CLI, ...args], {
		cwd: root,
		encoding: "utf8",
		timeout: 15_000,
		env: {
			PATH: process.env.PATH ?? "",
			HOME: scratch,
			JAVA_HOME: join(scratch, "no-java"),
		},
	});
	return { code: run.status, out: run.stdout, err: run.stderr };
}

const OLD_MANIFEST = `${JSON.stringify(validProof("b".repeat(40)))}\n`;

function initRepo(change: Files, base: Files = {}): string {
	const root = mkdtempSync(join(scratch, "repo-"));
	git(root, "init", "-q", "-b", "main");
	writeFiles(root, {
		...BASE_FILES,
		...PROOF_FILES,
		...LADDER_FILES,
		[OLD]: OLD_MANIFEST,
		...base,
	});
	git(root, "add", "-A");
	git(root, "commit", "-q", "-m", "base");
	git(root, "switch", "-q", "-c", "work");
	writeFiles(root, change);
	return root;
}

const GATE_EDIT: Files = {
	"src/gate.ts": `${PROOF_FILES["src/gate.ts"]}export const again = 1;\n`,
	"spec/gate.md": `${PROOF_FILES["spec/gate.md"]}\nMore text.\n`,
};

const linesOf = (text: string, prefix: string): readonly string[] =>
	text
		.split("\n")
		.filter((line) => line.startsWith(prefix))
		.map((line) => line.slice(prefix.length));

describe("[control:proof-init-stops] proof init writes derived values, and its skeleton never passes the gate", () => {
	const flags = [true, false];
	test.each(
		flags.flatMap((names) =>
			flags.flatMap((plan) => flags.map((held) => ({ names, plan, held }))),
		),
	)(
		"names $names, plan $plan and model $held stop only on the empty fields",
		({ names, plan, held }) => {
			const skeleton = proofSkeleton({
				...FACTS,
				...(names
					? { glossary: "CONTEXT.md", matrix: ".astack/matrix.json" }
					: {}),
				plan: plan ? PLAN_RECORD : undefined,
				model: held ? GATE : undefined,
			});
			const { stops } = readChangeProof(skeleton.text);
			expect(new Set(stops.map((stop) => stop.stage))).toEqual(
				new Set(["schema"]),
			);
			expect(stops.map((stop) => stop.message.split(" must ")[0])).toEqual([
				...emptyFields({ names, plan, model: held }),
			]);
			expect(skeleton.empty).toEqual(stops.map((stop) => stop.message));
		},
	);

	test("the scope rows cover each path, no row is idle, and one row covers a folder of generated files", () => {
		const paths = [
			"dist/a.js",
			"dist/b/c.js",
			"rules/one.md",
			"src/gate.ts",
			OLD,
			NEW,
		];
		const skeleton = proofSkeleton({
			...FACTS,
			paths,
			groups: ["**/*.md", ".astack/proof/*.json", "dist/**", "rules/**"],
		});
		const rows = readChangeProof(skeleton.text).proof.scope.map(
			(row) => row.path,
		);
		expect(rows).toEqual(["dist/**", "rules/one.md", "src/gate.ts", OLD, NEW]);
		expect(paths.filter((path) => !anyGlob(rows, path))).toEqual([]);
		expect(
			rows.filter((row) => !paths.some((path) => globMatches(row, path))),
		).toEqual([]);
	});

	test("init writes the manifest, deletes the one of the base, and the check then stops only on the empty fields", () => {
		const root = initRepo(GATE_EDIT);
		const run = astack(root, "proof", "init", "gate", "--base", "main");
		expect({ code: run.code, err: run.err }).toEqual({ code: 0, err: "" });
		expect(linesOf(run.out, "wrote: ")).toEqual([NEW]);
		expect(linesOf(run.out, "deleted: ")).toEqual([OLD]);
		expect(linesOf(run.out, "model: ")).toEqual(["Gate"]);
		expect(linesOf(run.out, "criteria: ")).toEqual(["spec/gate.md: P1"]);
		expect(linesOf(run.out, "effects: ")).toEqual([
			"fs-read, fs-write, spawn, network, clock, env, random",
		]);
		expect(existsSync(join(root, OLD))).toBe(false);
		const { proof } = readChangeProof(readFileSync(join(root, NEW), "utf8"));
		expect({
			change: proof.change,
			base: proof.base,
			scope: proof.scope.map((row) => row.path),
			glossary: proof.domain.glossary,
			matrix: proof.domain.controls.matrix,
			module: proof.model.module,
			action: proof.negative.action,
			defect: proof.negative.defect,
		}).toEqual({
			change: "gate",
			base: git(root, "rev-parse", "main"),
			scope: [NEW, OLD, "spec/gate.md", "src/gate.ts"],
			glossary: "CONTEXT.md",
			matrix: ".astack/matrix.json",
			module: "formal/Gate.tla",
			action: "Expire",
			defect: "",
		});
		const check = astack(root, "check", "proof", "--base", "main");
		expect(check.code).toBe(2);
		expect(check.out.trimEnd().split("\n")).toEqual([
			`manifest: ${NEW}`,
			...linesOf(run.out, "fill: ").map(
				(message) => `stop: proof schema: ${message}`,
			),
		]);
	});

	test("two selected models leave the model empty, and --model and --plan fill it", () => {
		const change = {
			...GATE_EDIT,
			"src/lock/lock.ts": "export const lock = 2;\n",
			[PLAN_RECORD]: planText(),
		};
		const open = initRepo(change);
		const listed = astack(open, "proof", "init", "gate", "--base", "main");
		expect(linesOf(listed.out, "model: ")).toEqual([
			"none. Pass --model with one of Gate, Lock",
		]);
		expect(
			readChangeProof(readFileSync(join(open, NEW), "utf8")).proof.model.module,
		).toBe("");

		const chosen = initRepo(change);
		const args = ["--base", "main", "--model", "Lock", "--plan", PLAN_RECORD];
		expect(astack(chosen, "proof", "init", "gate", ...args).code).toBe(0);
		const { proof } = readChangeProof(readFileSync(join(chosen, NEW), "utf8"));
		expect([proof.model.module, proof.composition]).toEqual([
			"formal/Lock.tla",
			{ kind: "plan", plan: PLAN_RECORD },
		]);
	});

	test.each<[string, Files, readonly string[], number, string]>([
		[
			"a name that leaves the folder",
			{},
			["../x"],
			2,
			"astack proof: ../x is no name of a manifest under .astack/proof/",
		],
		[
			"a name with a folder",
			{},
			["a/b"],
			2,
			"astack proof: a/b is no name of a manifest under .astack/proof/",
		],
		[
			"an unknown model",
			{},
			["gate", "--base", "main", "--model", "Door"],
			2,
			"astack proof: formal/models.json has no model Door",
		],
		[
			"a plan that is not there",
			{},
			["gate", "--base", "main", "--plan", "docs/plans/no.md"],
			2,
			"astack proof: --plan needs a Markdown file of the repo, not docs/plans/no.md",
		],
		[
			"a manifest that exists",
			{ [NEW]: "{}\n" },
			["gate", "--base", "main"],
			1,
			`astack proof: ${NEW} exists`,
		],
		[
			"a second manifest of the change",
			{ ".astack/proof/other.json": "{}\n" },
			["gate", "--base", "main"],
			1,
			"astack proof: the base does not hold .astack/proof/other.json. Delete it, or finish it",
		],
		[
			"an untracked legacy manifest",
			{ ".astack/proof.json": "{}\n" },
			["gate", "--base", "main"],
			1,
			"astack proof: the base does not hold .astack/proof.json. Delete it, or finish it",
		],
		[
			"an edited manifest of the base",
			{ [OLD]: "{}\n" },
			["gate", "--base", "main"],
			1,
			`astack proof: ${OLD} differs from the base. Restore it, or delete it`,
		],
		[
			"a base that is no ref",
			{},
			["gate", "--base", "nowhere"],
			1,
			"astack proof: git finds no merge base of nowhere and HEAD",
		],
	])("%s stops with no write", (_name, change, args, code, message) => {
		const root = initRepo(change);
		const status = () =>
			git(root, "status", "--porcelain", "--untracked-files=all");
		const before = status();
		expect(astack(root, "proof", "init", ...args)).toEqual({
			code,
			out: "",
			err: `${message}\n`,
		});
		expect(status()).toBe(before);
	});

	test("a staged edit of the base manifest stops with no write, also when the working file is the one of the base", () => {
		const root = initRepo({ [OLD]: "{}\n" });
		git(root, "add", OLD);
		writeFiles(root, { [OLD]: OLD_MANIFEST });
		const run = astack(root, "proof", "init", "gate", "--base", "main");
		expect(run).toEqual({
			code: 1,
			out: "",
			err: `astack proof: ${OLD} differs from the base. Restore it, or delete it\n`,
		});
		expect(existsSync(join(root, NEW))).toBe(false);
		expect(readFileSync(join(root, OLD), "utf8")).toBe(OLD_MANIFEST);
	});

	test("a manifest folder that is a symbolic link stops with no write", () => {
		const root = initRepo({});
		const outside = mkdtempSync(join(scratch, "outside-"));
		rmSync(join(root, ".astack/proof"), { recursive: true });
		symlinkSync(outside, join(root, ".astack/proof"));
		const run = astack(root, "proof", "init", "gate", "--base", "main");
		expect([run.code, run.err]).toEqual([
			1,
			"astack proof: .astack/proof is not a folder of the repo\n",
		]);
		expect(existsSync(join(outside, "gate.json"))).toBe(false);
	});

	test("a write that fails gives a message with no stack trace, and the old manifest stays", () => {
		const root = initRepo({});
		const run = astack(
			root,
			"proof",
			"init",
			"x".repeat(260),
			"--base",
			"main",
		);
		expect(run.code).toBe(1);
		expect(run.err).toMatch(/^astack proof: .*could not write[^\n]*\n$/);
		expect(existsSync(join(root, OLD))).toBe(true);
	});
});
