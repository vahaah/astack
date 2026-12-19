import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	UPSTREAM_NAMES,
	UPSTREAMS,
	type Upstream,
	type UpstreamName,
	upstreamLicense,
	upstreamOrigin,
} from "../scripts/lib/upstreams.ts";
import { SCANNED_UPSTREAMS } from "./upstream-runs.ts";

const root = join(import.meta.dir, "..");

type LockEntry = {
	readonly name: string;
	readonly repo: string;
	readonly path: string;
	readonly commit: string;
};

function isLockEntry(value: unknown): value is LockEntry {
	return (
		typeof value === "object" &&
		value !== null &&
		"name" in value &&
		typeof value.name === "string" &&
		"repo" in value &&
		typeof value.repo === "string" &&
		"path" in value &&
		typeof value.path === "string" &&
		"commit" in value &&
		typeof value.commit === "string"
	);
}

function frozenLock(name: UpstreamName): LockEntry {
	const lock: unknown = JSON.parse(
		readFileSync(join(root, "upstream/lock.json"), "utf8"),
	);
	const sources: unknown[] =
		typeof lock === "object" &&
		lock !== null &&
		"sources" in lock &&
		Array.isArray(lock.sources)
			? lock.sources
			: [];
	const entry = sources.filter(isLockEntry).find((item) => item.name === name);
	if (entry === undefined)
		throw new Error(`upstream/lock.json has no entry for ${name}`);
	return entry;
}

function frozenLicense(name: UpstreamName): string {
	return readFileSync(join(root, "upstream", name, "LICENSE"), "utf8");
}

describe("the upstream registry", () => {
	test("names each upstream whose text the run scan reads, and no other", () => {
		expect([...UPSTREAM_NAMES].sort()).toEqual([...SCANNED_UPSTREAMS].sort());
	});

	test.each(UPSTREAM_NAMES)(
		"%s: the copyright line equals the one of the frozen LICENSE",
		(name) => {
			const { copyright }: Upstream = UPSTREAMS[name];
			const line = frozenLicense(name)
				.split("\n")
				.find((entry) => entry.startsWith("Copyright "));
			expect(copyright).toBe(line ?? "no copyright line");
		},
	);

	test.each(UPSTREAM_NAMES)(
		"%s: the licence text equals the frozen LICENSE byte for byte",
		(name) => {
			expect(upstreamLicense(name)).toBe(frozenLicense(name));
		},
	);

	test.each(UPSTREAM_NAMES)(
		"%s: the repo, the path and the commit equal the frozen lock entry",
		(name) => {
			const { repo, path, commit }: Upstream = UPSTREAMS[name];
			const lock = frozenLock(name);
			expect({ repo, path, commit }).toEqual({
				repo: lock.repo,
				path: lock.path,
				commit: lock.commit,
			});
		},
	);

	test("the origin names the path of a subfolder upstream and its commit", () => {
		const lock = frozenLock("pstack");
		expect(upstreamOrigin("pstack")).toBe(
			`${lock.repo}, path ${lock.path}, commit ${lock.commit}, adopted pstack/skills/principle-attack-the-premise from commit e5136d82418d2db3165ea1050d17577cd618cc05, adopted pstack/skills/principle-fix-root-causes from commit e5136d82418d2db3165ea1050d17577cd618cc05, adopted pstack/skills/principle-make-operations-idempotent from commit e5136d82418d2db3165ea1050d17577cd618cc05, adopted pstack/skills/principle-test-behavior-not-implementation from commit e5136d82418d2db3165ea1050d17577cd618cc05, adopted pstack/skills/swarm from commit 99743e9c151c8537cbbf1f98bb38f34ef3368453, adopted pstack/skills/interrogate from commit ab1f702ce8e8b6557edb56b09f52cde8bfb83f17, adopted pstack/skills/why from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/how from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/reflect from commit 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/architect from commit 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7`,
		);
	});

	test("the origin of a root upstream names each adopted skill path with no upstream path", () => {
		const lock = frozenLock("tstack");
		expect(upstreamOrigin("tstack")).toBe(
			`${lock.repo}, commit ${lock.commit}, adopted skills/catch-up from commit 2b470e969b7a34a56a1c602d30539fcecba0efa5, adopted skills/council from commit b4260d887cf22bd26617cdf86847138577d46414, adopted skills/sol-loop from commit b4260d887cf22bd26617cdf86847138577d46414, adopted skills/full-stop from commit 1b7c50ecfdd85154180fa0282a75a7f635ea451e, adopted skills/leaving-pr-comments from commit 680a65b151827c0844366a1aa03ef419d977dacf`,
		);
	});

	test("the origin of an upstream at the repo root names no path", () => {
		const lock = frozenLock("mattpocock-skills");
		expect(upstreamOrigin("mattpocock-skills")).toBe(
			`${lock.repo}, commit ${lock.commit}`,
		);
	});
});
