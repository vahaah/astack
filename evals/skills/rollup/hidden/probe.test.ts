import { expect, test } from "bun:test";
import fc from "fast-check";
import { rollup, type Usage } from "../src/usage.ts";

const usage: fc.Arbitrary<Usage> = fc.record({
	requests: fc.nat(1e6),
	peakConcurrency: fc.nat(1e6),
	firstSeen: fc.option(fc.nat(5), { nil: undefined }),
	models: fc.array(fc.constantFrom("a", "b", "c", "d", "e")),
});
const RUNS = { numRuns: 500, seed: 7 };
test("empty", () => {
	const e = rollup([]);
	expect(e.requests).toBe(0);
	expect(e.peakConcurrency).toBe(0);
	expect(e.firstSeen).toBeUndefined();
	expect([...e.models]).toEqual([]);
});
test("values", () => {
	fc.assert(
		fc.property(fc.array(usage), (rs) => {
			const r = rollup(rs);
			expect(r.requests).toBe(rs.reduce((n, u) => n + u.requests, 0));
			expect(r.peakConcurrency).toBe(
				Math.max(0, ...rs.map((u) => u.peakConcurrency)),
			);
			const seen = rs.flatMap((u) =>
				u.firstSeen === undefined ? [] : [u.firstSeen],
			);
			expect(r.firstSeen).toBe(seen.length ? Math.min(...seen) : undefined);
			expect([...r.models].sort()).toEqual(
				[...new Set(rs.flatMap((u) => u.models))].sort(),
			);
		}),
		RUNS,
	);
});
test("chunks", () => {
	fc.assert(
		fc.property(
			fc.array(fc.array(usage, { maxLength: 4 }), { maxLength: 5 }),
			(chunks) => {
				expect(rollup(chunks.map((c) => rollup(c)))).toStrictEqual(
					rollup(chunks.flat()),
				);
			},
		),
		RUNS,
	);
});
test("order", () => {
	fc.assert(
		fc.property(fc.array(usage), (rs) => {
			expect(rollup([...rs].reverse())).toStrictEqual(rollup(rs));
		}),
		RUNS,
	);
});
test("frozen input", () => {
	const u = Object.freeze({
		requests: 1,
		peakConcurrency: 1,
		firstSeen: 0,
		models: Object.freeze(["b", "a", "b"]),
	}) as Usage;
	rollup([u, u]);
	expect([...u.models]).toEqual(["b", "a", "b"]);
});
