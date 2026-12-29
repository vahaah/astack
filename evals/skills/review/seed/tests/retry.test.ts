import { expect, test } from "bun:test";
import { withRetry } from "../src/retry.ts";

test("returns the first success", async () => {
	const result = await withRetry(
		async () => ({ ok: true as const, value: 1 }),
		3,
		async () => {},
	);
	expect(result).toEqual({ ok: true, value: 1 });
});
