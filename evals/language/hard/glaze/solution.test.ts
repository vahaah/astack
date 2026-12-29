import { expect, test } from "bun:test";
import { type Ballot, judgeShow, type Piece, type Show } from "./solution.ts";

type Mark = number | [number, number];
function item(id: string, props: Partial<Piece> = {}): Piece {
	return { id, studio: id, ...props };
}
function vote(judge: string, mark: Mark, fields: Partial<Ballot> = {}): Ballot {
	const [colour, finish] = typeof mark === "number" ? [mark, mark] : mark;
	return { piece: "P", judge, time: 5, colour, finish, ...fields };
}
function panel(marks: Mark[], piece = "P") {
	return marks.map((m, i) => vote(String.fromCharCode(65 + i), m, { piece }));
}
function single(
	ballots: Ballot[],
	fields: Partial<Piece> = {},
	chair?: string,
) {
	return judgeShow({
		pieces: [item("P", fields)],
		close: 10,
		ballots,
		chair,
	})[0];
}
function score(marks: Mark[], fields: Partial<Piece> = {}, chair?: string) {
	return single(panel(marks), fields, chair)?.score;
}
function contest(
	rows: [string, Mark[], Partial<Piece>?][],
	options: Partial<Show> = {},
) {
	return judgeShow({
		close: 10,
		pieces: rows.map(([id, , p]) => item(id, p)),
		ballots: rows.flatMap(([id, marks]) => panel(marks, id)),
		...options,
	});
}
function duel(a: Mark[], z: Mark[], chair?: string) {
	return contest(
		[
			["A", a],
			["Z", z],
		],
		{ chair },
	).map((r) => [r.id, r.rank]);
}
test("empty fair ignores stray ballots", () =>
	expect(
		judgeShow({ pieces: [], close: 5, ballots: panel([8, 8, 8]) }),
	).toEqual([]));
test("unknown piece cannot complete jury", () =>
	expect(single([...panel([4, 4]), vote("C", 4, { piece: "Q" })])?.status).toBe(
		"short",
	));
test("late void leaves earlier ballot", () =>
	expect(
		single([...panel([6, 6, 6]), vote("A", 0, { time: 11, void: true })]),
	).toEqual({
		id: "P",
		status: "placed",
		score: 60,
		rank: 1,
		prize: 1000,
	}));
test("close included and time beats input position", () =>
	expect(single([vote("A", 9, { time: 10 }), ...panel([0, 3, 3])])?.score).toBe(
		50,
	));
test("last same minute correction", () =>
	expect(single([...panel([3, 3, 3]), vote("A", 9)])?.score).toBe(50));
test("retained void removes all older votes", () =>
	expect(
		single([...panel([2, 3, 4]), vote("A", 8, { time: 6, void: true })])
			?.status,
	).toBe("short"));
test("home checked after replacement", () =>
	expect(
		single([...panel([2, 3, 4]), vote("B", 8, { time: 6, home: "P" })])?.status,
	).toBe("short"));
test("chair may score home", () =>
	expect(
		single([vote("A", 9, { home: "P" }), vote("B", 3), vote("C", 3)], {}, "A")
			?.score,
	).toBe(60));
test("chair home exception lost on novice", () =>
	expect(
		single(
			[vote("A", 9, { home: "P" }), vote("B", 3), vote("C", 3)],
			{ novice: true },
			"A",
		)?.status,
	).toBe("short"));
test("void chair stays void at home", () =>
	expect(
		single(
			[vote("A", 9, { home: "P", void: true }), vote("B", 3), vote("C", 3)],
			{},
			"A",
		)?.status,
	).toBe("short"));
test("withdrawal before damage and shortage", () =>
	expect(single([], { withdrawn: true, chips: 3 })).toEqual({
		id: "P",
		status: "out",
		score: 0,
		rank: 0,
		prize: 0,
	}));
test("third chip before shortage", () =>
	expect(single([], { chips: 3 })).toEqual({
		id: "P",
		status: "damaged",
		score: 0,
		rank: 0,
		prize: 0,
	}));
test("two judges including chair insufficient for regular piece", () =>
	expect(single(panel([7, 7]), {}, "B")).toEqual({
		id: "P",
		status: "short",
		score: 0,
		rank: 0,
		prize: 0,
	}));
test("novice with two including chair", () =>
	expect(single(panel([3, 9]), { novice: true }, "B")).toEqual({
		id: "P",
		status: "placed",
		score: 75,
		rank: 1,
		prize: 1000,
	}));
test("novice with two ordinary judges", () =>
	expect(single(panel([3, 9]), { novice: true }, "C")?.status).toBe("short"));
test("chair alone cannot qualify novice", () =>
	expect(single(panel([9]), { novice: true }, "A")?.status).toBe("short"));
test("both marks and downward rounding", () =>
	expect(
		score([
			[9, 1],
			[1, 9],
			[6, 4],
		]),
	).toBe(50));
test("four keeps extremes", () => expect(score([0, 3, 3, 10])).toBe(40));
test("five drops extremes", () => expect(score([0, 3, 3, 3, 10])).toBe(30));
test("trim once for a large jury", () =>
	expect(score([0, 1, 2, 3, 5, 9, 10])).toBe(40));
test("tied low removes alphabetical first including chair", () =>
	expect(score([2, 2, 5, 8, 10], {}, "A")).toBe(50));
test("tied high removes alphabetical last", () =>
	expect(score([0, 2, 5, 8, 8], {}, "E")).toBe(50));
test("chair remaining after trim counts twice", () =>
	expect(score([0, 2, 5, 8, 8], {}, "D")).toBe(57));
test("novice bonus below ceiling", () =>
	expect(score([6, 7, 8], { novice: true })).toBe(75));
test("novice addition stops at 95", () =>
	expect(score([9, 9, 10], { novice: true })).toBe(95));
test("novice keeps higher mean", () =>
	expect(score([10, 10, 10], { novice: true })).toBe(100));
test("one chip after bonus ceiling", () =>
	expect(score([9, 9, 10], { novice: true, chips: 1 })).toBe(88));
test("one chip cap after deduction", () =>
	expect(score([10, 10, 10], { chips: 1 })).toBe(88));
test("two deductions", () => expect(score([7, 7, 7], { chips: 2 })).toBe(56));
test("second damage cap", () =>
	expect(score([9, 9, 9], { chips: 2 })).toBe(70));
test("zero score remains placed", () =>
	expect(single(panel([0, 0, 0]), { chips: 1 })).toEqual({
		id: "P",
		status: "placed",
		score: 0,
		rank: 1,
		prize: 1000,
	}));
test("score before weakest mark", () =>
	expect(duel([5, 5, 5], [0, 10, 10])).toEqual([
		["Z", 1],
		["A", 2],
	]));
test("higher minimum despite lower finish total", () =>
	expect(
		duel(
			[0, 9, 9],
			[
				[10, 0],
				[10, 0],
				[10, 0],
			],
		),
	).toEqual([
		["Z", 1],
		["A", 2],
	]));
test("minimum ignores trimmed ballot", () =>
	expect(duel([3, 4, 6, 8, 9], [0, 5, 6, 7, 10])).toEqual([
		["Z", 1],
		["A", 2],
	]));
test("finish sum breaks equal value tie", () =>
	expect(duel([[10, 0], 6, 6], [6, 6, 6])).toEqual([
		["Z", 1],
		["A", 2],
	]));
test("chair counted once for finish tie break", () =>
	expect(duel([6, [10, 0], [10, 0]], [[10, 0], 6, [8, 3]], "A")).toEqual([
		["Z", 1],
		["A", 2],
	]));
test("discarded finish excluded", () =>
	expect(duel([0, 5, 5, 5, 10], [1, 5, 5, 5, 6])).toEqual([
		["A", 1],
		["Z", 1],
	]));
test("ties use ID and skip ranks", () =>
	expect(
		contest([
			["Z", [6, 6, 6]],
			["AA", [8, 8, 8]],
			["A", [8, 8, 8]],
		]).map((r) => [r.id, r.rank, r.prize]),
	).toEqual([
		["A", 1, 800],
		["AA", 1, 800],
		["Z", 3, 300],
	]));
test("unplaced appended in original order", () =>
	expect(
		contest([
			["Z", []],
			["D", [], { withdrawn: true }],
			["B", [1, 1, 1]],
			["A", [], { chips: 4 }],
		]).map((r) => r.id),
	).toEqual(["B", "Z", "D", "A"]));
test("empty prizes", () =>
	expect(contest([["A", [7, 7, 7]]], { prizes: [] })[0]?.prize).toBe(0));
test("pool crosses last paying place", () =>
	expect(
		contest(
			[
				["Z", [1, 1, 1]],
				["A", [5, 5, 5]],
				["B", [1, 1, 1]],
				["C", [1, 1, 1]],
			],
			{ prizes: [10, 8] },
		).map((r) => [r.id, r.prize]),
	).toEqual([
		["A", 10],
		["B", 3],
		["C", 3],
		["Z", 2],
	]));
test("studio balance across ranks", () =>
	expect(
		contest([
			["B", [5, 5, 5], { studio: "A" }],
			["A", [6, 6, 6]],
			["C", [4, 4, 4], { studio: "A" }],
		]).map((r) => r.prize),
	).toEqual([1000, 200, 0]));
test("studio cap applied after split in display order", () =>
	expect(
		contest(
			[
				["Z", [5, 5, 5], { studio: "A" }],
				["A", [5, 5, 5]],
				["B", [5, 5, 5]],
			],
			{ prizes: [2401] },
		).map((r) => r.prize),
	).toEqual([801, 800, 399]));
test("lost share never augments other awards", () =>
	expect(
		contest(
			[
				["A", [8, 8, 8]],
				["B", [5, 5, 5]],
			],
			{ prizes: [1500, 100] },
		).map((r) => r.prize),
	).toEqual([1200, 100]));
test("same judge updates each piece independently", () =>
	expect(
		contest([
			["A", [6, 6, 6]],
			["B", [8, 8, 8]],
		]).map((r) => [r.id, r.score]),
	).toEqual([
		["B", 80],
		["A", 60],
	]));
test("more than three chips still disqualifies full jury", () =>
	expect(single(panel([9, 9, 9]), { chips: 4 })?.status).toBe("damaged"));
test("equal ballot values trim by judge before comparing finish sums", () =>
	expect(
		duel([[10, 0], 6, 6, 6, [10, 0]], [6, [10, 0], 6, [10, 0], 6]),
	).toEqual([
		["A", 1],
		["Z", 2],
	]));
test("a studio cap cannot pass the odd cent to a later studio", () =>
	expect(
		contest(
			[
				["A", [8, 8, 8]],
				["B", [6, 6, 6], { studio: "A" }],
				["Z", [6, 6, 6]],
			],
			{ prizes: [1200, 5] },
		).map((r) => r.prize),
	).toEqual([1200, 0, 2]));
