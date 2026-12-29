import { expect, test } from "bun:test";
import fc from "fast-check";
import { normalizeHeading } from "../../src/astack/headings.ts";

const heading = fc.oneof(
	fc.string(),
	fc.string({
		unit: fc.constantFrom("a", "B", "7", " ", "&", "-", "É", "İ", "\n"),
	}),
);

test("[control:heading-idempotent] a normalized heading normalizes to itself", () => {
	fc.assert(
		fc.property(heading, (text) => {
			const once = normalizeHeading(text);
			expect(normalizeHeading(once)).toBe(once);
		}),
		{ numRuns: 500 },
	);
});
