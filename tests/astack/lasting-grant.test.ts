import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import fc from "fast-check";
import { mergeGrantIn } from "../../src/astack/pr/grant.ts";
import {
	grantStore,
	loadLasting,
	saveLasting,
} from "../../src/astack/pr/grant-store.ts";
import {
	coversWake,
	endLasting,
	GRANT_HOURS,
	type LastingGrant,
	NO_LASTING,
	nextLasting,
	type OwnerPrompt,
	refusal,
	type WakeMerge,
	wantsBranchPr,
} from "../../src/astack/pr/lasting-grant.ts";

const HOUR = 3_600_000;
const START = Date.parse("2026-12-22T12:00:00Z");

function say(text: string, more: Partial<OwnerPrompt> = {}): OwnerPrompt {
	return {
		text,
		grant: mergeGrantIn(text),
		message: "second",
		repo: "o/r",
		branchPr: undefined,
		readBefore: true,
		fullStop: false,
		now: START + HOUR,
		...more,
	};
}

const HELD: LastingGrant = {
	message: "first",
	repo: "o/r",
	prs: [{ number: 12, since: START }],
	ended: [],
};

function wake(more: Partial<WakeMerge> = {}): WakeMerge {
	return {
		number: 12,
		repo: "o/r",
		woken: true,
		newest: HELD.message,
		now: START + HOUR,
		life: { createdAt: START - HOUR, closedOrReopenedAt: undefined },
		...more,
	};
}

const numbers = (grant: LastingGrant) => grant.prs.map(({ number }) => number);

describe("[control:sg-lasting-grant] nextLasting", () => {
	test.each([
		["merge #12 when green", [12]],
		["Merge #12, #13 and #14.", [12, 13, 14]],
		["merge https://github.com/O/R/pull/12 when green", [12]],
		["Merge #12 after CI passes", [12]],
		["Can you merge #12 when green?", [12]],
		["Agree, continue and merge #12 when green", [12]],
		["When CI is green, merge #12", [12]],
		["Agree. Merge #12 when green, and release it.", [12]],
		["merge PR 12 and PR 13 once CI is green", [12, 13]],
		["merge 12 13 14", [12, 13, 14]],
		["merge #12 and publish 0.6.1", [12]],
		["merge #12 when green and release", [12]],
		["merge #12 only when green", [12]],
		["merge #12 after all checks pass", [12]],
		["merge #12 when it's green please", [12]],
		["merge #12 as soon as CI passes", [12]],
	])("%p gives a lasting grant", (text, expected) => {
		expect(numbers(nextLasting(NO_LASTING, say(text)))).toEqual(expected);
	});

	test.each([
		"Agree",
		"full send",
		"merge when green",
		"merge #12, but wait for the release",
		"Merge #12. Actually, leave it to me.",
		"merge https://github.com/x/y/pull/12 when green",
		"merge https://example.com/o/r/pull/12 when green",
		"merge #12 in x/y",
		"did you merge #12?",
		"merge #12?",
		"does CI run again after you merge #12?",
		"I'll merge #12",
		"update merge guard tests for #12",
		"merge #12 when the client says so",
		"merge #12 checks into one job",
		"merge 2 PRs",
		"When the client confirms, merge #12",
		"Once the backend is deployed, merge #12",
		"If QA is happy, merge #12 when green",
		"after tests pass on my phone, merge #12",
		"On Monday, merge #12",
		"backend: merge #12 when green",
		"Fix the lint error, then merge #12 when green",
		"merge #12 (after the client confirms)",
		"merge #12 when green\n> the client must confirm",
		"merge #12 when green\n```\nclient must confirm\n```",
		"merge #12 and https://github.com/x/y/pull/13",
		"merge #12 when green\n~~~\nthe client must confirm\n~~~",
		"merge #12\n~~~ if the client agrees",
		"~~merge #12~~",
		"merge ~~#12~~ now",
		"merge #12 <!-- if the client agrees -->",
		"merge #12, 50%",
		"merge #12 and release the lock",
		"merge #12 in the other repo",
		"merge #12. Подожди",
	])("%p gives no lasting grant", (text) => {
		expect(numbers(nextLasting(NO_LASTING, say(text)))).toEqual([]);
	});

	test("a session with no origin gets no lasting grant", () => {
		const next = nextLasting(NO_LASTING, say("merge #12", { repo: undefined }));
		expect(numbers(next)).toEqual([]);
	});

	test.each([
		"what is the status?",
		"why did you merge #13?",
		"Agree",
		"Thanks. Fix the lint error too.",
		"is #12 green?",
		"release 0.6.1",
		"you can use the phone for testing",
		"fix the review comments",
		"what’s next – anything open?",
	])("%p keeps the grant and its start time", (text) => {
		expect(nextLasting(HELD, say(text))).toEqual({
			...HELD,
			message: "second",
		});
	});

	test.each([
		"wait",
		"Hold on",
		"WAIT!",
		"pausing here",
		"stop",
		"cancel that",
		"revert it",
		"later",
		"leave it",
		"tests first",
		"I look before",
		"until tomorrow",
		"do #13 instead",
		"actually, change the title",
		"after lunch",
		"I do it myself",
		"skip it",
		"all except #12",
		"no",
		"not yet",
		"do not merge yet",
		"don’t",
		"it isn't ready",
		"nothing more",
		"only #13",
		"the merge is mine",
		"nevermind",
		"nvm",
		"never mind",
		"hang on",
		"scratch that",
		"drop it",
		"forget it",
		"I changed my mind",
		"close #12",
		"keep #12 open",
		"convert #12 to draft",
		"#12 needs one more change",
		"PR 12 is odd",
		"https://github.com/o/r/pull/12 is odd",
		"sorry, I meant #13",
		"I withdraw my approval",
		"revoke the grant",
		"disregard my merge order",
		"ask me when #12 is green",
		"Let me review #12",
		"I want to review it",
		"we will test it on the phone",
		"it is broken",
		"I'm reviewing it now",
		"I am testing it on my phone",
		"I'm checking the diff",
		"reviewing now",
		"let me try it",
		"let me see it",
		"I want to see it",
		"let me run it locally",
		"let me think about it",
		"I'll handle it",
		"I will do it",
		"keep the PR open",
		"too early",
		"let me read it",
		"my own review comes tonight",
		"give me a minute",
		"PR#12 breaks login",
		"PR12 breaks login",
		"PR-12 is odd",
		"#12's title is bad",
		"o/r#12 is odd",
		"#12/#13 are odd",
		"https://github.com/o/r/pull/12/files has a bug",
		"https://github.com/o/r/pull/12#discussion_r1 is odd",
		"roll it back",
		"hands off",
		"update merge guard tests",
		"подожди",
		"🛑",
		"",
		"  ",
	])("%p ends the grant and records the hold", (text) => {
		expect(nextLasting(HELD, say(text))).toEqual({
			message: "second",
			repo: "o/r",
			prs: [],
			ended: [{ number: 12, cause: "hold" }],
		});
	});

	test("a new grant adds its PR, and each PR keeps its own start time", () => {
		const next = nextLasting(HELD, say("merge #13 when green"));
		expect(next.prs).toEqual([
			{ number: 12, since: START },
			{ number: 13, since: START + HOUR },
		]);
		expect(nextLasting(next, say("merge #12", { now: START + 9 })).prs).toEqual(
			[
				{ number: 13, since: START + HOUR },
				{ number: 12, since: START + 9 },
			],
		);
	});

	const HOLDS =
		"actually after back before except first instead later leave meant mind minute moment myself neither nevermind none nope nor nothing nvm off only rather till tomorrow unless until waiting holding hanging pausing stopped canceled reverting aborted halt freeze delay postponed defer undo skipping closing dropping scrap scratch forget forgot withdraw withdrew revoked disregard ignore draft rollback rethink reconsider redesign rework broken blocked wrong mistake doubt unsure";
	test.each(HOLDS.split(" "))("the word %p ends the grant", (word) => {
		expect(numbers(nextLasting(HELD, say(`so ${word} ok`)))).toEqual([]);
	});

	test.each([
		"I will merge #12 by hand. merge #13 when green",
		"close #12 and merge #13 when green",
		"#12 needs a redesign. merge #13 when green",
		"#12 is odd, merge #13 when green",
	])("%p takes #12 back", (text) => {
		expect(numbers(nextLasting(HELD, say(text)))).not.toContain(12);
	});

	test("a statement about one held PR keeps the other one", () => {
		const both = nextLasting(HELD, say("merge #13 when green"));
		expect(numbers(nextLasting(both, say("#12 is odd")))).toEqual([13]);
	});

	test.each([
		"#13 looks good, merge when green",
		"merge these when green:\n- #12\n- #13",
		"merge PR13 when green",
		"merge backend#13 when green",
		"merge the login PR when green",
		"The login PR is good. Merge when green.",
		"merge the other PR when green",
		"The login pull request is good. Merge when green.",
		"Open a pull request for the docs, then merge it",
		"When the client confirms, merge it",
		"did you merge it?",
		"merge it?",
		"will it merge?",
		"does CI run again on merge?",
		"update merge guard tests",
		"document merge behaviour in the README",
		"merge the duplicate rows",
		"merge these functions",
	])("%p gives the PR of the branch no lasting grant", (text) => {
		expect(wantsBranchPr(say(text))).toBe(false);
		expect(
			numbers(nextLasting(NO_LASTING, say(text, { branchPr: 77 }))),
		).toEqual([]);
	});

	test.each([
		"Agree, continue and merge when green",
		"go merge",
		"merge this PR when CI passes",
		"can you merge it when green?",
	])("%p asks for the PR of the branch", (text) => {
		expect(wantsBranchPr(say(text))).toBe(true);
	});

	test("a new grant for an ended PR drops its old cause", () => {
		const held = nextLasting(HELD, say("wait"));
		expect(nextLasting(held, say("merge #12")).ended).toEqual([]);
	});

	test("a message that no hook read ends the grant, also when this message is harmless", () => {
		const next = nextLasting(
			HELD,
			say("what is the status?", { readBefore: false }),
		);
		expect(next.prs).toEqual([]);
		expect(next.ended).toEqual([{ number: 12, cause: "unread" }]);
	});

	test("the full-stop run and another repo end the grant", () => {
		expect(nextLasting(HELD, say("x", { fullStop: true })).ended).toEqual([
			{ number: 12, cause: "hold" },
		]);
		const moved = nextLasting(HELD, say("merge #13", { repo: "o/other" }));
		expect(moved.repo).toBe("o/other");
		expect(numbers(moved)).toEqual([13]);
	});

	test("only a merge word with no number asks for the PR of the branch", () => {
		const wants = (text: string) => wantsBranchPr(say(text));
		expect(wants("merge when green")).toBe(true);
		expect(wants("merge it")).toBe(true);
		expect(wants("merge #12 when green")).toBe(false);
		expect(wants("full send")).toBe(false);
		expect(wants("merge it, but wait for the release")).toBe(false);
		expect(wants("what is the status?")).toBe(false);
		expect(
			numbers(
				nextLasting(NO_LASTING, say("merge when green", { branchPr: 12 })),
			),
		).toEqual([12]);
	});

	test("a machine message in the turn of the owner ends the grant", () => {
		expect(endLasting(HELD, "machine")).toEqual({
			...HELD,
			prs: [],
			ended: [{ number: 12, cause: "machine" }],
		});
	});
});

describe("[control:lasting-grant-ends] coversWake", () => {
	const last = GRANT_HOURS * HOUR;
	test.each([
		["the named PR", {}, undefined],
		["the last moment", { now: START + last - 1 }, undefined],
		["24 hours", { now: START + last }, "expired"],
		["a clock before the start", { now: START - 1 }, "expired"],
		["another PR", { number: 13 }, "none"],
		["a relay or a failed read", { woken: false }, "elsewhere"],
		["another repo", { repo: "o/other" }, "none"],
		["no repo", { repo: undefined }, "none"],
		["the repo in another case", { repo: "O/R" }, undefined],
		["an unread owner message", { newest: "third" }, "unread"],
		["no owner message", { newest: undefined }, "unread"],
		["no PR times", { life: undefined }, "unknown"],
		[
			"a reopen after the grant",
			{ life: { createdAt: 0, closedOrReopenedAt: START } },
			"reopened",
		],
		[
			"a reopen before the grant",
			{ life: { createdAt: 0, closedOrReopenedAt: START - 1 } },
			undefined,
		],
		[
			"a PR that is newer than the grant",
			{ life: { createdAt: START + 1, closedOrReopenedAt: undefined } },
			"newer",
		],
	] as const)("%s", (_, more, expected) => {
		expect(refusal(HELD, wake(more))).toBe(expected);
		expect(coversWake(HELD, wake(more))).toBe(expected === undefined);
	});

	test("the refusal names the cause of an ended grant", () => {
		const ended = nextLasting(HELD, say("wait"));
		expect(refusal(ended, wake({ newest: "second" }))).toBe("hold");
	});

	test("no message after a hold gives the grant back without a new grant", () => {
		const harmless = fc.constantFrom(
			"what is the status?",
			"Agree",
			"thanks",
			"wait",
			"why did you merge #13?",
		);
		fc.assert(
			fc.property(fc.array(harmless, { maxLength: 6 }), (texts) => {
				const end = texts.reduce(
					(grant, text) => nextLasting(grant, say(text)),
					nextLasting(HELD, say("hold")),
				);
				expect(coversWake(end, wake({ newest: end.message }))).toBe(false);
			}),
		);
	});

	test("a long message stays fast", () => {
		const started = performance.now();
		nextLasting(HELD, say("merge ".repeat(5_000)));
		nextLasting(HELD, say(`${"a/".repeat(12_000)} merge #12`));
		for (const part of [
			"ok go ahead ",
			"#12 and ",
			"when all the ",
			"i me my ",
		])
			nextLasting(HELD, say(`${part.repeat(5_000)}merge ${part}`));
		nextLasting(HELD, say(`merge ${"#12 and ".repeat(5_000)}x`));
		nextLasting(HELD, say(`merge ${"#12 ".repeat(5_000)}when`));
		expect(performance.now() - started).toBeLessThan(2000);
	});
});

describe("[control:sg-lasting-store] the store of the lasting grant", () => {
	const root = mkdtempSync(join(tmpdir(), "astack-lasting-"));
	afterAll(() => rmSync(root, { recursive: true, force: true }));
	const store = grantStore({ ASTACK_STATE_DIR: root }, "s1");

	test("a load gives the grant of the last save, and an empty grant deletes the file", () => {
		const ended = endLasting(HELD, "unread");
		for (const grant of [HELD, ended, HELD]) {
			expect(saveLasting(grant, store).ok).toBe(true);
			expect(loadLasting(store)).toEqual(grant);
		}
		saveLasting(NO_LASTING, store);
		expect(loadLasting(store)).toEqual(NO_LASTING);
		expect(readdirSync(join(root, "merge-grants"))).toEqual([]);
	});

	test.each([
		"",
		"{",
		"null",
		"[]",
		'{"prs":[{"number":12,"since":1}]}',
		'{"message":"m","repo":"o/r","prs":[{"number":"12","since":1}]}',
		'{"message":"m","repo":"o/r","prs":[{"number":12}]}',
	])("the file text %p gives no PR", (content) => {
		saveLasting(HELD, store);
		writeFileSync(join(root, "merge-grants", "s1.lasting"), content);
		expect(loadLasting(store).prs).toEqual([]);
	});

	test("a state path that is a file gives an error, and no session saves nothing", () => {
		const file = join(root, "file");
		writeFileSync(file, "");
		expect(
			saveLasting(HELD, grantStore({ ASTACK_STATE_DIR: file }, "s1")).ok,
		).toBe(false);
		const none = grantStore({ ASTACK_STATE_DIR: root }, undefined);
		expect(saveLasting(HELD, none).ok).toBe(true);
		expect(loadLasting(none)).toEqual(NO_LASTING);
	});
});
