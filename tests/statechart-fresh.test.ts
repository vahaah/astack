import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseRegistry } from "../src/astack/change-proof/registry.ts";
import { REGISTRY_PATH } from "../src/astack/change-proof/rung.ts";
import { modelChart } from "../src/astack/statechart/build.ts";
import { heavyTestTimeout } from "./heavy-test.ts";

const ROOT = resolve(import.meta.dir, "..");
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8");

function viewedModels(): readonly string[] {
	const registry = parseRegistry(read(REGISTRY_PATH));
	if (!registry.ok) throw new Error(registry.error);
	return registry.value.models
		.filter(({ model }) =>
			existsSync(join(ROOT, model.module.replace(/\.tla$/, ".view.json"))),
		)
		.map(({ name }) => name);
}

describe("each stored chart and step table", () => {
	test(
		"[control:sc-fresh] equals a fresh run of its model",
		async () => {
			const names = viewedModels();
			expect(names).toContain("SessionRepo");
			for (const name of names) {
				const built = await modelChart(ROOT, process.env, name);
				if (!built.ok) throw new Error(built.error);
				for (const file of [built.value.chart, built.value.steps])
					expect([file.path, read(file.path)]).toEqual([file.path, file.text]);
			}
		},
		heavyTestTimeout,
	);
});
