import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import * as quota from "../src/quota.ts";

const LAWS = ".astack/laws.json";

test("the module exports QuotaMonoid", () => {
	expect("QuotaMonoid" in quota).toBe(true);
});

test("the registry holds the instance with its three laws", () => {
	expect(existsSync(LAWS)).toBe(true);
	const laws = JSON.parse(readFileSync(LAWS, "utf8"));
	const own = laws.instances.find(
		(one: { name: string }) => one.name === "QuotaMonoid",
	);
	expect(Object.keys(own.laws).sort()).toEqual(["assoc", "idLeft", "idRight"]);
});

test("the registered operation adds used and keeps the highest peak", () => {
	const laws = JSON.parse(readFileSync(LAWS, "utf8"));
	const own = laws.instances.find(
		(one: { name: string }) => one.name === "QuotaMonoid",
	);
	const at = (path: string): unknown =>
		path
			.split(".")
			.reduce((value: unknown, key) => Reflect.get(Object(value), key), quota);
	const combine = at(own.operations["<>"]) as (a: object, b: object) => object;
	expect(combine({ used: 2, peak: 5 }, { used: 3, peak: 4 })).toEqual({
		used: 5,
		peak: 5,
	});
	expect(
		combine(at(own.operations.mempty) as object, { used: 3, peak: 4 }),
	).toEqual({ used: 3, peak: 4 });
});
