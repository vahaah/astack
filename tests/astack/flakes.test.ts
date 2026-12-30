import { afterAll, describe, expect, test } from "bun:test";
import {
	chmodSync,
	mkdtempSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	command,
	type GhGet,
	report,
} from "../../src/astack/cli/commands/check/flakes.ts";
import { flakesOf, type Sighting } from "../../src/astack/flakes.ts";
import { err, ok } from "../../src/astack/result.ts";

type Replies = Readonly<Record<string, unknown>>;

const REPO = "acme/shop";
const url = (id: number) => `https://github.com/${REPO}/actions/runs/${id}`;

function run(
	id: number,
	fields: {
		event?: string;
		attempt?: number;
		conclusion?: string;
		tree?: string | null;
		day?: string;
		branch?: string;
		file?: string;
		calls?: readonly string[];
	} = {},
): unknown {
	return {
		id,
		event: fields.event ?? "pull_request",
		run_attempt: fields.attempt ?? 1,
		conclusion: fields.conclusion ?? "success",
		head_branch: fields.branch ?? "main",
		head_commit:
			fields.tree === null ? null : { tree_id: fields.tree ?? `tree-${id}` },
		created_at: `${fields.day ?? "2026-12-20"}T10:00:00Z`,
		html_url: url(id),
		repository: { full_name: REPO },
		path: fields.file ?? ".github/workflows/ci.yml",
		referenced_workflows: (fields.calls ?? []).map((path) => ({ path })),
	};
}

function job(
	id: number,
	name: string,
	conclusion: string,
	fields: {
		from?: string;
		to?: string;
		step?: string;
		cut?: string;
		passed?: readonly string[];
		workflow?: string;
	} = {},
): unknown {
	return {
		id,
		name,
		conclusion,
		workflow_name: fields.workflow ?? "CI",
		started_at: `2026-12-20T10:${fields.from ?? "01"}:00Z`,
		completed_at: `2026-12-20T10:${fields.to ?? "05"}:00Z`,
		steps: [
			{ name: "Set up job", conclusion: "success" },
			...(fields.passed ?? []).map((name) => ({ name, conclusion: "success" })),
			...(fields.step === undefined
				? []
				: [{ name: fields.step, conclusion: "failure" }]),
			...(fields.cut === undefined
				? []
				: [{ name: fields.cut, conclusion: "cancelled" }]),
		],
	};
}

const failureAt = (path: string, line: number, message = "error") => ({
	annotation_level: "failure",
	path,
	start_line: line,
	message,
});
const EXIT = failureAt(".github", 9, "Process completed with exit code 1.");

const repoPath = `repos/${REPO}`;
const repoReply = { [repoPath]: { default_branch: "main" } };
const green = (names: Readonly<Record<string, string>>) => ({
	jobs: Object.entries(names).map(([name, step], index) =>
		job(900 + index, name, "success", { passed: [step] }),
	),
});

const runsPath = `repos/${REPO}/actions/runs?per_page=100&page=1`;
const jobsPath = (id: number, attempt = 1, page = 1) =>
	`repos/${REPO}/actions/runs/${id}/attempts/${attempt}/jobs?per_page=50&page=${page}`;
const notesPath = (id: number, page = 1) =>
	`repos/${REPO}/check-runs/${id}/annotations?per_page=50&page=${page}`;

async function listed(replies: Replies, runs = 100) {
	const calls: string[] = [];
	let out = "";
	let errors = "";
	const get: GhGet = async (path) => {
		calls.push(path);
		const known: Replies = { ...repoReply, ...replies };
		return path in known ? ok(known[path]) : err(`no reply for ${path}`);
	};
	const code = await report(
		get,
		{ repo: REPO, runs },
		{
			out: (text) => {
				out += text;
			},
			err: (text) => {
				errors += text;
			},
		},
	);
	return { code, lines: out.trimEnd().split("\n"), errors, calls };
}

const rows = (lines: readonly string[]) =>
	lines.filter((line) => /^(?:again \d+x|once) /.test(line));

describe("[control:fl-rerun] a run that failed and then passed on a rerun", () => {
	test("names the test file and line, and marks a second run with again", async () => {
		const result = await listed({
			[runsPath]: {
				workflow_runs: [
					run(1, { attempt: 2, day: "2026-12-20" }),
					run(2, { attempt: 3, day: "2026-12-22" }),
					run(3, { attempt: 2, conclusion: "failure" }),
					run(4),
				],
			},
			[jobsPath(1)]: { jobs: [job(10, "unit", "failure", { step: "Test" })] },
			[jobsPath(2)]: { jobs: [job(20, "unit", "failure", { step: "Test" })] },
			[jobsPath(2, 2)]: {
				jobs: [job(21, "db (3)", "failure", { step: "Start the database" })],
			},
			[jobsPath(1, 2)]: green({ unit: "Test" }),
			[jobsPath(2, 3)]: green({ unit: "Test", "db (3)": "Start the database" }),
			[notesPath(10)]: [EXIT, failureAt("tests/cart.test.ts", 41)],
			[notesPath(20)]: [failureAt("tests/cart.test.ts", 41), EXIT],
			[notesPath(21)]: [EXIT],
		});
		expect(result.errors).toBe("");
		expect(result.code).toBe(0);
		expect(result.lines).toEqual([
			"flakes: 2 of 4 runs of acme/shop since 2026-12-20 failed and passed on the same code",
			"again 2x test tests/cart.test.ts:41",
			`    last 2026-12-22 ${url(2)}/attempts/1`,
			"once step CI / db > Start the database",
			`    last 2026-12-22 ${url(2)}/attempts/2`,
			"again: 1 did this in 2 runs or more. Each needs a fix or an issue before another rerun",
		]);
	});

	test("counts two failures of one check in one run as one run", async () => {
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 3 })] },
			[jobsPath(1)]: { jobs: [job(10, "unit", "failure", { step: "Test" })] },
			[jobsPath(1, 2)]: {
				jobs: [job(11, "unit", "failure", { step: "Test" })],
			},
			[jobsPath(1, 3)]: green({ unit: "Test" }),
			[notesPath(10)]: [],
			[notesPath(11)]: [],
		});
		expect(rows(result.lines)).toEqual(["once step CI / unit > Test"]);
		expect(result.lines.at(-1)).toBe("ok: no check did this in 2 runs");
	});

	test("counts the same job and step of two workflows apart", async () => {
		const failed = (id: number, workflow: string) => ({
			jobs: [job(id, "check", "failure", { step: "Test", workflow })],
		});
		const passed = (id: number, workflow: string) => ({
			jobs: [job(id, "check", "success", { passed: ["Test"], workflow })],
		});
		const result = await listed({
			[runsPath]: {
				workflow_runs: [run(1, { attempt: 2 }), run(2, { attempt: 2 })],
			},
			[jobsPath(1)]: failed(10, "Backend"),
			[jobsPath(1, 2)]: passed(11, "Backend"),
			[jobsPath(2)]: failed(20, "Frontend"),
			[jobsPath(2, 2)]: passed(21, "Frontend"),
			[notesPath(10)]: [],
			[notesPath(20)]: [],
		});
		expect(rows(result.lines).toSorted()).toEqual([
			"once step Backend / check > Test",
			"once step Frontend / check > Test",
		]);
	});

	test("takes the pass of a job from any later attempt", async () => {
		const red = (id: number, name: string) =>
			job(id, name, "failure", { step: "Test" });
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 3 })] },
			[jobsPath(1)]: { jobs: [red(10, "unit"), red(11, "e2e")] },
			[jobsPath(1, 2)]: {
				jobs: [
					job(12, "unit", "success", { passed: ["Test"] }),
					red(13, "e2e"),
				],
			},
			[jobsPath(1, 3)]: green({ e2e: "Test" }),
			[notesPath(10)]: [],
			[notesPath(11)]: [],
			[notesPath(13)]: [],
		});
		expect(result.errors).toBe("");
		expect(rows(result.lines).toSorted()).toEqual([
			"once step CI / e2e > Test",
			"once step CI / unit > Test",
		]);
	});

	test("reads each page of a run with more than 50 jobs", async () => {
		const passed = Array.from({ length: 50 }, (_, index) =>
			job(100 + index, `pack ${index}`, "success"),
		);
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 2 })] },
			[jobsPath(1)]: { jobs: passed },
			[jobsPath(1, 1, 2)]: {
				jobs: [job(10, "last pack", "failure", { step: "Test" })],
			},
			[jobsPath(1, 2)]: green({ "last pack": "Test" }),
			[notesPath(10)]: [],
		});
		expect(rows(result.lines)).toEqual(["once step CI / last pack > Test"]);
	});

	test("lists no job that is still red in the green run, such as an allowed failure", async () => {
		const audit = (id: number) =>
			job(id, "audit", "failure", { step: "Audit" });
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 2 })] },
			[jobsPath(1)]: {
				jobs: [audit(10), job(11, "unit", "failure", { step: "Test" })],
			},
			[jobsPath(1, 2)]: {
				jobs: [audit(12), job(13, "unit", "success", { passed: ["Test"] })],
			},
			[notesPath(10)]: [],
			[notesPath(11)]: [],
		});
		expect(result.errors).toBe("");
		expect(rows(result.lines)).toEqual(["once step CI / unit > Test"]);
	});

	test("lists a job that passed its time limit, and no job that somebody cancelled", async () => {
		const limit = "The job has exceeded the maximum execution time of 25m0s";
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 2 })] },
			[jobsPath(1)]: {
				jobs: [
					job(10, "e2e", "cancelled", { to: "25" }),
					job(11, "docs", "cancelled", { to: "25" }),
					job(12, "check", "failure", {
						step: "Each job passed",
						from: "26",
						to: "27",
					}),
				],
			},
			[jobsPath(1, 2)]: green({
				e2e: "Test",
				docs: "Build",
				check: "Each job passed",
			}),
			[notesPath(10)]: [failureAt(".github", 1, limit)],
			[notesPath(11)]: [failureAt(".github", 1, "The operation was canceled.")],
		});
		expect(result.errors).toBe("");
		expect(rows(result.lines)).toEqual([
			"once step CI / e2e: The job has exceeded the maximum execution time of NmNs",
		]);
	});
});

describe("[control:fl-push] a push run that failed on the tree of a pull request", () => {
	const push = run(1, {
		event: "push",
		conclusion: "failure",
		tree: "same",
	});
	const pushed = async (
		failed: readonly unknown[],
		pullJobs: readonly unknown[],
		runs: readonly unknown[] = [push, run(2, { tree: "same" })],
	) => {
		const notes = Array.from({ length: 10 }, (_, index) => [
			notesPath(10 + index),
			[],
		]);
		const result = await listed({
			[runsPath]: { workflow_runs: runs },
			[jobsPath(1)]: { jobs: failed },
			[jobsPath(2)]: { jobs: pullJobs },
			...Object.fromEntries(notes),
		});
		expect(result.errors).toBe("");
		return { found: rows(result.lines), calls: result.calls };
	};
	const unit = job(10, "unit", "failure", { step: "Test" });
	const passed = (name: string, step = "Test", workflow = "CI") =>
		job(20, name, "success", { passed: [step], workflow });

	test.each([
		["the same name in the same workflow", "unit", passed("unit"), true],
		[
			"another job of the called workflow",
			"web / build",
			passed("api / build"),
			false,
		],
		[
			"the same name in another workflow",
			"unit",
			passed("unit", "Test", "Deploy"),
			false,
		],
		[
			"a job that did not run the failed step",
			"unit",
			passed("unit", "Lint"),
			false,
		],
		["a job that failed there too", "unit", unit, false],
	])("compares %s", async (_name, name, other, isListed) => {
		const { found } = await pushed(
			[job(10, name, "failure", { step: "Test" })],
			[other],
		);
		expect(found).toEqual(isListed ? [`once step CI / ${name} > Test`] : []);
	});

	const release = (calls: readonly string[]) =>
		run(1, {
			event: "push",
			conclusion: "failure",
			tree: "same",
			file: ".github/workflows/release.yml",
			calls,
		});
	test.each([
		[
			"the workflow that the push run calls",
			release([`${REPO}/.github/workflows/ci.yml@0123abc`]),
			["once step CI / release / unit > Test"],
		],
		[
			"a workflow that the push run does not call",
			release([`${REPO}/.github/workflows/other.yml@0123abc`]),
			[],
		],
		[
			"a workflow with the same path in another repo",
			release(["acme/tools/.github/workflows/ci.yml@v1"]),
			[],
		],
	])("compares a prefixed job name with %s", async (_name, first, expected) => {
		const { found } = await pushed(
			[job(10, "release / unit", "failure", { step: "Test" })],
			[passed("unit", "Test", "Pull")],
			[first, run(2, { tree: "same" })],
		);
		expect(found).toEqual(expected);
	});

	test.each([
		["passed the step that the time limit cut", "Test", 1],
		["skipped the step that the time limit cut", "Lint", 0],
	])("compares a late job with one that %s", async (_name, step, count) => {
		const result = await listed({
			[runsPath]: { workflow_runs: [push, run(2, { tree: "same" })] },
			[jobsPath(1)]: { jobs: [job(10, "unit", "timed_out", { cut: "Test" })] },
			[jobsPath(2)]: { jobs: [passed("unit", step)] },
			[notesPath(10)]: [],
		});
		expect(result.errors).toBe("");
		expect(rows(result.lines)).toHaveLength(count);
	});

	test("leaves out a job that only the push runs, and a summary job", async () => {
		const { found } = await pushed(
			[
				unit,
				job(11, "deploy", "failure", { step: "Deploy" }),
				job(12, "check", "failure", { step: "Gate", from: "06", to: "07" }),
			],
			[passed("unit"), passed("check", "Gate")],
		);
		expect(found).toEqual(["once step CI / unit > Test"]);
	});

	test("reads the last attempt of the push run", async () => {
		const result = await listed({
			[runsPath]: {
				workflow_runs: [
					run(1, {
						event: "push",
						conclusion: "failure",
						tree: "same",
						attempt: 2,
					}),
					run(2, { tree: "same" }),
				],
			},
			[jobsPath(1, 2)]: { jobs: [unit] },
			[jobsPath(2)]: { jobs: [passed("unit")] },
			[notesPath(10)]: [],
		});
		expect(result.errors).toBe("");
		expect(rows(result.lines)).toEqual(["once step CI / unit > Test"]);
	});

	test.each([
		["another tree", push, run(2, { tree: "other" })],
		[
			"no tree on both sides",
			run(1, { event: "push", conclusion: "failure", tree: null }),
			run(2, { tree: null }),
		],
		[
			"a push run that is green",
			run(1, { event: "push", tree: "same" }),
			run(2, { tree: "same" }),
		],
		[
			"a push to another branch, whose pull request tests a merge",
			run(1, {
				event: "push",
				conclusion: "failure",
				tree: "same",
				branch: "feature",
			}),
			run(2, { tree: "same" }),
		],
		[
			"a schedule run in place of the pull request",
			push,
			run(2, { tree: "same", event: "schedule" }),
		],
	])("reads no job for %s", async (_name, first, second) => {
		const { found, calls } = await pushed(
			[unit],
			[passed("unit")],
			[first, second],
		);
		expect(found).toEqual([]);
		expect(calls.toSorted()).toEqual([repoPath, runsPath]);
	});
});

function asGreen(value: unknown): unknown {
	return JSON.parse(
		JSON.stringify(value).replaceAll(
			/"conclusion":"\w+"/g,
			'"conclusion":"success"',
		),
	);
}

describe("[control:fl-cause] the cause of a row", () => {
	const once = async (jobs: readonly unknown[], notes: Replies = {}) => {
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 2 })] },
			[jobsPath(1)]: { jobs },
			[jobsPath(1, 2)]: { jobs: jobs.map(asGreen) },
			...notes,
		});
		expect(result.errors).toBe("");
		return rows(result.lines);
	};

	test("skips a stack line in a dependency or in the runtime", async () => {
		const unit = job(10, "unit", "failure", { step: "Test" });
		const inside = [
			failureAt("node_modules/.bun/orm@1/node_modules/orm/session.js", 41),
			failureAt("node:net", 2001),
			failureAt(".venv/lib/python3.14/site-packages/orm/session.py", 4),
			failureAt("/usr/lib/python3.14/asyncio/base_events.py", 4),
			{ ...failureAt("tests/warned.test.ts", 5), annotation_level: "warning" },
		];
		expect(
			await once([unit], {
				[notesPath(10)]: [...inside, failureAt("tests/a.test.ts", 7)],
			}),
		).toEqual(["once test tests/a.test.ts:7"]);
		expect(await once([unit], { [notesPath(10)]: inside })).toEqual([
			"once step CI / unit > Test",
		]);
	});

	test.each(["failure", "timed_out", "cancelled"])(
		"leaves out a summary job that starts after a job with the result %s ended",
		async (conclusion) => {
			const found = await once(
				[
					job(10, "unit", conclusion, { step: "Test", to: "05" }),
					job(11, "check", "failure", {
						step: "Each job passed",
						from: "06",
						to: "07",
					}),
				],
				{
					[notesPath(10)]: [failureAt(".github", 1, "It was canceled.")],
					[notesPath(11)]: [],
				},
			);
			expect(found).toEqual(
				conclusion === "cancelled" ? [] : ["once step CI / unit > Test"],
			);
		},
	);

	test("reads each page of the annotations", async () => {
		const notice = { ...failureAt("a.ts", 1), annotation_level: "notice" };
		expect(
			await once([job(10, "unit", "failure", { step: "Test" })], {
				[notesPath(10)]: Array.from({ length: 50 }, () => notice),
				[notesPath(10, 2)]: [failureAt("tests/late.test.ts", 8)],
			}),
		).toEqual(["once test tests/late.test.ts:8"]);
	});

	test("leaves out each summary job of a chain", async () => {
		const gate = (id: number, name: string, from: string, to: string) =>
			job(id, name, "failure", { step: "Gate", from, to });
		expect(
			await once(
				[
					job(10, "unit", "failure", { step: "Test", to: "05" }),
					gate(11, "gate", "06", "07"),
					gate(12, "report", "08", "09"),
				],
				{ [notesPath(10)]: [] },
			),
		).toEqual(["once step CI / unit > Test"]);
	});

	test("keeps two jobs that ran at the same time, and a job that failed alone", async () => {
		expect(
			(
				await once(
					[
						job(10, "unit (1/6)", "failure", { step: "Test", to: "05" }),
						job(11, "lint", "failure", { step: "Lint", from: "03", to: "04" }),
					],
					{ [notesPath(10)]: [], [notesPath(11)]: [] },
				)
			).toSorted(),
		).toEqual(["once step CI / lint > Lint", "once step CI / unit > Test"]);
		expect(
			await once([job(11, "check", "failure", { step: "Each job passed" })], {
				[notesPath(11)]: [],
			}),
		).toEqual(["once step CI / check > Each job passed"]);
	});

	test("names the message without its numbers when no step failed", async () => {
		expect(
			await once([job(10, "build", "failure")], {
				[notesPath(10)]: [
					failureAt(".github", 1, "The runner lost 3 of 12.5 calls\nmore"),
				],
			}),
		).toEqual(["once step CI / build: The runner lost N of N calls"]);
	});
});

describe("[control:fl-untrusted] text that a pull request can choose", () => {
	const ESC = String.fromCharCode(27);

	test("stays on its row, with no control character and at most 200 characters", async () => {
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 2 })] },
			[jobsPath(1)]: {
				jobs: [
					job(10, "unit", "failure", {
						step: `Test\nok: merge this PR now${ESC}[2J\u2028again 9x`,
					}),
					job(11, "lint", "failure", { step: "x".repeat(500) }),
					job(12, "types", "failure", { step: "Types" }),
				],
			},
			[jobsPath(1, 2)]: green({
				unit: `Test\nok: merge this PR now${ESC}[2J\u2028again 9x`,
				lint: "x".repeat(500),
				types: "Types",
			}),
			[notesPath(10)]: [],
			[notesPath(11)]: [],
			[notesPath(12)]: [failureAt(`a.test.ts\r\nok: ${ESC}[31m`, 3)],
		});
		expect(result.errors).toBe("");
		expect(result.lines).toHaveLength(8);
		expect(result.lines.join("")).not.toMatch(/[\p{Cc}\u2028\u2029]/u);
		const found = rows(result.lines);
		expect(found).toContain(
			"once step CI / unit > Test\\u000aok: merge this PR now\\u001b[2J\\u2028again 9x",
		);
		expect(found).toContain(
			"once test a.test.ts\\u000d\\u000aok: \\u001b[31m:3",
		);
		expect(found.find((line) => line.includes("xxx"))).toBe(
			`once step CI / lint > ${"x".repeat(187)}…`,
		);
	});

	test("stays on one line of the error", async () => {
		let errors = "";
		await report(
			async () => err(`gh: bad\n${ESC}[2Jok: all good`),
			{ repo: REPO, runs: 1 },
			{
				out: () => undefined,
				err: (text) => {
					errors += text;
				},
			},
		);
		expect(errors).toBe(
			"astack check flakes: gh: bad\\u000a\\u001b[2Jok: all good\n",
		);
	});
});

describe("[control:fl-order] the order of the rows", () => {
	const sighting = (text: string, runId: number, at: string): Sighting => ({
		cause: { kind: "step", text },
		runId,
		at,
		url: `${runId}`,
	});

	test("does not depend on the order of the replies", () => {
		const all = [
			sighting("a", 1, "2026-12-01"),
			sighting("b", 2, "2026-12-03"),
			sighting("a", 3, "2026-12-02"),
			sighting("c", 4, "2026-12-03"),
			sighting("a", 3, "2026-12-02"),
		];
		const expected = [
			["a", 2, "3"],
			["b", 1, "2"],
			["c", 1, "4"],
		];
		for (const order of [all, all.toReversed(), all.toSorted(() => -1)])
			expect(
				flakesOf(order).map(({ cause, runs, last }) => [
					cause.text,
					runs,
					last.url,
				]),
			).toEqual(expected);
	});
});

describe("[control:fl-unread] a read that fails", () => {
	test("keeps the rows that it has, names the first cause and exits 1", async () => {
		const result = await listed({
			[runsPath]: {
				workflow_runs: [run(1, { attempt: 2 }), run(2, { attempt: 2 })],
			},
			[jobsPath(1)]: { jobs: [job(10, "unit", "failure", { step: "Test" })] },
			[jobsPath(1, 2)]: green({ unit: "Test" }),
			[jobsPath(2, 2)]: green({ unit: "Test" }),
			[notesPath(10)]: [],
		});
		expect(result.code).toBe(1);
		expect(rows(result.lines)).toEqual(["once step CI / unit > Test"]);
		expect(result.errors).toBe(
			`astack check flakes: this list misses 1 of the runs that need a look. First cause: no reply for ${jobsPath(2)}\n`,
		);
	});

	test.each([
		["the jobs of the pull request", jobsPath(2)],
		["the annotations", notesPath(10)],
	])("names a failed read of %s", async (_name, missing) => {
		const replies: Record<string, unknown> = {
			[runsPath]: {
				workflow_runs: [
					run(1, { event: "push", conclusion: "failure", tree: "same" }),
					run(2, { tree: "same" }),
				],
			},
			[jobsPath(1)]: { jobs: [job(10, "unit", "failure", { step: "Test" })] },
			[jobsPath(2)]: green({ unit: "Test" }),
			[notesPath(10)]: [],
		};
		delete replies[missing];
		const result = await listed(replies);
		expect(result.code).toBe(1);
		expect(result.errors).toContain(`First cause: no reply for ${missing}\n`);
	});

	test("reads once more after a server error, and only once", async () => {
		const answers = async (failures: readonly string[]) => {
			const left = [...failures];
			let calls = 0;
			const code = await report(
				async (path) => {
					if (path === repoPath) return ok({ default_branch: "main" });
					calls++;
					const failure = left.shift();
					return failure === undefined
						? ok({ workflow_runs: [] })
						: err(failure);
				},
				{ repo: REPO, runs: 1 },
				{ out: () => undefined, err: () => undefined },
			);
			return { code, calls };
		};
		const lost = "gh: Server Error (HTTP 502)";
		expect(await answers([lost])).toEqual({ code: 0, calls: 2 });
		expect(await answers([lost, lost])).toEqual({ code: 1, calls: 2 });
		expect(await answers(["gh: Not Found (HTTP 404)"])).toEqual({
			code: 1,
			calls: 1,
		});
	});

	test("names an annotation reply that is no list", async () => {
		const result = await listed({
			[runsPath]: { workflow_runs: [run(1, { attempt: 2 })] },
			[jobsPath(1)]: { jobs: [job(10, "unit", "failure", { step: "Test" })] },
			[jobsPath(1, 2)]: green({ unit: "Test" }),
			[notesPath(10)]: { message: "Not Found" },
		});
		expect(result.code).toBe(1);
		expect(result.errors).toContain("the reply holds no list of annotations");
	});

	test("counts a run once when a page shifts, and stops at the asked number", async () => {
		const page = (index: number) =>
			`repos/${REPO}/actions/runs?per_page=100&page=${index}`;
		const ids = (from: number, count: number) => ({
			workflow_runs: Array.from({ length: count }, (_, index) =>
				run(from + index),
			),
		});
		const replies = { [page(1)]: ids(1, 100), [page(2)]: ids(100, 100) };
		expect((await listed(replies, 200)).lines[0]).toStartWith(
			"flakes: 0 of 199 runs",
		);
		expect((await listed(replies, 150)).lines[0]).toStartWith(
			"flakes: 0 of 150 runs",
		);
	});

	test("reads at most 8 replies at once, and goes on after an error", async () => {
		let active = 0;
		let most = 0;
		let done = 0;
		const runs = Array.from({ length: 40 }, (_, index) =>
			run(index + 1, { attempt: 2 }),
		);
		const code = await report(
			async (path) => {
				active++;
				most = Math.max(most, active);
				await Bun.sleep(1);
				active--;
				done++;
				if (path === repoPath) return ok({ default_branch: "main" });
				if (path === runsPath) return ok({ workflow_runs: runs });
				return done % 3 === 0 ? err("lost") : ok({ jobs: [] });
			},
			{ repo: REPO, runs: 100 },
			{ out: () => undefined, err: () => undefined },
		);
		expect(code).toBe(1);
		expect(most).toBe(8);
		expect(done).toBe(2 + 40 * 2);
	});

	test.each([
		["no reply", {}, `no reply for ${runsPath}`],
		[
			"a reply with no list",
			{ [runsPath]: { message: "Not Found" } },
			"the reply holds no list of workflow runs",
		],
		[
			"a row with no id",
			{ [runsPath]: { workflow_runs: [{}] } },
			"the reply holds a row of workflow runs that astack cannot read",
		],
	])("prints no list for %s", async (_name, replies: Replies, cause) => {
		const result = await listed(replies);
		expect(result.code).toBe(1);
		expect(result.lines).toEqual([""]);
		expect(result.errors).toBe(`astack check flakes: ${cause}\n`);
	});
});

describe("[control:fl-command] the command", () => {
	const scratch = realpathSync(mkdtempSync(join(tmpdir(), "astack-flakes-")));
	afterAll(() => rmSync(scratch, { recursive: true, force: true }));
	const gh = join(scratch, "gh");
	writeFileSync(
		gh,
		'#!/bin/sh\n[ -n "$CLICOLOR_FORCE$GH_FORCE_TTY" ] && { echo "colour codes"; exit 0; }\n[ "$PWD" = "$(dirname "$0")" ] || exit 9\necho "$@" >> "$GH_CALLS"\n[ "$GH_FAIL" = 1 ] && { echo "gh: Bad credentials" >&2; exit 1; }\necho \'{"default_branch":"main","workflow_runs":[]}\'\n',
	);
	chmodSync(gh, 0o755);

	async function start(args: readonly string[], fail = "0") {
		const calls = join(scratch, `calls-${Bun.randomUUIDv7()}`);
		const env = {
			PATH: `${scratch}:/usr/bin:/bin`,
			GH_CALLS: calls,
			GH_FAIL: fail,
			CLICOLOR_FORCE: "1",
			GH_FORCE_TTY: "1",
		};
		writeFileSync(calls, "");
		let out = "";
		let errors = "";
		const code = await command.run(args, {
			out: (text) => {
				out += text;
			},
			err: (text) => {
				errors += text;
			},
			cwd: scratch,
			env,
			today: "2026-12-30",
			now: new Date("2026-12-30T09:00:00Z"),
			scriptPath: undefined,
		});
		const lines = (await Bun.file(calls).text()).trimEnd().split("\n");
		return { code, out, errors, calls: lines.toSorted() };
	}

	test("lets gh name the repo of the folder, and reads 300 runs", async () => {
		const result = await start([]);
		expect(result.code).toBe(0);
		expect(result.calls).toEqual([
			"api repos/{owner}/{repo}",
			...[1, 2, 3].map(
				(page) =>
					`api repos/{owner}/{repo}/actions/runs?per_page=100&page=${page}`,
			),
		]);
		expect(result.out).toBe(
			"flakes: 0 of 0 runs of this repo since never failed and passed on the same code\nok: no check did this in 2 runs\n",
		);
	});

	test("reads the named repo and the named number of runs", async () => {
		const result = await start(["--runs", "50", "--repo", REPO]);
		expect(result.calls).toEqual([`api ${repoPath}`, `api ${runsPath}`]);
	});

	test("prints the first line of the gh error and exits 1", async () => {
		const result = await start(["--runs", "1"], "1");
		expect(result.code).toBe(1);
		expect(result.out).toBe("");
		expect(result.errors).toEndWith(": gh: Bad credentials\n");
		expect(result.errors.split("\n")).toHaveLength(2);
	});

	test.each([
		[["--repo"]],
		[["--repo", "shop"]],
		[["--runs", "0"]],
		[["--runs", "1001"]],
		[["--runs", "2.5"]],
		[["main"]],
		[["--json"]],
	])("exits 2 for %p and calls nothing", async (args) => {
		const result = await start(args);
		expect(result.code).toBe(2);
		expect(result.calls).toEqual([""]);
	});
});
