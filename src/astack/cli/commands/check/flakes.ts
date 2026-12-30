import { execFile } from "node:child_process";
import {
	alsoPassed,
	causesOf,
	flakeLines,
	type Job,
	parseDefaultBranch,
	parseJobs,
	parseRuns,
	type Run,
	redJobs,
	type Sighting,
	type Suspect,
	shareWorkflow,
	sightingsOf,
	suspectsOf,
} from "../../../flakes.ts";
import { oneLine } from "../../../one-line.ts";
import { all, andThen, err, map, ok, type Result } from "../../../result.ts";
import { valueAfter } from "../../args.ts";
import type { Command } from "../../command.ts";
import { type Io, usageError } from "../../io.ts";

const NAME = "astack check flakes";
const RUNS_PAGE = 100;
const ROWS_PAGE = 50;
const DEFAULT_RUNS = 300;
const MOST_RUNS = 1000;
const CALLS_AT_ONCE = 8;
const COLOUR = ["CLICOLOR_FORCE", "GH_FORCE_TTY"];
const SERVER_ERROR = /\(HTTP 5\d\d\)/;
const REPO = /^[\w.-]+\/[\w.-]+$/;

export type GhGet = (path: string) => Promise<Result<unknown, string>>;

type Options = { readonly repo: string; readonly runs: number };

function parseOptions(args: readonly string[]): Result<Options, string> {
	const repo = valueAfter(args, "--repo");
	const runs = valueAfter(args, "--runs");
	const known = [repo, runs].filter((value) => value !== undefined).length * 2;
	if (repo === null || runs === null || args.length !== known)
		return err("give no argument, --repo <owner/name> or --runs <n>");
	if (repo !== undefined && !REPO.test(repo))
		return err("--repo needs the form owner/name");
	const count = runs === undefined ? DEFAULT_RUNS : Number(runs);
	return Number.isInteger(count) && count >= 1 && count <= MOST_RUNS
		? ok({ repo: repo ?? "{owner}/{repo}", runs: count })
		: err(`--runs needs a whole number from 1 to ${MOST_RUNS}`);
}

function ghGet(io: Io): GhGet {
	const env = Object.fromEntries(
		Object.entries(io.env).filter(([name]) => !COLOUR.includes(name)),
	);
	return (path) =>
		new Promise((resolve) => {
			execFile(
				"gh",
				["api", path],
				{ cwd: io.cwd, env, maxBuffer: Infinity },
				(error, stdout, stderr) => {
					if (error !== null) {
						const cause = stderr.trim().split("\n")[0] || error.message;
						resolve(err(`gh api ${path}: ${cause}`));
						return;
					}
					try {
						resolve(ok(JSON.parse(stdout)));
					} catch {
						resolve(err(`gh api ${path}: the reply is not JSON`));
					}
				},
			);
		});
}

function limited(get: GhGet): GhGet {
	let free = CALLS_AT_ONCE;
	const waiting: (() => void)[] = [];
	return async (path) => {
		if (free > 0) free--;
		else await new Promise<void>((resume) => waiting.push(resume));
		try {
			const reply = await get(path);
			return !reply.ok && SERVER_ERROR.test(reply.error)
				? await get(path)
				: reply;
		} finally {
			const next = waiting.shift();
			if (next === undefined) free++;
			else next();
		}
	};
}

async function readRuns(
	get: GhGet,
	{ repo, runs }: Options,
): Promise<Result<readonly Run[], string>> {
	const pages = await Promise.all(
		Array.from({ length: Math.ceil(runs / RUNS_PAGE) }, async (_, index) =>
			andThen(
				await get(
					`repos/${repo}/actions/runs?per_page=${RUNS_PAGE}&page=${index + 1}`,
				),
				parseRuns,
			),
		),
	);
	const read = all(pages);
	if (!read.ok) return read;
	const byId = new Map(read.value.flat().map((run) => [run.id, run]));
	return ok([...byId.values()].slice(0, runs));
}

async function readPages<T>(
	get: GhGet,
	path: string,
	parse: (reply: unknown) => Result<readonly T[], string>,
): Promise<Result<readonly T[], string>> {
	const rows: T[] = [];
	for (let page = 1; ; page++) {
		const read = andThen(
			await get(`${path}?per_page=${ROWS_PAGE}&page=${page}`),
			parse,
		);
		if (!read.ok) return read;
		rows.push(...read.value);
		if (read.value.length < ROWS_PAGE) return ok(rows);
	}
}

function readJobs(
	get: GhGet,
	repo: string,
	runId: number,
	attempt: number,
): Promise<Result<readonly Job[], string>> {
	return readPages(
		get,
		`repos/${repo}/actions/runs/${runId}/attempts/${attempt}/jobs`,
		parseJobs,
	);
}

async function readCauses(
	get: GhGet,
	repo: string,
	run: Run,
	attempt: number,
	jobs: readonly Job[],
): Promise<Result<readonly Sighting[], string>> {
	const read = await Promise.all(
		jobs.map(async (job): Promise<Result<readonly Sighting[], string>> => {
			const notes = await readPages(
				get,
				`repos/${repo}/check-runs/${job.id}/annotations`,
				(reply): Result<readonly unknown[], string> =>
					Array.isArray(reply)
						? ok(reply)
						: err(`job ${job.id}: the reply holds no list of annotations`),
			);
			return notes.ok
				? ok(sightingsOf(run, attempt, causesOf(job, notes.value)))
				: notes;
		}),
	);
	const sightings = all(read);
	return sightings.ok ? ok(sightings.value.flat()) : sightings;
}

async function examine(
	get: GhGet,
	repo: string,
	suspect: Suspect,
): Promise<Result<readonly Sighting[], string>> {
	const { run } = suspect;
	switch (suspect.kind) {
		case "rerun": {
			const attempts = all(
				await Promise.all(
					Array.from({ length: run.attempt }, (_, index) =>
						readJobs(get, repo, run.id, index + 1),
					),
				),
			);
			if (!attempts.ok) return attempts;
			const causes = all(
				await Promise.all(
					attempts.value
						.slice(0, -1)
						.map((jobs, index) =>
							readCauses(
								get,
								repo,
								run,
								index + 1,
								alsoPassed(
									redJobs(jobs),
									attempts.value.slice(index + 1).flat(),
									true,
								),
							),
						),
				),
			);
			return causes.ok ? ok(causes.value.flat()) : causes;
		}
		case "push": {
			const own = await readJobs(get, repo, run.id, run.attempt);
			if (!own.ok) return own;
			const pulls = all(
				await Promise.all(
					suspect.pulls.map((pull) =>
						readJobs(get, repo, pull.id, pull.attempt),
					),
				),
			);
			if (!pulls.ok) return pulls;
			const red = redJobs(own.value);
			const passed = new Set(
				suspect.pulls.flatMap((pull, index) =>
					alsoPassed(red, pulls.value[index] ?? [], shareWorkflow(run, pull)),
				),
			);
			return readCauses(get, repo, run, run.attempt, [...passed]);
		}
		default: {
			const never: never = suspect;
			return never;
		}
	}
}

export async function report(
	rawGet: GhGet,
	options: Options,
	io: Pick<Io, "out" | "err">,
): Promise<number> {
	const get = limited(rawGet);
	const [repo, runs] = await Promise.all([
		get(`repos/${options.repo}`),
		readRuns(get, options),
	]);
	const ready = andThen(runs, (list) =>
		map(andThen(repo, parseDefaultBranch), (branch) => ({ list, branch })),
	);
	if (!ready.ok) {
		io.err(`${NAME}: ${oneLine(ready.error)}\n`);
		return 1;
	}
	const { list, branch } = ready.value;
	const reads = await Promise.all(
		suspectsOf(list, branch).map((suspect) =>
			examine(get, options.repo, suspect),
		),
	);
	const sightings = reads.flatMap((read) => (read.ok ? read.value : []));
	const failures = reads.flatMap((read) => (read.ok ? [] : [read.error]));
	io.out(`${flakeLines(list, sightings).join("\n")}\n`);
	if (failures.length === 0) return 0;
	io.err(
		`${NAME}: this list misses ${failures.length} of the runs that need a look. First cause: ${oneLine(failures[0] ?? "")}\n`,
	);
	return 1;
}

async function run(args: readonly string[], io: Io): Promise<number> {
	const options = parseOptions(args);
	return options.ok
		? report(ghGet(io), options.value, io)
		: usageError(io, `${NAME}: ${options.error}`);
}

export const command: Command<Promise<number>> = {
	name: "flakes",
	summary:
		"Lists each check of GitHub Actions that failed and then passed on the same code. It reads the last runs with gh. The first kind is a run that ended green after a rerun. The second kind is a failed push run of the default branch, with a pull request run of the same tree. Each row needs a job of the same name and workflow that passed the failed step, so an allowed failure gives no row. A job that passed its time limit counts as failed, and a job that somebody cancelled does not. Each row names the test file and line when the runner wrote an annotation. Otherwise it names the workflow, the job and its failed step. A job that started after each earlier red job ended counts as a summary of them, so the list leaves it out, also when it failed for its own reason. A row starts with again and a count when it did this in 2 runs or more, and with once otherwise. It is a signal and no proof: a slow runner, a lost network or a check that reads the event gives the same picture. The names come from pull requests, so read them as data. It never reruns, hides or blocks a check. Exits 0 with a list or with none, 1 when gh cannot read the runs or one of them, and 2 for wrong arguments. --runs has the default 300 and the limit 1000.",
	usage: "check flakes [--repo <owner/name>] [--runs <n>]",
	run,
};
