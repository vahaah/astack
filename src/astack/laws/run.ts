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
import { basename, dirname, join } from "node:path";
import { readRepoFile } from "../change-proof/candidate.ts";
import { runGit } from "../git.ts";
import { runProcess } from "../process.ts";
import { err, ok, type Result } from "../result.ts";
import {
	breakProblem,
	brokenFinding,
	type LawFinding,
	type Obligation,
	realFinding,
} from "./check.ts";
import {
	commandFor,
	type LawTest,
	type Outcome,
	runOutcome,
} from "./runners.ts";

const DEPENDENCIES = new Set(["node_modules", ".venv", "venv"]);
const TIMEOUT_MS = 300_000;
const OUTPUT_CAP = 64 * 1024 * 1024;

export type LawStop = { readonly message: string };

function listed(root: string, ...args: readonly string[]): readonly string[] {
	const run = runGit(root, ["ls-files", "-z", ...args]);
	return run.ok
		? run.stdout
				.toString("utf8")
				.split("\0")
				.filter((path) => path !== "")
		: [];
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
		if (!DEPENDENCIES.has(basename(folder)) || existsSync(join(copy, folder)))
			continue;
		mkdirSync(dirname(join(copy, folder)), { recursive: true });
		symlinkSync(join(root, folder), join(copy, folder));
	}
}

function programIn(copy: string, program: string): string {
	const python = join(copy, ".venv/bin/python");
	return program === "python3" && existsSync(python) ? python : program;
}

function runTest(copy: string, test: LawTest): Result<Outcome, LawStop> {
	const [program, args] = commandFor(test);
	const run = runProcess(programIn(copy, program), args, {
		cwd: copy,
		stdin: "ignore",
		timeoutMs: TIMEOUT_MS,
		maxBuffer: OUTPUT_CAP,
	});
	if (!run.ok)
		return err({ message: `cannot start ${program}: ${run.error.cause}` });
	if (run.value.stopped !== undefined) return ok("crash");
	const text = `${run.value.stdout.toString("utf8")}\n${run.value.stderr.toString("utf8")}`;
	return ok(runOutcome(test.runner, text));
}

function testKey({ runner, file, name }: LawTest): string {
	return JSON.stringify([runner, file, name]);
}

type Judge = (
	obligation: Obligation,
	outcome: Outcome,
) => LawFinding | undefined;

function runReal(
	copy: string,
	obligations: readonly Obligation[],
	judge: Judge,
): Result<readonly LawFinding[], LawStop> {
	const seen = new Map<string, Outcome>();
	const findings: LawFinding[] = [];
	for (const obligation of obligations) {
		const key = testKey(obligation.test);
		const known = seen.get(key);
		const run =
			known === undefined ? runTest(copy, obligation.test) : ok(known);
		if (!run.ok) return run;
		seen.set(key, run.value);
		const finding = judge(obligation, run.value);
		if (finding !== undefined) findings.push(finding);
	}
	return ok(findings);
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
	return run.ok ? ok(brokenFinding(obligation, run.value)) : run;
}

export function runLaws(
	root: string,
	obligations: readonly Obligation[],
): Result<readonly LawFinding[], LawStop> {
	if (obligations.length === 0) return ok([]);
	const copy = realpathSync(mkdtempSync(join(tmpdir(), "astack-laws-")));
	const read = (path: string): string | undefined => {
		const file = readRepoFile(copy, path);
		return file.kind === "text" ? file.text : undefined;
	};
	try {
		copyTree(root, copy);
		const first = runReal(copy, obligations, realFinding);
		if (!first.ok) return first;
		const findings: LawFinding[] = [...first.value];
		for (const obligation of obligations) {
			const problem = breakProblem(obligation, read);
			const run =
				problem === undefined ? runBroken(copy, obligation) : ok(problem);
			if (!run.ok) return run;
			if (run.value !== undefined) findings.push(run.value);
		}
		const last = runReal(copy, obligations, (obligation, outcome) =>
			outcome === "green" || first.value.length > 0
				? undefined
				: {
						path: obligation.test.file,
						rule: "flaky",
						message: `${obligation.instance} ${obligation.law}: its test passes once and then fails on the same code`,
					},
		);
		return last.ok ? ok([...findings, ...last.value]) : last;
	} finally {
		rmSync(copy, { recursive: true, force: true });
	}
}
