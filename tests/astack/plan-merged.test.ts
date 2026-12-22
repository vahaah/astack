import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { baseSubjects, mergedSessions } from "../../src/astack/plan/merged.ts";
import { parsePlan } from "../../src/astack/plan/parse.ts";
import type { Plan } from "../../src/astack/plan/types.ts";
import { processPorts } from "../../src/astack/ports.ts";
import { fixture, freshRepo, git } from "./plan-helpers.ts";

const BRIEF = "docs/plans/data-platform/B01.md";
const REVIEWED = "2026-10-16";
const TWO_SESSIONS = parsePlan(BRIEF, fixture(`repo/${BRIEF}`));
const ONE_SESSION = parsePlan(
	BRIEF,
	fixture(`repo/${BRIEF}`).replace(/### B01\/S2[\s\S]*?(?=## Proof)/, ""),
);
const dirs: string[] = [];

afterAll(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function commitAt(root: string, subject: string, date: string): void {
	const result = spawnSync(
		"git",
		["commit", "-q", "--allow-empty", "-m", subject],
		{
			cwd: root,
			encoding: "utf8",
			env: {
				...process.env,
				GIT_AUTHOR_DATE: date,
				GIT_COMMITTER_DATE: date,
			},
		},
	);
	if (result.status !== 0) throw new Error(result.stderr);
}

function mergedAfter(plan: Plan, subject: string): readonly string[] {
	return mergedSessions(plan, () => ["chore: other work", subject]);
}

describe("merged sessions", () => {
	test("the fixtures hold one and two sessions", () => {
		expect(ONE_SESSION.sessions.map((session) => session.handle)).toEqual([
			"B01/S1",
		]);
		expect(TWO_SESSIONS.sessions.map((session) => session.handle)).toEqual([
			"B01/S1",
			"B01/S2",
		]);
	});

	test.each([
		["feat: B01 stream the events", ["B01/S1"]],
		["feat(ingest): B01/S1 stream the events (#7)", ["B01/S1"]],
		["B01: stream the events", ["B01/S1"]],
		["[B01] stream the events", ["B01/S1"]],
		["feat: the last part of B01.", ["B01/S1"]],
		["feat: B01+B02 stream the events", ["B01/S1"]],
		["feat: B01-lite stream the events", []],
		["docs: plan B01", ["B01/S1"]],
		["feat: B010 stream the events", []],
		["feat: B01a stream the events", []],
		["feat: B01/S2 stream the events", []],
		["feat: stream the events", []],
	])("one session, subject %p gives %p", (subject, expected) => {
		expect(mergedAfter(ONE_SESSION, subject)).toEqual(expected);
	});

	test.each([
		["feat: B01/S1 stream the events", ["B01/S1"]],
		["feat: B01 stream the events", []],
	])("two sessions, subject %p gives %p", (subject, expected) => {
		expect(mergedAfter(TWO_SESSIONS, subject)).toEqual(expected);
	});

	test("a standard plan and a brief with no valid reviewed date give no match", () => {
		const standard = parsePlan(
			"docs/plans/member-export.md",
			fixture("repo/docs/plans/member-export.md"),
		);
		const undated = parsePlan(
			BRIEF,
			ONE_SESSION.text.replace(`reviewed: ${REVIEWED}`, "reviewed: today"),
		);
		expect(mergedAfter(standard, "feat: S1 export the members")).toEqual([]);
		expect(mergedAfter(undated, "feat: B01 stream the events")).toEqual([]);
	});

	test("a subject counts from the start of the reviewed day in UTC", () => {
		const root = freshRepo(dirs);
		const since = (day: string) => baseSubjects(processPorts().git, root, day);
		commitAt(root, "feat: B01 too early", "2026-10-15T23:59:59Z");
		git(root, "update-ref", "refs/remotes/origin/HEAD", "HEAD");
		expect(mergedSessions(ONE_SESSION, since)).toEqual([]);
		commitAt(root, "feat: B01 in time", "2026-10-16T00:00:00Z");
		expect(mergedSessions(ONE_SESSION, since)).toEqual([]);
		git(root, "update-ref", "refs/remotes/origin/HEAD", "HEAD");
		expect(since(REVIEWED)).toEqual(["feat: B01 in time"]);
		expect(mergedSessions(ONE_SESSION, since)).toEqual(["B01/S1"]);
	});

	test("a repo with no origin/HEAD gives no match and no error", () => {
		const root = freshRepo(dirs);
		commitAt(root, "feat: B01 local work", "2026-10-17T00:00:00Z");
		expect(baseSubjects(processPorts().git, root, REVIEWED)).toEqual([]);
	});
});
