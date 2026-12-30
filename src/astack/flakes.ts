import { oneLine } from "./one-line.ts";
import { err, ok, type Result } from "./result.ts";

export type Run = {
	readonly id: number;
	readonly event: string;
	readonly attempt: number;
	readonly conclusion: string;
	readonly branch: string;
	readonly tree: string | undefined;
	readonly at: string;
	readonly url: string;
	readonly repo: string;
	readonly files: readonly string[];
};

export type Job = {
	readonly id: number;
	readonly name: string;
	readonly conclusion: string;
	readonly startedAt: string;
	readonly completedAt: string;
	readonly workflow: string;
	readonly failedStep: string | undefined;
	readonly redStep: string | undefined;
	readonly passedSteps: readonly string[];
};

export type Suspect =
	| { readonly kind: "rerun"; readonly run: Run }
	| {
			readonly kind: "push";
			readonly run: Run;
			readonly pulls: readonly Run[];
	  };

export type Cause = {
	readonly kind: "test" | "step";
	readonly text: string;
};

export type Sighting = {
	readonly cause: Cause;
	readonly runId: number;
	readonly at: string;
	readonly url: string;
};

export type Flake = {
	readonly cause: Cause;
	readonly runs: number;
	readonly last: Sighting;
};

function fieldOf(value: unknown, ...path: readonly string[]): unknown {
	let current = value;
	for (const key of path)
		current =
			typeof current === "object" && current !== null
				? Reflect.get(current, key)
				: undefined;
	return current;
}

function textOf(value: unknown, ...path: readonly string[]): string {
	const found = fieldOf(value, ...path);
	return typeof found === "string" ? found : "";
}

function listOf(
	reply: unknown,
	...path: readonly string[]
): readonly unknown[] | undefined {
	const found = fieldOf(reply, ...path);
	return Array.isArray(found) ? found : undefined;
}

function rowsOf<T>(
	rows: readonly unknown[] | undefined,
	what: string,
	parse: (row: unknown) => T | undefined,
): Result<readonly T[], string> {
	if (rows === undefined) return err(`the reply holds no list of ${what}`);
	const parsed = rows.map(parse);
	const values = parsed.filter((row) => row !== undefined);
	return values.length === rows.length
		? ok(values)
		: err(`the reply holds a row of ${what} that astack cannot read`);
}

function workflowFiles(row: unknown, repo: string): readonly string[] {
	const called = (listOf(row, "referenced_workflows") ?? []).map((file) =>
		textOf(file, "path"),
	);
	return [`${repo}/${textOf(row, "path")}`, ...called].map(
		(path) => path.split("@")[0] ?? path,
	);
}

export function parseRuns(reply: unknown): Result<readonly Run[], string> {
	return rowsOf(listOf(reply, "workflow_runs"), "workflow runs", (row) => {
		const id = fieldOf(row, "id");
		const attempt = fieldOf(row, "run_attempt");
		if (typeof id !== "number" || typeof attempt !== "number") return undefined;
		const repo = textOf(row, "repository", "full_name");
		return {
			id,
			attempt,
			event: textOf(row, "event"),
			conclusion: textOf(row, "conclusion"),
			branch: textOf(row, "head_branch"),
			tree: textOf(row, "head_commit", "tree_id") || undefined,
			at: textOf(row, "created_at"),
			url: textOf(row, "html_url"),
			repo,
			files: workflowFiles(row, repo),
		};
	});
}

export function parseJobs(reply: unknown): Result<readonly Job[], string> {
	return rowsOf(listOf(reply, "jobs"), "jobs", (row) => {
		const id = fieldOf(row, "id");
		if (typeof id !== "number") return undefined;
		const steps = listOf(row, "steps") ?? [];
		const named = (conclusion: string) =>
			steps
				.filter((step) => textOf(step, "conclusion") === conclusion)
				.map((step) => textOf(step, "name"));
		return {
			id,
			name: textOf(row, "name"),
			conclusion: textOf(row, "conclusion"),
			startedAt: textOf(row, "started_at"),
			completedAt: textOf(row, "completed_at"),
			workflow: textOf(row, "workflow_name"),
			failedStep: named("failure")[0] || undefined,
			redStep: (named("failure")[0] ?? named("cancelled")[0]) || undefined,
			passedSteps: named("success"),
		};
	});
}

export function parseDefaultBranch(reply: unknown): Result<string, string> {
	const branch = textOf(reply, "default_branch");
	return branch === "" ? err("the reply names no default branch") : ok(branch);
}

export function suspectsOf(
	runs: readonly Run[],
	defaultBranch: string,
): readonly Suspect[] {
	const pullsByTree = Map.groupBy(
		runs.filter((run) => run.event === "pull_request"),
		(run) => run.tree,
	);
	return runs.flatMap((run): readonly Suspect[] => {
		if (run.attempt > 1 && run.conclusion === "success")
			return [{ kind: "rerun", run }];
		const pulls =
			run.tree === undefined ? [] : (pullsByTree.get(run.tree) ?? []);
		return run.event === "push" &&
			run.branch === defaultBranch &&
			run.conclusion === "failure" &&
			pulls.length > 0
			? [{ kind: "push", run, pulls }]
			: [];
	});
}

const NOT_PASSED = ["failure", "timed_out", "cancelled"];

export function redJobs(jobs: readonly Job[]): readonly Job[] {
	const red = jobs.filter((job) => NOT_PASSED.includes(job.conclusion));
	return red.filter((job) => {
		const earlier = red.filter((other) => other.startedAt < job.startedAt);
		return (
			earlier.length === 0 ||
			earlier.some((other) => job.startedAt < other.completedAt)
		);
	});
}

export function shareWorkflow(left: Run, right: Run): boolean {
	return left.files.some((file) => right.files.includes(file));
}

function isSameJob(left: Job, right: Job, sharesFile: boolean): boolean {
	return left.name === right.name
		? left.workflow === right.workflow
		: sharesFile &&
				(left.name.endsWith(` / ${right.name}`) ||
					right.name.endsWith(` / ${left.name}`));
}

export function alsoPassed(
	red: readonly Job[],
	others: readonly Job[],
	sharesFile: boolean,
): readonly Job[] {
	return red.filter((job) =>
		others.some(
			(other) =>
				other.conclusion === "success" &&
				isSameJob(job, other, sharesFile) &&
				(job.redStep === undefined || other.passedSteps.includes(job.redStep)),
		),
	);
}

const RUNNER_EXIT = /^Process completed with exit code \d+\.?$/;
const TIME_LIMIT = /exceeded the maximum execution time/;
const NO_TEST_FILE =
	/^$|^\/|^\.github$|^node:|(?:^|\/)(?:node_modules|site-packages)\//;

function withoutShard(jobName: string): string {
	return jobName.replace(/\s*\(\d+(?:\/\d+)?\)$/, "");
}

function withoutNumbers(text: string): string {
	return text.replace(/\d+(?:\.\d+)?/g, "N");
}

export function causesOf(
	job: Job,
	annotations: readonly unknown[],
): readonly Cause[] {
	const failures = annotations.filter(
		(row) =>
			textOf(row, "annotation_level") === "failure" &&
			!RUNNER_EXIT.test(textOf(row, "message").trim()),
	);
	const late = failures.find((row) => TIME_LIMIT.test(textOf(row, "message")));
	if (job.conclusion === "cancelled" && late === undefined) return [];
	const tests = failures.flatMap((row): readonly Cause[] => {
		const path = textOf(row, "path");
		return NO_TEST_FILE.test(path)
			? []
			: [{ kind: "test", text: `${path}:${fieldOf(row, "start_line")}` }];
	});
	if (tests.length > 0) return tests;
	const name = [job.workflow, withoutShard(job.name)]
		.filter((part) => part !== "")
		.join(" / ");
	const step = job.failedStep;
	if (step !== undefined) return [{ kind: "step", text: `${name} > ${step}` }];
	const message =
		textOf(late ?? failures[0], "message")
			.trim()
			.split("\n")[0] ?? "";
	return [
		{
			kind: "step",
			text: `${name}: ${withoutNumbers(message) || "no failed step"}`,
		},
	];
}

export function sightingsOf(
	run: Run,
	attempt: number,
	causes: readonly Cause[],
): readonly Sighting[] {
	return causes.map((cause) => ({
		cause,
		runId: run.id,
		at: run.at,
		url: `${run.url}/attempts/${attempt}`,
	}));
}

function newest(sightings: readonly Sighting[]): Sighting | undefined {
	return sightings.toSorted(
		(a, b) => b.at.localeCompare(a.at) || b.url.localeCompare(a.url),
	)[0];
}

export function flakesOf(sightings: readonly Sighting[]): readonly Flake[] {
	const groups = Map.groupBy(
		sightings,
		({ cause }) => `${cause.kind} ${cause.text}`,
	);
	return [...groups.values()]
		.flatMap((group): readonly Flake[] => {
			const last = newest(group);
			return last === undefined
				? []
				: [
						{
							cause: last.cause,
							runs: new Set(group.map((sighting) => sighting.runId)).size,
							last,
						},
					];
		})
		.toSorted(
			(a, b) =>
				b.runs - a.runs ||
				b.last.at.localeCompare(a.last.at) ||
				a.cause.text.localeCompare(b.cause.text),
		);
}

const LONGEST_CAUSE = 200;

function shown(text: string): string {
	const line = oneLine(text);
	return line.length > LONGEST_CAUSE
		? `${line.slice(0, LONGEST_CAUSE - 1)}…`
		: line;
}

export function flakeLines(
	runs: readonly Run[],
	sightings: readonly Sighting[],
): readonly string[] {
	const flakes = flakesOf(sightings);
	const again = flakes.filter((flake) => flake.runs > 1).length;
	const flaky = new Set(sightings.map((sighting) => sighting.runId)).size;
	const since = runs
		.map((run) => run.at.slice(0, 10))
		.toSorted((a, b) => a.localeCompare(b))[0];
	return [
		`flakes: ${flaky} of ${runs.length} runs of ${oneLine(runs[0]?.repo || "this repo")} since ${oneLine(since ?? "never")} failed and passed on the same code`,
		...flakes.flatMap(({ cause, runs: count, last }) => [
			`${count > 1 ? `again ${count}x` : "once"} ${cause.kind} ${shown(cause.text)}`,
			`    last ${oneLine(`${last.at.slice(0, 10)} ${last.url}`)}`,
		]),
		again === 0
			? "ok: no check did this in 2 runs"
			: `again: ${again} did this in 2 runs or more. Each needs a fix or an issue before another rerun`,
	];
}
