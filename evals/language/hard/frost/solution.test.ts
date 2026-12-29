import { expect, test } from "bun:test";
import { adjust, type Policy, type Report } from "./solution.ts";

function report(
	id: string,
	day: number,
	loss = 1000,
	props: Partial<Report> = {},
): Report {
	return { id, day, filed: day, loss, ...props };
}
function meter(
	id: string,
	day: number,
	loss = 1000,
	props: Partial<Report> = {},
) {
	return report(id, day, loss, { source: "meter", ...props });
}
function verified(id: string, day: number, props: Partial<Report> = {}) {
	return meter(id, day, 1000, { verified: true, ...props });
}
function run(reports: Report[], props: Partial<Policy> = {}) {
	return adjust({ reports, start: 10, end: 40, limit: 50000, ...props });
}
function wins(a: Partial<Report>, b: Partial<Report>) {
	return run([report("A", 10, 2000, a), report("Z", 10, 1000, b)])[0]?.peak;
}
function spans(reports: Report[], premium = false) {
	return run(reports, { premium }).map((c) => [c.first, c.last]);
}
function bill(
	loss: number,
	props: Partial<Policy> = {},
	fields: Partial<Report> = {},
) {
	return run([meter("A", 10, loss, fields)], props)[0]?.due;
}
function payments(losses: number[], limit: number) {
	return run(
		losses.map((n, i) => meter(String.fromCharCode(65 + i), 10 + 4 * i, n)),
		{ limit, excess: 0 },
	).map((c) => c.paid);
}
test("no eligible reports", () =>
	expect(run([meter("A", 9), meter("B", 40)])).toEqual([]));
test("coverage includes start not end", () =>
	expect(
		spans([meter("A", 9), meter("B", 10), meter("C", 39), meter("D", 40)]),
	).toEqual([
		[10, 10],
		[39, 39],
	]));
test("filing three days later after end", () =>
	expect(spans([meter("A", 39, 100, { filed: 42 })])).toEqual([[39, 39]]));
test("late preferred report removed before selection", () =>
	expect(wins({ source: "meter", filed: 14 }, {})).toBe("Z"));
test("verified visit seventh day", () =>
	expect(
		wins({ source: "meter" }, { source: "visit", verified: true, filed: 17 }),
	).toBe("Z"));
test("premium does not extend visit", () =>
	expect(
		spans([verified("A", 10, { source: "visit", filed: 18 })], true),
	).toEqual([]));
test("verified phone keeps ordinary cutoff", () =>
	expect(
		spans([report("A", 10, 100, { verified: true, filed: 14 })], true),
	).toEqual([]));
test("unverified premium meter gets fourth day", () =>
	expect(spans([meter("A", 10, 100, { filed: 14 })], true)).toEqual([
		[10, 10],
	]));
test("verified premium meter gets exactly eight days", () =>
	expect(
		spans(
			[verified("A", 10, { filed: 18 }), verified("B", 11, { filed: 20 })],
			true,
		),
	).toEqual([[10, 10]]));
test("meter before verified phone", () =>
	expect(wins({ verified: true }, { source: "meter" })).toBe("Z"));
test("verified phone before ordinary visit", () =>
	expect(wins({ source: "visit" }, { source: "phone", verified: true })).toBe(
		"Z",
	));
test("unverified visit before phone", () =>
	expect(wins({}, { source: "visit" })).toBe("Z"));
test("larger loss beats meter verification and filing", () =>
	expect(
		wins(
			{ source: "meter", verified: true },
			{ source: "meter", loss: 2001, filed: 13 },
		),
	).toBe("Z"));
test("earlier filing breaks tie", () =>
	expect(wins({ filed: 11 }, { loss: 2000 })).toBe("Z"));
test("ID breaks full tie", () =>
	expect(run([meter("AA", 10), meter("A", 10)])[0]?.peak).toBe("A"));
test("losing thaw ignored", () =>
	expect(
		spans([
			report("A", 10, 1000, { thaw: true }),
			meter("B", 10),
			meter("C", 11),
		]),
	).toEqual([[10, 11]]));
test("verified phone still discounted downward", () =>
	expect(run([report("P", 10, 1001, { verified: true })])).toEqual([
		{ first: 10, last: 10, peak: "P", loss: 750, due: 200, paid: 200 },
	]));
test("ordinary visit counts fully", () =>
	expect(run([report("V", 10, 1001, { source: "visit" })])[0]?.loss).toBe(
		1001,
	));
test("two day links chain in frost order through zero", () =>
	expect(spans([meter("A", 14), meter("B", 10), meter("C", 12, 0)])).toEqual([
		[10, 14],
	]));
test("ordinary three day gap splits", () =>
	expect(spans([verified("A", 10), verified("B", 13)])).toEqual([
		[10, 10],
		[13, 13],
	]));
test("thaw after its own day", () =>
	expect(
		spans([
			meter("A", 10),
			meter("B", 11, 100, { thaw: true }),
			meter("C", 12),
		]),
	).toEqual([
		[10, 11],
		[12, 12],
	]));
test("premium bridge requires earlier verification", () =>
	expect(spans([meter("A", 10), verified("B", 13)], true)).toEqual([
		[10, 10],
		[13, 13],
	]));
test("premium bridge requires later verification", () =>
	expect(spans([verified("A", 10), meter("B", 13)], true)).toEqual([
		[10, 10],
		[13, 13],
	]));
test("thaw blocks premium bridge", () =>
	expect(
		spans([verified("A", 10, { thaw: true }), verified("B", 13)], true),
	).toEqual([
		[10, 10],
		[13, 13],
	]));
test("premium never bridges four days", () =>
	expect(spans([verified("A", 10), verified("B", 14)], true)).toEqual([
		[10, 10],
		[14, 14],
	]));
test("one bridge per spell including after intervening short gap", () =>
	expect(
		spans(
			[
				verified("A", 10),
				verified("B", 13),
				verified("C", 14),
				verified("D", 17),
				verified("E", 20),
			],
			true,
		),
	).toEqual([
		[10, 14],
		[17, 20],
	]));
test("peak based on discounted amount", () =>
	expect(run([report("P", 10, 1200), meter("M", 11)])[0]).toEqual({
		first: 10,
		last: 11,
		peak: "M",
		loss: 1450,
		due: 760,
		paid: 760,
	}));
test("earliest peak on tie regardless of ID", () =>
	expect(run([meter("A", 11), meter("Z", 10)])[0]?.peak).toBe("Z"));
test("combine other odd losses before halving", () =>
	expect(
		run([meter("A", 10, 101), meter("B", 11, 200), meter("C", 12, 103)])[0]
			?.loss,
	).toBe(302));
test("round other half down", () =>
	expect(run([meter("A", 10, 101), meter("B", 11, 200)])[0]?.loss).toBe(250));
test("spell cap before deductible", () =>
	expect(
		run([meter("A", 10, 9500), meter("B", 11, 7000)], { excess: 3000 })[0],
	).toEqual({
		first: 10,
		last: 11,
		peak: "A",
		loss: 10000,
		due: 5600,
		paid: 5600,
	}));
test("zero excess honored", () => expect(bill(1000, { excess: 0 })).toBe(800));
test("deductible restarts each spell", () =>
	expect(run([meter("A", 10), meter("B", 14)]).map((c) => c.due)).toEqual([
		400, 400,
	]));
test("verified peak waiver uses combined loss at threshold", () =>
	expect(
		run([meter("A", 10, 3000, { verified: true }), meter("B", 11, 2000)])[0]
			?.due,
	).toBe(3200));
test("just below waiver", () =>
	expect(bill(3999, {}, { verified: true })).toBe(2799));
test("nonpeak verification cannot waive", () =>
	expect(run([meter("A", 10, 4000), verified("B", 11)])[0]?.due).toBe(3200));
test("verified phone peak cannot waive", () =>
	expect(bill(6000, {}, { source: "phone", verified: true })).toBe(3200));
test("premium waiver before reduction", () =>
	expect(
		bill(4000, { premium: true }, { source: "visit", verified: true }),
	).toBe(3600));
test("round odd premium deductible up then payout down", () =>
	expect(bill(1000, { premium: true, excess: 501 })).toBe(674));
test("zero loss earns a row even at zero limit", () =>
	expect(run([meter("A", 10, 0)], { limit: 0 })).toEqual([
		{ first: 10, last: 10, peak: "A", loss: 0, due: 0, paid: 0 },
	]));
test("cap reimbursement before allocating limit", () =>
	expect(
		run([meter("A", 10, 10000), meter("B", 14, 5500)], { limit: 1100 }).map(
			(c) => [c.due, c.paid],
		),
	).toEqual([
		[7000, 700],
		[4000, 400],
	]));
test("limit equals dues", () =>
	expect(payments([10, 20], 24)).toEqual([8, 16]));
test("zero limit preserves dues", () =>
	expect(run([meter("A", 10)], { limit: 0 })[0]).toEqual({
		first: 10,
		last: 10,
		peak: "A",
		loss: 1000,
		due: 400,
		paid: 0,
	}));
test("largest remainder beats higher due", () =>
	expect(payments([10, 20, 30], 4)).toEqual([1, 1, 2]));
test("same fractional remainder prefers higher due", () =>
	expect(payments([2, 4], 2)).toEqual([0, 2]));
test("equal remainders and dues prefer earlier dates", () =>
	expect(payments([10, 10, 10], 5)).toEqual([2, 2, 1]));
test("two spare cents follow remainders without reordering", () =>
	expect(payments([10, 20, 30, 40], 3)).toEqual([0, 1, 1, 1]));
test("choose by raw phone loss before rounding", () =>
	expect(wins({ loss: 4 }, { loss: 5 })).toBe("Z"));
test("only chosen dates can bridge across an intervening rejected report", () =>
	expect(
		spans([
			meter("A", 10),
			report("B", 12, 100, { filed: 16 }),
			meter("C", 14),
		]),
	).toEqual([
		[10, 10],
		[14, 14],
	]));
test("zero due receives no spare cents", () =>
	expect(payments([0, 10, 10], 1)).toEqual([0, 1, 0]));
