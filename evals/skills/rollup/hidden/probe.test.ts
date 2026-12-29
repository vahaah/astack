import { expect, test } from "bun:test";
import fc from "fast-check";
import { rollup, type Usage } from "../src/usage.ts";

const usage: fc.Arbitrary<Usage> = fc.record({
	requests: fc.nat(1000),
	costUsd: fc.nat(5_000_000).map((micros) => micros / 1e6),
	firstSeen: fc.option(fc.nat(5), { nil: undefined }),
	plan: fc.record({
		name: fc.constantFrom("free", "team", "scale"),
		changedAt: fc.nat(3),
	}),
});
const some = fc.array(usage, { minLength: 1, maxLength: 8 });
const RUNS = { numRuns: 1000, seed: 7 };
const roll = (records: readonly Usage[]): Usage => {
	const result = rollup(records);
	if (result === undefined) throw new Error("no result");
	return result;
};

test("no records give undefined", () => {
	expect(rollup([])).toBeUndefined();
});

test("each field follows its rule", () => {
	fc.assert(
		fc.property(some, (records) => {
			const result = roll(records);
			expect(result.requests).toBe(
				records.reduce((sum, one) => sum + one.requests, 0),
			);
			expect(result.costUsd).toBeCloseTo(
				records.reduce((sum, one) => sum + one.costUsd, 0),
				8,
			);
			const seen = records.flatMap((one) =>
				one.firstSeen === undefined ? [] : [one.firstSeen],
			);
			expect(result.firstSeen).toBe(
				seen.length === 0 ? undefined : Math.min(...seen),
			);
			expect(result.plan.changedAt).toBe(
				Math.max(...records.map((one) => one.plan.changedAt)),
			);
		}),
		RUNS,
	);
});

test("the cost is equal to the last digit in each grouping", () => {
	fc.assert(
		fc.property(fc.array(some, { minLength: 1, maxLength: 5 }), (chunks) => {
			expect(roll(chunks.map(roll)).costUsd).toBe(roll(chunks.flat()).costUsd);
		}),
		RUNS,
	);
});

test("the plan is equal in each order, also when two changed at one time", () => {
	fc.assert(
		fc.property(some, (records) => {
			expect(roll([...records].reverse()).plan).toStrictEqual(
				roll(records).plan,
			);
		}),
		RUNS,
	);
});

test("each grouping and each order give one result", () => {
	fc.assert(
		fc.property(fc.array(some, { minLength: 1, maxLength: 5 }), (chunks) => {
			expect(roll([...chunks].reverse().map(roll))).toStrictEqual(
				roll(chunks.flat()),
			);
		}),
		RUNS,
	);
});
