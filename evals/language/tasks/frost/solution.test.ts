import { expect, test } from "bun:test";
import { frostStarts } from "./solution.ts";

test("empty log", () => {
	expect(frostStarts([])).toEqual([]);
});

test("the default counts zero as cold", () => {
	expect(frostStarts([1, 0, -2, 0])).toEqual([3]);
});

test("one cold minute can suffice", () => {
	expect(frostStarts([0], 1)).toEqual([0]);
});

test("a longer configured run", () => {
	expect(frostStarts([-4, -4, -4, -4, -4, -4], 6)).toEqual([5]);
});

test("positive temperatures break a cold run", () => {
	expect(frostStarts([-1, -1, 1, 0, 0, 0])).toEqual([5]);
});

test("minus five starts immediately", () => {
	expect(frostStarts([-5], 6)).toEqual([0]);
});

test("severe cold does not retrigger an active alarm", () => {
	expect(frostStarts([-6, -6, -7, 0, 0, 0])).toEqual([0]);
});

test("an inherited alarm has no opening event", () => {
	expect(frostStarts([-9, -8], 1, true)).toEqual([]);
});

test("two threes end an inherited alarm", () => {
	expect(frostStarts([3, 3, -5], 3, true)).toEqual([2]);
});

test("one warm reading cannot switch off", () => {
	expect(frostStarts([-6, 9, -5])).toEqual([0]);
});

test("two degrees breaks a warm run", () => {
	expect(frostStarts([4, 2, 3, -5], 1, true)).toEqual([]);
});

test("a single miss bridges cold readings", () => {
	expect(frostStarts([0, null, -1, null, 0])).toEqual([4]);
});

test("a single miss bridges warm readings", () => {
	expect(frostStarts([3, null, 3, -5], 2, true)).toEqual([3]);
});

test("two misses erase the cold count", () => {
	expect(frostStarts([0, 0, null, null, 0, 0, 0])).toEqual([6]);
});

test("two misses erase warmth but keep the alarm on", () => {
	expect(frostStarts([3, null, null, 3, -9], 2, true)).toEqual([]);
});

test("three misses switch off before the next reading", () => {
	expect(frostStarts([null, null, null, -5], 3, true)).toEqual([3]);
});

test("a longer gap stays off until a fresh run completes", () => {
	expect(frostStarts([-9, null, null, null, null, 0, 0], 2)).toEqual([0, 6]);
});

test("neither temperature count leaks into a later cycle", () => {
	const log = Object.freeze([0, 0, 4, 4, 0, 0, 4, -9]);
	expect(frostStarts(log, 2)).toEqual([1, 5]);
});
