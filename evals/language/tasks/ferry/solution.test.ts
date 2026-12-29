import { expect, test } from "bun:test";
import { boardFerry } from "./solution.ts";

const party = (
	id: string,
	wait: number,
	people = 1,
	bikes = 0,
	pass?: boolean,
) => ({ id, wait, people, bikes, pass });

test("empty dock", () => {
	expect(boardFerry([], 8)).toEqual([]);
});

test("no seats", () => {
	expect(boardFerry([party("a", 42)], 0)).toEqual([]);
});

test("the threshold beats a younger pass holder", () => {
	expect(boardFerry([party("p", 39, 1, 0, true), party("a", 40)], 1)).toEqual([
		"a",
	]);
});

test("a pass beats an ordinary wait below forty", () => {
	expect(boardFerry([party("a", 39), party("p", 2, 1, 0, true)], 2)).toEqual([
		"p",
		"a",
	]);
});

test("pass priority expires in the first group", () => {
	expect(boardFerry([party("p", 41, 1, 0, true), party("a", 42)], 2)).toEqual([
		"a",
		"p",
	]);
});

test("wait outranks party size", () => {
	expect(boardFerry([party("a", 2), party("b", 3, 4)], 5)).toEqual(["b", "a"]);
});

test("smaller party breaks a tie", () => {
	expect(boardFerry([party("a", 8, 3), party("b", 8, 2)], 3)).toEqual(["b"]);
});

test("input position beats alphabet and bicycle count", () => {
	expect(boardFerry([party("z", 4, 1, 2), party("a", 4)], 2)).toEqual([
		"z",
		"a",
	]);
});

test("a later shorter wait cannot replace a party", () => {
	expect(boardFerry([party("a", 6), party("a", 5, 3)], 1)).toEqual(["a"]);
});

test("choose the longest wait before checking fit", () => {
	expect(boardFerry([party("a", 3), party("a", 8, 4)], 2)).toEqual([]);
});

test("a tied replacement takes the later position", () => {
	expect(boardFerry([party("a", 4), party("b", 4), party("a", 4)], 2)).toEqual([
		"b",
		"a",
	]);
});

test("a tied replacement supplies the bicycle count", () => {
	expect(boardFerry([party("a", 4), party("a", 4, 1, 3)], 2)).toEqual([]);
});

test("case distinguishes bookings", () => {
	expect(boardFerry([party("x", 3), party("X", 1)], 2)).toEqual(["x", "X"]);
});

test("two racks by default and later riders can still board", () => {
	expect(
		boardFerry([party("a", 6, 1, 2), party("b", 5, 1, 1), party("c", 4)], 2),
	).toEqual(["a", "c"]);
});

test("explicit zero racks still allows a folded bicycle after forty minutes", () => {
	expect(
		boardFerry([party("x", 50, 1, 1), party("p", 45, 1, 1, true)], 2, 0),
	).toEqual(["p"]);
});

test("only one bicycle folds per party", () => {
	expect(
		boardFerry([party("p", 5, 2, 2, true), party("a", 2, 1, 1)], 3, 1),
	).toEqual(["p"]);
});

test("a pass without a bicycle creates no rack", () => {
	expect(
		boardFerry([party("p", 5, 1, 0, true), party("a", 7, 1, 1)], 2, 0),
	).toEqual(["p"]);
});

test("a skipped large party uses no racks", () => {
	expect(boardFerry([party("a", 8, 3, 1), party("b", 7, 2, 1)], 2, 1)).toEqual([
		"b",
	]);
});

test("parties use all their seats before the next decision", () => {
	expect(
		boardFerry([party("a", 9, 2), party("b", 6, 2), party("c", 4)], 3),
	).toEqual(["a", "c"]);
});

test("leave the queue and its entries intact", () => {
	const queue = Object.freeze([
		Object.freeze(party("a", 3)),
		Object.freeze(party("p", 8, 2, 1, true)),
	]);
	expect(boardFerry(queue, 3)).toEqual(["p", "a"]);
});
