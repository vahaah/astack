import { expect, test } from "bun:test";
import { type Crate, load, type Sailing } from "./solution.ts";

function box(id: string, fields: Partial<Crate> = {}): Crate {
	return { id, owner: id, mass: 10, lodged: 200, ...fields };
}
function mail(id: string, fields: Partial<Crate> = {}) {
	return box(id, { kind: "mail", ...fields });
}
function cold(id: string, fields: Partial<Crate> = {}) {
	return box(id, { kind: "chill", sealed: true, ...fields });
}
function ship(crates: Crate[], fields: Partial<Sailing> = {}) {
	return load({ capacity: 40, close: 300, crates, ...fields });
}
function priority(first: Partial<Crate>, second: Partial<Crate>) {
	return ship([box("A", second), box("Z", first)]).loaded;
}

test("empty deck defaults", () =>
	expect(ship([])).toEqual({ loaded: [], left: [], free: 40, sockets: 2 }));
test("late before expiry and seal even in rescue", () =>
	expect(
		ship([
			cold("A", {
				ready: 301,
				expiry: 300,
				sealed: false,
				rescue: true,
				mass: 40,
			}),
		]).left,
	).toEqual([{ id: "A", reason: "late" }]));
test("ready defaults to lodged", () =>
	expect(ship([box("Z", { lodged: 301 })]).left).toEqual([
		{ id: "Z", reason: "late" },
	]));
test("ready exactly at close and expiry next minute", () =>
	expect(ship([box("A", { ready: 300, expiry: 301 })]).loaded).toEqual(["A"]));
test("expiry at close before seal", () =>
	expect(ship([cold("A", { expiry: 300, sealed: false })]).left).toEqual([
		{ id: "A", reason: "expired" },
	]));
test("zero expiry is set", () =>
	expect(ship([box("B", { expiry: 0 })]).left).toEqual([
		{ id: "B", reason: "expired" },
	]));
test("small ordinary chilled crate needs seal", () =>
	expect(ship([cold("C", { sealed: false })]).left).toEqual([
		{ id: "C", reason: "seal" },
	]));
test("small rescue can wait an hour unsealed", () =>
	expect(
		ship([cold("C", { sealed: false, rescue: true, mass: 24 })]).loaded,
	).toEqual(["C"]));
test("rescue at weight limit after 59 minutes ready", () =>
	expect(
		ship([cold("C", { sealed: false, rescue: true, mass: 25, ready: 241 })])
			.loaded,
	).toEqual(["C"]));
test("rescue limit after sixty minutes", () =>
	expect(
		ship([cold("C", { sealed: false, rescue: true, mass: 25, ready: 240 })])
			.left,
	).toEqual([{ id: "C", reason: "seal" }]));
test("heavy rescue needs seal even immediately", () =>
	expect(
		ship([cold("C", { sealed: false, rescue: true, mass: 26, ready: 300 })])
			.left,
	).toEqual([{ id: "C", reason: "seal" }]));
test("rescue before long waiting mail", () =>
	expect(
		priority({ rescue: true }, { kind: "mail", lodged: 0, expiry: 301 }),
	).toEqual(["Z", "A"]));
test("old mail judged by lodged time", () =>
	expect(
		ship([cold("A"), mail("Z", { lodged: 180, ready: 300 })]).loaded,
	).toEqual(["Z", "A"]));
test("young mail follows chill and precedes tools", () =>
	expect(
		ship([box("A"), mail("B", { lodged: 181 }), cold("C")]).loaded,
	).toEqual(["C", "B", "A"]));
test("rescue kinds share one group", () =>
	expect(
		priority(
			{ rescue: true, expiry: 310 },
			{ rescue: true, kind: "mail", lodged: 0, expiry: 311 },
		),
	).toEqual(["Z", "A"]));
test("missing expiry last", () =>
	expect(priority({ expiry: 999 }, { lodged: 0 })).toEqual(["Z", "A"]));
test("ready outranks raw mass for equal expiry", () =>
	expect(
		priority(
			{ ready: 210, mass: 80, expiry: 330 },
			{ lodged: 0, ready: 211, expiry: 330 },
		),
	).toEqual(["Z", "A"]));
test("original mass breaks tie within a block", () =>
	expect(priority({ mass: 9 }, { mass: 10 })).toEqual(["Z", "A"]));
test("prefix sorts first for full tie", () =>
	expect(ship([box("ABC"), box("AB"), box("A")]).loaded).toEqual([
		"A",
		"AB",
		"ABC",
	]));
test("default tools charge includes extra unit", () =>
	expect(ship([box("T")]).free).toBe(38));
test("tools round upward", () =>
	expect(ship([box("T", { kind: "tools", mass: 11 })]).free).toBe(37));
test("packing before rounding", () =>
	expect(ship([cold("C", { mass: 14 })]).free).toBe(38));
test("rescue chill also pays packing", () =>
	expect(ship([cold("C", { mass: 15, rescue: true })]).free).toBe(37));
test("seal reduces mail", () =>
	expect(ship([mail("A", { mass: 21, sealed: true })]).free).toBe(38));
test("sealed mail still costs one", () =>
	expect(ship([mail("A", { sealed: true })]).free).toBe(39));
test("default quarter rounds up", () =>
	expect(
		ship([mail("A", { mass: 40, lodged: 0 }), mail("B")], { capacity: 5 })
			.loaded,
	).toEqual(["B", "A"]));
test("explicit zero reserve", () =>
	expect(
		ship([mail("A", { mass: 40, lodged: 0 }), mail("B")], {
			capacity: 5,
			reserve: 0,
		}).loaded,
	).toEqual(["A", "B"]));
test("eight unit ceiling", () =>
	expect(
		ship([mail("A", { mass: 320, lodged: 0 }), mail("B")], { reserve: 20 })
			.loaded,
	).toEqual(["A", "B"]));
test("odd deck half rounds down and equality fits", () =>
	expect(
		ship([mail("A", { mass: 30, lodged: 0 }), mail("B")], {
			capacity: 5,
			reserve: 8,
		}).loaded,
	).toEqual(["A", "B"]));
test("chill can spend protected space", () =>
	expect(
		ship([mail("A", { mass: 40, lodged: 0 }), cold("B", { mass: 25 })], {
			capacity: 5,
		}),
	).toEqual({
		loaded: ["B"],
		left: [{ id: "A", reason: "space" }],
		free: 1,
		sockets: 1,
	}));
test("rescue uses entire deck", () =>
	expect(
		ship([box("Z", { rescue: true, mass: 30 }), mail("A")], { capacity: 4 })
			.loaded,
	).toEqual(["Z"]));
test("reserve stays fixed after rescue", () =>
	expect(
		ship(
			[
				mail("R", { rescue: true, mass: 40 }),
				mail("A", { lodged: 1, mass: 30 }),
				mail("B"),
			],
			{
				capacity: 8,
			},
		).loaded,
	).toEqual(["R", "B", "A"]));
test("third ordinary crate rejected by owner", () =>
	expect(
		ship([
			box("C", { owner: "x" }),
			box("A", { owner: "x" }),
			box("B", { owner: "x" }),
		]).left,
	).toEqual([{ id: "C", reason: "owner" }]));
test("rescue may exceed quota and counts toward it", () => {
	expect(
		ship([
			box("A", { owner: "X", rescue: true }),
			box("B", { owner: "X", rescue: true }),
			box("C", { owner: "X", rescue: true }),
			mail("D", { owner: "X" }),
		]),
	).toEqual({
		loaded: ["A", "B", "C"],
		left: [{ id: "D", reason: "owner" }],
		free: 34,
		sockets: 2,
	});
});
test("owner before power and space", () =>
	expect(
		ship(
			[
				mail("A", { owner: "X", rescue: true }),
				mail("B", { owner: "X", rescue: true }),
				cold("C", { owner: "X", mass: 30 }),
			],
			{ capacity: 2, sockets: 0 },
		).left,
	).toEqual([{ id: "C", reason: "owner" }]));
test("sealed fourteen needs no socket", () =>
	expect(ship([cold("A", { mass: 14 })], { sockets: 0 }).loaded).toEqual([
		"A",
	]));
test("unsealed small rescue needs power before space", () =>
	expect(
		ship([cold("A", { sealed: false, rescue: true })], {
			sockets: 0,
			capacity: 1,
		}).left,
	).toEqual([{ id: "A", reason: "power" }]));
test("socket spent once", () =>
	expect(
		ship([cold("A", { mass: 15 }), cold("B", { mass: 16 })], { sockets: 1 }),
	).toEqual({
		loaded: ["A"],
		left: [{ id: "B", reason: "power" }],
		free: 37,
		sockets: 0,
	}));
test("failed load leaves power and deck intact", () =>
	expect(
		ship([cold("A", { mass: 60, expiry: 301 }), cold("B", { mass: 15 })], {
			capacity: 3,
			sockets: 1,
		}),
	).toEqual({
		loaded: ["B"],
		left: [{ id: "A", reason: "space" }],
		free: 0,
		sockets: 0,
	}));
test("deferred order follows queue", () =>
	expect(
		ship(
			[
				mail("B", { mass: 30 }),
				mail("A", { mass: 30, lodged: 1 }),
				mail("R", { mass: 30, rescue: true }),
			],
			{ capacity: 6 },
		).loaded,
	).toEqual(["R", "A"]));
test("second pass rechecks owner before space", () =>
	expect(
		ship(
			[
				mail("A", { owner: "X", lodged: 0 }),
				mail("B", { owner: "X", lodged: 1, mass: 40 }),
				mail("C", { owner: "X" }),
			],
			{ capacity: 5 },
		),
	).toEqual({
		loaded: ["A", "C"],
		left: [{ id: "B", reason: "owner" }],
		free: 3,
		sockets: 2,
	}));
test("original order across rejection stages", () =>
	expect(
		ship(
			[
				mail("D", { mass: 40, lodged: 0 }),
				box("Z", { ready: 301 }),
				box("A", { mass: 90 }),
				cold("C"),
			],
			{ capacity: 5 },
		).left,
	).toEqual([
		{ id: "D", reason: "space" },
		{ id: "Z", reason: "late" },
		{ id: "A", reason: "space" },
	]));
test("a later smaller deferred crate can fit", () =>
	expect(
		ship(
			[
				mail("A", { mass: 50, lodged: 0 }),
				mail("B", { mass: 40, lodged: 1 }),
				mail("C"),
			],
			{
				capacity: 5,
			},
		).loaded,
	).toEqual(["C", "B"]));
test("same group always uses earliest expiry before ready time", () =>
	expect(
		priority({ expiry: 301, ready: 300 }, { expiry: 302, lodged: 5 }),
	).toEqual(["Z", "A"]));
test("unsealed rescue tools need no seal or socket", () =>
	expect(ship([box("T", { mass: 25, rescue: true })], { sockets: 0 })).toEqual({
		loaded: ["T"],
		left: [],
		free: 36,
		sockets: 0,
	}));
test("early space refusal stays final after owner reaches quota", () =>
	expect(
		ship(
			[
				mail("Z", { owner: "X", mass: 50, lodged: 0 }),
				mail("A", { owner: "X" }),
				mail("B", { owner: "X" }),
			],
			{ capacity: 4 },
		).left,
	).toEqual([{ id: "Z", reason: "space" }]));
test("socket free chilled crate leaves power for next crate", () =>
	expect(
		ship([cold("A", { mass: 14 }), cold("B", { mass: 15 })], { sockets: 1 }),
	).toEqual({
		loaded: ["A", "B"],
		left: [],
		free: 35,
		sockets: 0,
	}));
