import { expect, test } from "bun:test";
import { type Incident, pickResponder, type Responder } from "./solution.ts";

function responder(overrides: Partial<Responder> = {}): Responder {
	return {
		id: "r1",
		tier: "primary",
		skills: ["db"],
		available: true,
		onShift: true,
		activeIncidents: 0,
		hoursSinceLastPage: 12,
		optOutSev3: false,
		...overrides,
	};
}

function incident(overrides: Partial<Incident> = {}): Incident {
	return {
		severity: "sev2",
		requiredSkill: "db",
		allowOffShift: false,
		excludeIds: [],
		...overrides,
	};
}

test("returns none_eligible when responder list is empty", () => {
	expect(pickResponder([], incident())).toEqual({
		assigned: false,
		reason: "none_eligible",
	});
});

test("excludes unavailable responders and ids in excludeIds", () => {
	const list = [
		responder({ id: "a", available: false }),
		responder({ id: "b" }),
		responder({ id: "c" }),
	];
	expect(pickResponder(list, incident({ excludeIds: ["b"] }))).toEqual({
		assigned: true,
		responderId: "c",
		escalated: false,
	});
});

test("requires skill match for non-managers and for managers on sev2", () => {
	const list = [
		responder({ id: "p1", tier: "primary", skills: ["net"] }),
		responder({ id: "m1", tier: "manager", skills: ["net"] }),
	];
	expect(
		pickResponder(list, incident({ severity: "sev2", requiredSkill: "db" })),
	).toEqual({ assigned: false, reason: "none_eligible" });
});

test("allows manager without requiredSkill on sev1 and marks escalated", () => {
	const list = [
		responder({ id: "p1", tier: "primary", skills: ["net"] }),
		responder({ id: "m1", tier: "manager", skills: ["net"] }),
	];
	expect(
		pickResponder(list, incident({ severity: "sev1", requiredSkill: "db" })),
	).toEqual({ assigned: true, responderId: "m1", escalated: true });
});

test("rejects off-shift responders on sev2 unless allowOffShift is true", () => {
	const list = [responder({ id: "p1", onShift: false })];
	expect(
		pickResponder(list, incident({ severity: "sev2", allowOffShift: false })),
	).toEqual({ assigned: false, reason: "none_eligible" });
	expect(
		pickResponder(list, incident({ severity: "sev2", allowOffShift: true })),
	).toEqual({ assigned: true, responderId: "p1", escalated: true });
});

test("allows off-shift responders on sev1 even when allowOffShift is false", () => {
	const list = [responder({ id: "p1", onShift: false })];
	expect(
		pickResponder(list, incident({ severity: "sev1", allowOffShift: false })),
	).toEqual({ assigned: true, responderId: "p1", escalated: true });
});

test("excludes optOutSev3 responders only on sev3", () => {
	const list = [responder({ id: "p1", optOutSev3: true })];
	expect(pickResponder(list, incident({ severity: "sev3" }))).toEqual({
		assigned: false,
		reason: "none_eligible",
	});
	expect(pickResponder(list, incident({ severity: "sev2" }))).toEqual({
		assigned: true,
		responderId: "p1",
		escalated: false,
	});
});

test("enforces base active incident limits of 2 for primary/secondary and 1 for manager", () => {
	const list = [
		responder({ id: "p1", tier: "primary", activeIncidents: 2 }),
		responder({ id: "s1", tier: "secondary", activeIncidents: 1 }),
		responder({ id: "m1", tier: "manager", activeIncidents: 1 }),
	];
	expect(pickResponder(list, incident({ severity: "sev2" }))).toEqual({
		assigned: true,
		responderId: "s1",
		escalated: false,
	});
	expect(
		pickResponder(
			[responder({ id: "m1", tier: "manager", activeIncidents: 1 })],
			incident({ severity: "sev2" }),
		),
	).toEqual({ assigned: false, reason: "none_eligible" });
});

test("increases capacity limit by 1 for all tiers on sev1", () => {
	const list = [
		responder({ id: "p1", tier: "primary", activeIncidents: 3 }),
		responder({ id: "s1", tier: "secondary", activeIncidents: 2 }),
		responder({ id: "m1", tier: "manager", activeIncidents: 1 }),
	];
	expect(pickResponder(list, incident({ severity: "sev1" }))).toEqual({
		assigned: true,
		responderId: "s1",
		escalated: false,
	});
	expect(
		pickResponder(
			[
				responder({ id: "m1", tier: "manager", activeIncidents: 1 }),
				responder({ id: "m2", tier: "manager", activeIncidents: 2 }),
			],
			incident({ severity: "sev1" }),
		),
	).toEqual({ assigned: true, responderId: "m1", escalated: true });
});

test("enforces 4-hour cooldown on sev2 and sev3, but ignores it on sev1", () => {
	expect(
		pickResponder(
			[responder({ id: "p1", hoursSinceLastPage: 3.9 })],
			incident({ severity: "sev2" }),
		),
	).toEqual({ assigned: false, reason: "none_eligible" });
	expect(
		pickResponder(
			[responder({ id: "p2", hoursSinceLastPage: 4 })],
			incident({ severity: "sev2" }),
		),
	).toEqual({ assigned: true, responderId: "p2", escalated: false });
	expect(
		pickResponder(
			[responder({ id: "p1", hoursSinceLastPage: 0.5 })],
			incident({ severity: "sev1" }),
		),
	).toEqual({ assigned: true, responderId: "p1", escalated: false });
});

test("never assigns a manager on sev3 even when no other responder is eligible", () => {
	const list = [responder({ id: "m1", tier: "manager", skills: ["db"] })];
	expect(pickResponder(list, incident({ severity: "sev3" }))).toEqual({
		assigned: false,
		reason: "none_eligible",
	});
	expect(pickResponder(list, incident({ severity: "sev2" }))).toEqual({
		assigned: true,
		responderId: "m1",
		escalated: true,
	});
});

test("prefers primary over secondary over manager even if primary is off-shift and secondary is on-shift", () => {
	const list = [
		responder({ id: "s1", tier: "secondary", onShift: true }),
		responder({ id: "p1", tier: "primary", onShift: false }),
	];
	expect(
		pickResponder(list, incident({ severity: "sev2", allowOffShift: true })),
	).toEqual({ assigned: true, responderId: "p1", escalated: true });
});

test("within a tier prefers onShift before fewer activeIncidents", () => {
	const list = [
		responder({ id: "a", onShift: false, activeIncidents: 0 }),
		responder({ id: "b", onShift: true, activeIncidents: 1 }),
	];
	expect(pickResponder(list, incident({ severity: "sev1" }))).toEqual({
		assigned: true,
		responderId: "b",
		escalated: false,
	});
});

test("within a tier prefers fewer activeIncidents before larger hoursSinceLastPage", () => {
	const list = [
		responder({ id: "a", activeIncidents: 1, hoursSinceLastPage: 48 }),
		responder({ id: "b", activeIncidents: 0, hoursSinceLastPage: 4 }),
	];
	expect(pickResponder(list, incident())).toEqual({
		assigned: true,
		responderId: "b",
		escalated: false,
	});
});

test("within a tier prefers larger hoursSinceLastPage when shift and load tie", () => {
	const list = [
		responder({ id: "a", activeIncidents: 1, hoursSinceLastPage: 6 }),
		responder({ id: "b", activeIncidents: 1, hoursSinceLastPage: 15 }),
	];
	expect(pickResponder(list, incident())).toEqual({
		assigned: true,
		responderId: "b",
		escalated: false,
	});
});

test("breaks remaining ties by lexicographically smallest id", () => {
	const list = [
		responder({ id: "zoe", activeIncidents: 1, hoursSinceLastPage: 10 }),
		responder({ id: "amy", activeIncidents: 1, hoursSinceLastPage: 10 }),
		responder({ id: "bob", activeIncidents: 1, hoursSinceLastPage: 10 }),
	];
	expect(pickResponder(list, incident())).toEqual({
		assigned: true,
		responderId: "amy",
		escalated: false,
	});
});
