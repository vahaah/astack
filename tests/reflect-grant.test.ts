import { describe, expect, test } from "bun:test";
import {
	type GrantFacts,
	OWNER_WORDS,
	scanGrant,
} from "../scripts/lib/reflect-grant.ts";

const NOW = new Date("2026-12-22T12:00:00Z");
const DAY = 86_400_000;
const facts = (more: Partial<GrantFacts> = {}): GrantFacts => ({
	allProjects: true,
	coCode: true,
	ownerSaid: true,
	terminal: false,
	lastScan: undefined,
	...more,
});

describe("[control:reflect-scan-grant] scanGrant", () => {
	test.each([
		["the owner words in CoCode", {}, "all"],
		["other words or a wake", { ownerSaid: false }, "refused"],
		[
			"a terminal flag does not replace the owner words in CoCode",
			{ ownerSaid: false, terminal: true },
			"refused",
		],
		[
			"a person in a terminal",
			{ coCode: false, ownerSaid: false, terminal: true },
			"all",
		],
		[
			"an agent shell outside CoCode",
			{ coCode: false, ownerSaid: false },
			"refused",
		],
		["a scan 13 days ago", { lastScan: NOW.getTime() - 13 * DAY }, "refused"],
		[
			"a scan one moment too early",
			{ lastScan: NOW.getTime() - 14 * DAY + 1 },
			"refused",
		],
		["a scan 14 days ago", { lastScan: NOW.getTime() - 14 * DAY }, "all"],
		["a scan date in the future", { lastScan: NOW.getTime() + DAY }, "refused"],
		[
			"a workspace scan needs no words and has no limit",
			{ allProjects: false, ownerSaid: false, lastScan: NOW.getTime() },
			"workspace",
		],
	] as const)("%s", (_, more, kind) => {
		expect(scanGrant(facts(more), NOW).kind).toBe(kind);
	});

	test("a refusal names the exact words and the next date", () => {
		expect(scanGrant(facts({ ownerSaid: false }), NOW)).toMatchObject({
			reason: expect.stringContaining(`"${OWNER_WORDS}"`),
		});
		expect(
			scanGrant(facts({ lastScan: NOW.getTime() - DAY }), NOW),
		).toMatchObject({ reason: expect.stringContaining("2027-01-04") });
	});
});
