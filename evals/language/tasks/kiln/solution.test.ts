import { expect, test } from "bun:test";
import { kilnPrice } from "./solution.ts";

test("zero pieces precede the rush limit", () => {
	expect(kilnPrice(0, 91, "raw", false, true)).toBe("empty");
});

test("zero minutes precede capacity", () => {
	expect(kilnPrice(13, 0, "raw", false)).toBe("empty");
});

test("a full raw load fits the base fee", () => {
	expect(kilnPrice(12, 30, "raw", false)).toBe(325);
});

test("one too many raw pieces", () => {
	expect(kilnPrice(13, 30, "raw", false)).toBe("split");
});

test("glazed capacity takes priority over the rush limit", () => {
	expect(kilnPrice(9, 95, "glaze", false, true)).toBe("split");
});

test("a full glaze load pays for every piece", () => {
	expect(kilnPrice(8, 5, "glaze", false)).toBe(701);
});

test("members still face the rush limit", () => {
	expect(kilnPrice(3, 91, "raw", true, true)).toBe("slow");
});

test("ordinary service has no rush limit", () => {
	expect(kilnPrice(1, 91, "raw", false)).toBe(725);
});

test("rush can take exactly ninety minutes", () => {
	expect(kilnPrice(1, 90, "raw", false, true)).toBe(807);
});

test("a minute into the first extra block", () => {
	expect(kilnPrice(1, 31, "raw", false)).toBe(405);
});

test("an exact extra block", () => {
	expect(kilnPrice(1, 45, "raw", false)).toBe(405);
});

test("a partial second block", () => {
	expect(kilnPrice(2, 46, "raw", false)).toBe(485);
});

test("membership includes time and glaze", () => {
	expect(kilnPrice(3, 45, "glaze", true)).toBe(437);
});

test("a fractional rush charge rounds up", () => {
	expect(kilnPrice(2, 8, "raw", false, true)).toBe(407);
});

test("rush uses the member price", () => {
	expect(kilnPrice(1, 31, "glaze", true, true)).toBe(453);
});

test("credit comes after rush", () => {
	expect(kilnPrice(1, 20, "raw", false, true, 80)).toBe(327);
});

test("excess credit stops at the minimum", () => {
	expect(kilnPrice(2, 15, "raw", true, false, 500)).toBe(200);
});

test("the discount rounds down even with four fifths left", () => {
	expect(kilnPrice(2, 20, "glaze", true)).toBe(336);
});
