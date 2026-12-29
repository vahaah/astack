import {
	constants,
	copyFileSync,
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, join, relative, sep } from "node:path";
import { isInside, readRepoFile } from "../change-proof/candidate.ts";
import { runGit } from "../git.ts";
import { listDir, readOptional, realPath } from "../paths.ts";
import { type Env, runProcess } from "../process.ts";
import { err, ok, type Result } from "../result.ts";
import {
	breakProblem,
	brokenFinding,
	type LawFinding,
	leanFinding,
	type Obligation,
	realFinding,
	sharedTestFindings,
	type TestRun,
} from "./check.ts";
import { type LeanOutcome, leanOutcome, leanSource } from "./lean.ts";
import type { LeanProof } from "./registry.ts";
import {
	commandFor,
	type LawTest,
	type Outcome,
	packageOf,
	runOutcome,
	selectedTest,
} from "./runners.ts";

const DEPENDENCIES = new Set(["node_modules", ".venv", "venv"]);
const PACKAGE_STORES = new Set([".bin", ".bun", ".pnpm"]);
const TIMEOUT_MS = 300_000;
const OUTPUT_CAP = 64 * 1024 * 1024;

export type LawStop = { readonly message: string };

export type LawRun = {
	readonly findings: readonly LawFinding[];
	readonly skipped: readonly string[];
};

function listed(root: string, ...args: readonly string[]): readonly string[] {
	const run = runGit(root, ["ls-files", "-z", ...args]);
	return run.ok
		? run.stdout
				.toString("utf8")
				.split("\0")
				.filter((path) => path !== "")
		: [];
}

function linkEntry(root: string, copy: string, path: string): void {
	const from = join(root, path);
	const real = realPath(from);
	if (real === undefined) return;
	const own = isInside(root, real) ? relative(root, real) : undefined;
	const workspace =
		own !== undefined &&
		!own.split(sep).some((part) => DEPENDENCIES.has(part)) &&
		lstatSync(from).isSymbolicLink();
	mkdirSync(dirname(join(copy, path)), { recursive: true });
	symlinkSync(workspace ? join(copy, own) : real, join(copy, path));
}

function linkDependencies(root: string, copy: string, folder: string): void {
	if (basename(folder) !== "node_modules") {
		linkEntry(root, copy, folder);
		return;
	}
	mkdirSync(join(copy, folder), { recursive: true });
	for (const name of listDir(join(root, folder)) ?? []) {
		if (name.startsWith(".") && !PACKAGE_STORES.has(name)) continue;
		const path = join(folder, name);
		if (name.startsWith("@") && !lstatSync(join(root, path)).isSymbolicLink())
			for (const scoped of listDir(join(root, path)) ?? [])
				linkEntry(root, copy, join(path, scoped));
		else linkEntry(root, copy, path);
	}
}

function copyLake(root: string, copy: string, folder: string): void {
	const build = join(root, folder, "build");
	if (existsSync(build))
		cpSync(build, join(copy, folder, "build"), {
			recursive: true,
			mode: constants.COPYFILE_FICLONE,
		});
	if (existsSync(join(root, folder, "packages")))
		linkEntry(root, copy, join(folder, "packages"));
}

function copyTree(root: string, copy: string): void {
	const own = listed(root, "--cached", "--others", "--exclude-standard");
	for (const path of new Set(own)) {
		const from = join(root, path);
		const stat = lstatSync(from, { throwIfNoEntry: false });
		if (stat === undefined) continue;
		mkdirSync(dirname(join(copy, path)), { recursive: true });
		if (stat.isFile())
			copyFileSync(from, join(copy, path), constants.COPYFILE_FICLONE);
		else if (stat.isSymbolicLink())
			cpSync(from, join(copy, path), { verbatimSymlinks: true });
	}
	const ignored = listed(
		root,
		"--others",
		"--ignored",
		"--exclude-standard",
		"--directory",
	);
	for (const path of ignored) {
		const folder = path.replace(/\/$/, "");
		if (existsSync(join(copy, folder))) continue;
		if (basename(folder) === ".lake") copyLake(root, copy, folder);
		else if (DEPENDENCIES.has(basename(folder)))
			linkDependencies(root, copy, folder);
	}
}

function programIn(copy: string, program: string): string {
	const python = join(copy, ".venv/bin/python");
	return program === "python3" && existsSync(python) ? python : program;
}

function testEnv(copy: string): Env {
	return {
		...process.env,
		PYTHONDONTWRITEBYTECODE: "1",
		PYTHONPATH: [copy, join(copy, "src"), process.env.PYTHONPATH]
			.filter((path) => path !== undefined && path !== "")
			.join(delimiter),
	};
}

function runTest(copy: string, test: LawTest): Result<TestRun, LawStop> {
	const reports = mkdtempSync(join(tmpdir(), "astack-law-report-"));
	const report = join(reports, "report");
	const home = packageOf(test, (path) => existsSync(join(copy, path)));
	const [program, args] = commandFor(home.test, report);
	try {
		const run = runProcess(programIn(copy, program), args, {
			cwd: join(copy, home.folder),
			env: testEnv(copy),
			stdin: "ignore",
			timeoutMs: TIMEOUT_MS,
			maxBuffer: OUTPUT_CAP,
		});
		if (!run.ok)
			return err({ message: `cannot start ${program}: ${run.error.cause}` });
		const { status, stdout, stderr, stopped } = run.value;
		if (stopped !== undefined)
			return ok({ outcome: "crash", selected: undefined });
		const result = {
			status,
			text: `${stdout.toString("utf8")}\n${stderr.toString("utf8")}`,
			report: readOptional(report),
		};
		return ok({
			outcome: runOutcome(test, result),
			selected: selectedTest(test, result),
		});
	} finally {
		rmSync(reports, { recursive: true, force: true });
	}
}

function testKey({ runner, file, name }: LawTest): string {
	return JSON.stringify([runner, file, name]);
}

type Judge = (
	obligation: Obligation,
	outcome: Outcome,
) => LawFinding | undefined;

type RealRun = {
	readonly findings: readonly LawFinding[];
	readonly runs: readonly (readonly [Obligation, TestRun])[];
};

function runReal(
	copy: string,
	obligations: readonly Obligation[],
	judge: Judge,
): Result<RealRun, LawStop> {
	const seen = new Map<string, TestRun>();
	const runs: [Obligation, TestRun][] = [];
	const findings: LawFinding[] = [];
	for (const obligation of obligations) {
		const key = testKey(obligation.test);
		const known = seen.get(key);
		const run =
			known === undefined ? runTest(copy, obligation.test) : ok(known);
		if (!run.ok) return run;
		seen.set(key, run.value);
		runs.push([obligation, run.value]);
		const finding = judge(obligation, run.value.outcome);
		if (finding !== undefined) findings.push(finding);
	}
	return ok({ findings, runs });
}

function runBroken(
	copy: string,
	obligation: Obligation,
): Result<LawFinding | undefined, LawStop> {
	const { file, from, to } = obligation.broken;
	const path = join(copy, file);
	const original = readFileSync(path, "utf8");
	writeFileSync(
		path,
		original.replace(from, () => to),
	);
	const run = runTest(copy, obligation.test);
	writeFileSync(path, original);
	return run.ok ? ok(brokenFinding(obligation, run.value.outcome)) : run;
}

function lakeFolder(copy: string, file: string): string | undefined {
	for (let at = dirname(file); ; at = dirname(at)) {
		if (
			["lakefile.toml", "lakefile.lean"].some((name) =>
				existsSync(join(copy, at, name)),
			)
		)
			return join(copy, at);
		if (at === "." || at === dirname(at)) return undefined;
	}
}

function hasLean(copy: string): boolean {
	const probe = runProcess("lean", ["--version"], {
		cwd: copy,
		stdin: "ignore",
		timeoutMs: TIMEOUT_MS,
	});
	return probe.ok && probe.value.status === 0;
}

function textIn(copy: string, path: string): string | undefined {
	const file = readRepoFile(copy, path);
	return file.kind === "text" ? file.text : undefined;
}

function runLean(copy: string, { file, theorem }: LeanProof): LeanOutcome {
	const text = textIn(copy, file);
	if (text === undefined) return leanOutcome(theorem, null, "");
	const probe = join(
		copy,
		file.replace(/\.lean$/, `_axioms_${process.pid}.lean`),
	);
	writeFileSync(probe, leanSource(text, theorem), { flag: "wx" });
	const lake = lakeFolder(copy, file);
	const run = runProcess(
		lake === undefined ? "lean" : "lake",
		lake === undefined ? [probe] : ["lean", probe],
		{
			cwd: lake ?? copy,
			stdin: "ignore",
			timeoutMs: TIMEOUT_MS,
			maxBuffer: OUTPUT_CAP,
		},
	);
	rmSync(probe);
	return run.ok
		? leanOutcome(theorem, run.value.status, run.value.stdout.toString("utf8"))
		: leanOutcome(theorem, null, "");
}

function runProofs(copy: string, obligations: readonly Obligation[]): LawRun {
	const proofs = obligations.flatMap((row) =>
		row.lean === undefined ? [] : [{ row, lean: row.lean }],
	);
	if (proofs.length === 0) return { findings: [], skipped: [] };
	if (!hasLean(copy))
		return {
			findings: [],
			skipped: proofs.map(
				({ row, lean }) =>
					`${lean.file}: lean is not on PATH, so nothing checked ${lean.theorem} of ${row.instance} ${row.law}`,
			),
		};
	return {
		findings: proofs.flatMap(({ row, lean }) => {
			return leanFinding(row, lean, runLean(copy, lean)) ?? [];
		}),
		skipped: [],
	};
}

export function runLaws(
	root: string,
	obligations: readonly Obligation[],
): Result<LawRun, LawStop> {
	if (obligations.length === 0) return ok({ findings: [], skipped: [] });
	const copy = realpathSync(mkdtempSync(join(tmpdir(), "astack-laws-")));
	const read = (path: string): string | undefined => textIn(copy, path);
	try {
		copyTree(root, copy);
		const first = runReal(copy, obligations, realFinding);
		if (!first.ok) return first;
		const findings: LawFinding[] = [
			...first.value.findings,
			...sharedTestFindings(first.value.runs),
		];
		for (const obligation of obligations) {
			const problem = breakProblem(obligation, read);
			const run =
				problem === undefined ? runBroken(copy, obligation) : ok(problem);
			if (!run.ok) return run;
			if (run.value !== undefined) findings.push(run.value);
		}
		const broken = new Set(first.value.findings.map(({ message }) => message));
		const last = runReal(copy, obligations, (obligation, outcome) => {
			const early = realFinding(obligation, outcome);
			return early === undefined || broken.has(early.message)
				? undefined
				: {
						path: obligation.test.file,
						rule: "flaky",
						message: `${obligation.instance} ${obligation.law}: its test passes once and then fails on the same code`,
					};
		});
		if (!last.ok) return last;
		const proofs = runProofs(copy, obligations);
		return ok({
			findings: [...findings, ...last.value.findings, ...proofs.findings],
			skipped: proofs.skipped,
		});
	} finally {
		rmSync(copy, { recursive: true, force: true });
	}
}
