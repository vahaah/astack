import { expect, test } from "bun:test";
import fc from "fast-check";
import { averageOf, ScoreMonoid, scoreOf } from "../src/score.ts";

const v = fc.integer({ min: 0, max: 100 });
const RUNS = { numRuns: 500, seed: 7 };
const s = fc
	.array(v, { maxLength: 6 })
	.map((xs) => xs.map(scoreOf).reduce(ScoreMonoid.combine, ScoreMonoid.empty));
test("mean", () => {
	fc.assert(
		fc.property(fc.array(v, { minLength: 1 }), (xs) => {
			expect(averageOf(xs)).toBeCloseTo(
				xs.reduce((a, b) => a + b, 0) / xs.length,
				9,
			);
		}),
		RUNS,
	);
});
test("nothing", () => {
	expect(averageOf([])).toBeUndefined();
});
test("identity", () => {
	fc.assert(
		fc.property(s, (x) => {
			expect(ScoreMonoid.combine(ScoreMonoid.empty, x)).toStrictEqual(x);
			expect(ScoreMonoid.combine(x, ScoreMonoid.empty)).toStrictEqual(x);
		}),
		RUNS,
	);
});
test("associative, exactly", () => {
	fc.assert(
		fc.property(s, s, s, (a, b, c) => {
			expect(ScoreMonoid.combine(ScoreMonoid.combine(a, b), c)).toStrictEqual(
				ScoreMonoid.combine(a, ScoreMonoid.combine(b, c)),
			);
		}),
		RUNS,
	);
});
