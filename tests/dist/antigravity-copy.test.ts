import { describe, expect, test } from "bun:test";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const plugin = resolve(import.meta.dir, "../../dist/antigravity/astack");
const providers = ".cocode/userdata/providers/antigravity";

function copyStep(): string {
	const text = readFileSync(join(plugin, "README.md"), "utf8");
	const step = /## CoCode[\s\S]*?```sh\n([\s\S]*?)```/.exec(text)?.[1];
	if (step === undefined) throw new Error("the README has no copy step");
	return step;
}

function inScratch(check: (home: string, run: () => number) => void): void {
	const home = mkdtempSync(join(tmpdir(), "astack-agy-copy-"));
	const release = join(home, "release");
	try {
		mkdirSync(join(release, "antigravity"), { recursive: true });
		cpSync(plugin, join(release, "antigravity/astack"), { recursive: true });
		check(
			home,
			() =>
				Bun.spawnSync(["bash", "-c", copyStep()], {
					cwd: release,
					env: { HOME: home, PATH: process.env.PATH ?? "" },
				}).exitCode,
		);
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
}

describe("[control:agy-cocode-copy] the CoCode copy step", () => {
	test("replaces the plugin in each CoCode folder", () => {
		inScratch((home, run) => {
			const roots = ["one", "two"].map((id) =>
				join(home, providers, id, "config"),
			);
			for (const root of roots) mkdirSync(root, { recursive: true });
			const old = join(home, providers, "one/config/plugins/astack");
			mkdirSync(old, { recursive: true });
			writeFileSync(join(old, "stale"), "");
			expect(run()).toBe(0);
			for (const root of roots)
				expect(readdirSync(join(root, "plugins/astack")).sort()).toEqual(
					readdirSync(plugin).sort(),
				);
		});
	});

	test("writes nothing with no CoCode folder", () => {
		inScratch((home, run) => {
			run();
			expect(existsSync(join(home, ".cocode"))).toBe(false);
		});
	});

	test("keeps the old copy in a folder with no release", () => {
		inScratch((home, run) => {
			const old = join(home, providers, "one/config/plugins/astack");
			mkdirSync(old, { recursive: true });
			rmSync(join(home, "release/antigravity"), { recursive: true });
			expect(run()).not.toBe(0);
			expect(existsSync(old)).toBe(true);
		});
	});
});
