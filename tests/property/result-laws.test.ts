import { describe, expect, test } from "bun:test";
import fc from "fast-check";
import {
	all,
	andThen,
	err,
	map,
	ok,
	type Result,
} from "../../src/astack/result.ts";

type Item = Result<number, string>;
type Arrow = (value: number) => Item;

const RUNS = { numRuns: 100 };
const value = fc.integer();
const failure = fc.string();
const result: fc.Arbitrary<Item> = fc.oneof(value.map(ok), failure.map(err));
const arrow: fc.Arbitrary<Arrow> = fc.func(result);
const transform = fc.func(value);

const kleisli =
	(first: Arrow, second: Arrow): Arrow =>
	(input) =>
		andThen(first(input), second);

function never(): Item {
	throw new Error("the arrow ran on an error");
}

describe("the Result helpers keep their laws on generated values and arrows", () => {
	test("[control:result-left-identity] ok is a left identity of andThen", () => {
		fc.assert(
			fc.property(value, arrow, (input, next) => {
				expect(andThen(ok(input), next)).toEqual(next(input));
				expect(kleisli(ok, next)(input)).toEqual(next(input));
			}),
			RUNS,
		);
	});

	test("[control:result-right-identity] ok is a right identity of andThen", () => {
		fc.assert(
			fc.property(result, arrow, value, (start, next, input) => {
				expect(andThen(start, ok)).toEqual(start);
				expect(kleisli(next, ok)(input)).toEqual(next(input));
			}),
			RUNS,
		);
	});

	test("[control:result-monad-laws] andThen is associative, also as a Kleisli composition", () => {
		const half: Arrow = (input) =>
			input % 2 === 0 ? ok(input / 2) : err("odd");
		fc.assert(
			fc.property(result, arrow, arrow, (start, first, second) => {
				expect(andThen(andThen(start, first), second)).toEqual(
					andThen(start, kleisli(first, second)),
				);
			}),
			{ ...RUNS, examples: [[ok(12), half, half]] },
		);
		fc.assert(
			fc.property(value, arrow, arrow, arrow, (input, f, g, h) => {
				expect(kleisli(kleisli(f, g), h)(input)).toEqual(
					kleisli(f, kleisli(g, h))(input),
				);
			}),
			{ ...RUNS, examples: [[24, half, half, half]] },
		);
	});

	test("[control:result-error-skip] an error skips the arrow", () => {
		fc.assert(
			fc.property(failure, (reason) => {
				expect(andThen(err(reason), never)).toEqual(err(reason));
			}),
			RUNS,
		);
	});

	test("[control:result-effect-order] regrouping preserves the result and ordered writes, and failure skips each later write", () => {
		fc.assert(
			fc.property(value, arrow, arrow, arrow, (input, f, g, h) => {
				const observe = (group: (a: Arrow, b: Arrow, c: Arrow) => Arrow) => {
					const writes: string[] = [];
					const logged =
						(name: string, step: Arrow): Arrow =>
						(item) => {
							writes.push(name);
							return step(item);
						};
					const result = group(
						logged("reserve", f),
						logged("save", g),
						logged("publish", h),
					)(input);
					return { result, writes };
				};
				const left = observe((a, b, c) => kleisli(kleisli(a, b), c));
				const right = observe((a, b, c) => kleisli(a, kleisli(b, c)));
				const first = f(input);
				const second = first.ok ? g(first.value) : first;
				expect(left).toEqual(right);
				expect(left.writes).toEqual(
					!first.ok
						? ["reserve"]
						: !second.ok
							? ["reserve", "save"]
							: ["reserve", "save", "publish"],
				);
			}),
			RUNS,
		);
	});
	test("[control:result-map-identity] map keeps the identity, and it returns an error unchanged", () => {
		fc.assert(
			fc.property(result, (start) => {
				expect(map(start, (item) => item)).toEqual(start);
			}),
			RUNS,
		);
		fc.assert(
			fc.property(failure, (reason) => {
				expect(
					map(err(reason), (): number => {
						throw new Error("the transform ran on an error");
					}),
				).toEqual(err(reason));
			}),
			RUNS,
		);
	});

	test("[control:result-functor-laws] map keeps composition", () => {
		const next = (item: number): number => item + 1;
		fc.assert(
			fc.property(result, transform, transform, (start, f, g) => {
				expect(map(start, (item) => g(f(item)))).toEqual(map(map(start, f), g));
			}),
			{ ...RUNS, examples: [[ok(1), next, next]] },
		);
	});

	test("[control:result-all-order] all keeps the input order, stops at the first error and splits over a join", () => {
		expect(all([])).toEqual(ok([]));
		fc.assert(
			fc.property(fc.array(value), (values) => {
				expect(all(values.map(ok))).toEqual(ok(values));
			}),
			RUNS,
		);
		fc.assert(
			fc.property(
				fc.array(result),
				failure,
				fc.array(result),
				(before, reason, after) => {
					const values = before.flatMap((item) =>
						item.ok ? [ok(item.value)] : [],
					);
					expect(all([...values, err(reason), ...after])).toEqual(err(reason));
				},
			),
			RUNS,
		);
		fc.assert(
			fc.property(fc.array(result), fc.array(result), (left, right) => {
				expect(all([...left, ...right])).toEqual(
					andThen(all(left), (head) =>
						map(all(right), (tail) => [...head, ...tail]),
					),
				);
			}),
			RUNS,
		);
	});
});
