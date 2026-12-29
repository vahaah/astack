import { expect, test } from "bun:test";
import { type Call, type Day, settle } from "./solution.ts";

function booking(
	id: string,
	start: number,
	end: number,
	fields: Partial<Call> = {},
): Call {
	return { id, start, end, ...fields };
}
function one(fields: Partial<Call> = {}, day: Partial<Day> = {}) {
	return settle({
		rate: 1200,
		calls: [booking("A", 600, 660, fields)],
		...day,
	})[0];
}
function gap(
	minutes: number,
	a: Partial<Call> = {},
	b: Partial<Call> = {},
	holiday = false,
) {
	return settle({
		rate: 1200,
		holiday,
		calls: [
			booking("A", 0, 60, a),
			booking("B", 60 + minutes, 120 + minutes, b),
		],
	})[1]?.travel;
}
test("empty ledger", () => expect(settle({ rate: 1, calls: [] })).toEqual([]));
test("standard stage call", () =>
	expect(one()).toEqual({
		id: "A",
		minutes: 120,
		night: 0,
		overtime: 0,
		wages: 2400,
		travel: 0,
	}));
test("order by start then descending end then ID", () => {
	expect(
		settle({
			rate: 1,
			calls: [
				booking("D", 2, 80),
				booking("C", 1, 2),
				booking("BA", 1, 8, { notice: 2 }),
				booking("B", 1, 8, { notice: 3 }),
			],
		}).map((x) => x.id),
	).toEqual(["B", "BA", "C", "D"]);
});
test("four hours defeats emergency", () =>
	expect(one({ notice: 240, emergency: true })).toEqual({
		id: "A",
		minutes: 0,
		night: 0,
		overtime: 0,
		wages: 0,
		travel: 0,
	}));
test("emergency overrides short warning", () =>
	expect(one({ notice: 59, emergency: true })?.minutes).toBe(90));
test("zero notice cancels", () => expect(one({ notice: 0 })?.minutes).toBe(60));
test("one hour gives short payment", () =>
	expect(one({ notice: 60 })?.minutes).toBe(30));
test("last paid warning rounds down", () =>
	expect(one({ notice: 239 }, { rate: 101 })?.wages).toBe(50));
test("no cancelled premiums", () =>
	expect(
		one(
			{ start: 10, end: 40, notice: 1, lead: true },
			{ holiday: true, prior: 600 },
		),
	).toEqual({
		id: "A",
		minutes: 60,
		night: 0,
		overtime: 0,
		wages: 1200,
		travel: 0,
	}));
test("cancellation spends no regular minutes", () => {
	expect(
		settle({
			rate: 60,
			prior: 360,
			calls: [booking("A", 0, 500, { notice: 0 }), booking("B", 400, 420)],
		})[1]?.overtime,
	).toBe(0);
});
test("five hours has no meal", () =>
	expect(one({ end: 900 })?.minutes).toBe(300));
test("meal above five hours", () =>
	expect(one({ end: 901 })?.minutes).toBe(271));
test("watch retains meal", () =>
	expect(one({ end: 901, duty: "watch" })?.minutes).toBe(301));
test("lead watch loses meal", () =>
	expect(one({ end: 901, duty: "watch", lead: true })?.minutes).toBe(271));
test("meal straddles dawn", () =>
	expect(one({ start: 101, end: 500 })?.night).toBe(240));
test("meal straddles dusk", () =>
	expect(one({ start: 1060, end: 1440 })?.night).toBe(110));
test("dawn ends night", () =>
	expect(one({ start: 359, end: 400 })?.night).toBe(1));
test("dusk begins night", () =>
	expect(one({ start: 1319, end: 1321 })?.night).toBe(1));
test("night extends past midnight", () =>
	expect(one({ start: 1430, end: 1500 })?.night).toBe(70));
test("emergency trumps drive", () =>
	expect(one({ duty: "drive", emergency: true })?.minutes).toBe(150));
test("drive minimum", () => expect(one({ duty: "drive" })?.minutes).toBe(90));
test("watch minimum does not extend night", () =>
	expect(one({ start: 0, end: 1, duty: "watch" })).toEqual({
		id: "A",
		minutes: 45,
		night: 1,
		overtime: 0,
		wages: 905,
		travel: 0,
	}));
test("no reduction to minimum", () =>
	expect(one({ emergency: true, end: 751 })?.minutes).toBe(151));
test("duration cap keeps earliest work after meal", () =>
	expect(one({ start: 720, end: 1600 })).toEqual({
		id: "A",
		minutes: 600,
		night: 30,
		overtime: 120,
		wages: 13350,
		travel: 0,
	}));
test("exact regular threshold", () =>
	expect(one({ end: 1110 })?.overtime).toBe(0));
test("prior splits guaranteed pay", () =>
	expect(one({}, { prior: 361 })?.wages).toBe(2410));
test("prior beyond threshold", () =>
	expect(one({}, { prior: 900 })?.overtime).toBe(120));
test("guarantee uses regular quota in sorted order", () => {
	expect(
		settle({
			rate: 60,
			prior: 300,
			calls: [booking("B", 460, 470), booking("A", 400, 410)],
		})[1]?.overtime,
	).toBe(60);
});
test("holiday overtime stacks with night and lead", () =>
	expect(
		one({ start: 0, end: 120, lead: true }, { prior: 480, holiday: true })
			?.wages,
	).toBe(5640));
test("holiday regular time stays plain", () =>
	expect(one({}, { holiday: true })?.wages).toBe(2400));
test("drive excludes lead", () =>
	expect(one({ duty: "drive", lead: true })?.wages).toBe(1800));
test("round once after adding premiums", () =>
	expect(
		one({ start: 359, end: 480, lead: true }, { prior: 360, rate: 61 })?.wages,
	).toBe(137));
test("no travel before ninety", () => expect(gap(89)).toBe(0));
test("travel at ninety from raw end", () => expect(gap(90)).toBe(700));
test("travel just before six hours", () => expect(gap(359)).toBe(700));
test("six hours excludes drive", () =>
	expect(gap(360, { duty: "drive" })).toBe(0));
test("incoming drive", () =>
	expect(gap(100, {}, { duty: "drive" })).toBe(1100));
test("outgoing drive", () => expect(gap(100, { duty: "drive" })).toBe(1100));
test("early emergency cannot restore watch travel", () =>
	expect(gap(100, { duty: "watch", emergency: true }, { duty: "watch" })).toBe(
		0,
	));
test("later emergency restores watch travel", () =>
	expect(gap(100, { duty: "watch" }, { duty: "watch", emergency: true })).toBe(
		700,
	));
test("cancelled drive neither claims nor interrupts travel", () => {
	expect(
		settle({
			rate: 60,
			calls: [
				booking("A", 0, 10),
				booking("B", 100, 110, { notice: 0, duty: "drive" }),
				booking("C", 120, 130),
			],
		}).map((x) => x.travel),
	).toEqual([0, 0, 700]);
});
test("holiday cap before daily balance", () => {
	expect(
		settle({
			holiday: true,
			rate: 60,
			calls: [
				booking("A", 0, 10),
				booking("B", 100, 110, { duty: "drive" }),
				booking("C", 200, 210),
				booking("D", 300, 310),
			],
		}).map((x) => x.travel),
	).toEqual([0, 800, 700, 0]);
});
test("ordinary day exhausts travel separately from wages", () => {
	expect(
		settle({
			rate: 60,
			calls: [
				booking("A", 400, 410, { duty: "drive" }),
				booking("B", 500, 510),
				booking("C", 600, 610),
			],
		})[2],
	).toEqual({
		id: "C",
		minutes: 120,
		night: 0,
		overtime: 0,
		wages: 120,
		travel: 400,
	});
});
test("first watch alone does not block payment", () =>
	expect(gap(90, { duty: "watch" })).toBe(700));
test("watch following a drive still earns drive amount", () =>
	expect(gap(120, { duty: "drive" }, { duty: "watch" })).toBe(1100));
test("capped work still uses its original end for travel", () => {
	expect(
		settle({
			rate: 60,
			calls: [booking("A", 10, 800), booking("B", 889, 920)],
		})[1]?.travel,
	).toBe(0);
});
test("holiday cap spends only actual travel", () => {
	expect(
		settle({
			holiday: true,
			rate: 60,
			calls: [
				booking("A", 0, 10, { duty: "drive" }),
				booking("B", 100, 110),
				booking("C", 200, 210),
			],
		}).map((x) => x.travel),
	).toEqual([0, 800, 700]);
});
test("short lead watch still earns lead pay on guaranteed minutes", () =>
	expect(one({ duty: "watch", lead: true, end: 605 })?.wages).toBe(990));
