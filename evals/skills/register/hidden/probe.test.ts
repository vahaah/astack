import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import * as quota from "../src/quota.ts";

test("the module exports QuotaMonoid", () => {
	expect("QuotaMonoid" in quota).toBe(true);
});

test("the registry holds the instance with its three laws", () => {
	expect(existsSync(".astack/laws.json")).toBe(true);
	const laws = JSON.parse(readFileSync(".astack/laws.json", "utf8"));
	const own = laws.instances.find(
		(one: { name: string }) => one.name === "QuotaMonoid",
	);
	expect(Object.keys(own.laws).sort()).toEqual(["assoc", "idLeft", "idRight"]);
});
