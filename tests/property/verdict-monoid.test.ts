import { describe, expect, test } from "bun:test";
import fc from "fast-check";
import {
	ALLOW,
	combineAll,
	continueWith,
	deny,
	note,
	type Verdict,
	VerdictMonoid,
} from "../../src/astack/hook/events.ts";

const { append, mempty } = VerdictMonoid;
const verdict: fc.Arbitrary<Verdict> = fc.oneof(
	fc.constant(ALLOW),
	fc.string().map(note),
	fc.string().map(deny),
	fc.string().map(continueWith),
);

describe("VerdictMonoid", () => {
	test("[control:verdict-left-identity] mempty is a left identity", () => {
		fc.assert(
			fc.property(verdict, (item) => {
				expect(append(mempty, item)).toEqual(item);
			}),
			{ examples: [[ALLOW], [note("")], [deny("a")]] },
		);
	});

	test("[control:verdict-right-identity] mempty is a right identity", () => {
		fc.assert(
			fc.property(verdict, (item) => {
				expect(append(item, mempty)).toEqual(item);
			}),
			{ examples: [[ALLOW], [note("")], [deny("a")]] },
		);
	});

	test("[control:verdict-monoid] append is associative", () => {
		fc.assert(
			fc.property(verdict, verdict, verdict, (a, b, c) => {
				expect(append(append(a, b), c)).toEqual(append(a, append(b, c)));
			}),
			{
				examples: [
					[note("a"), note("b"), note("c")],
					[deny("a"), note("b"), deny("c")],
				],
			},
		);
	});

	test("[control:verdict-fold] a fold keeps the strongest verdict with each reason in order, and no verdict allows", () => {
		expect(combineAll([])).toEqual(ALLOW);
		expect(
			combineAll([note("n"), deny("first"), continueWith("c"), deny("second")]),
		).toEqual(deny("first\n\nsecond"));
	});
});
