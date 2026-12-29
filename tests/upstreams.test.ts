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

	test("each recorded review names a full commit and a calendar date", () => {
		const reviews = UPSTREAM_NAMES.flatMap((name) => {
			const { reviewed }: Upstream = UPSTREAMS[name];
			return reviewed ? [{ name, ...reviewed }] : [];
		});
		expect(reviews.map(({ name }) => name).sort()).toEqual([
			"mattpocock-skills",
			"pstack",
			"tstack",
		]);
		for (const { commit, date } of reviews) {
			expect(commit).toMatch(/^[0-9a-f]{40}$/);
			expect(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(
				date,
			);
		}
	});

	test("the origin names the path of a subfolder upstream and its commit", () => {
		const lock = frozenLock("pstack");
		expect(upstreamOrigin("pstack")).toBe(
			`${lock.repo}, path ${lock.path}, commit ${lock.commit}, adopted pstack/skills/principle-attack-the-premise from commit e5136d82418d2db3165ea1050d17577cd618cc05, adopted pstack/skills/principle-fix-root-causes from commits e5136d82418d2db3165ea1050d17577cd618cc05 and 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/principle-make-operations-idempotent from commit e5136d82418d2db3165ea1050d17577cd618cc05, adopted pstack/skills/principle-test-behavior-not-implementation from commits e5136d82418d2db3165ea1050d17577cd618cc05 and 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/swarm from commit 99743e9c151c8537cbbf1f98bb38f34ef3368453, adopted pstack/skills/interrogate from commit ab1f702ce8e8b6557edb56b09f52cde8bfb83f17, adopted pstack/skills/why from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/how from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/reflect from commit 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/architect from commit 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/ketchup from commit 16541c6bc1ed6c8d808b2f78a33364003e82b967, adopted pstack/skills/maintain-formal-verification-skill from commit 7b353f78f6ec193bdbe48ed8059444eb09b6878e, adopted pstack/skills/sharpen from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/agents/comment-sicko.md from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/arena from commit ab1f702ce8e8b6557edb56b09f52cde8bfb83f17, adopted pstack/skills/poteto-mode/playbooks/autopilot-full.md from commit ab1f702ce8e8b6557edb56b09f52cde8bfb83f17, adopted pstack/skills/poteto-mode/playbooks/hillclimb.md from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/poteto-mode/playbooks/investigation.md from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/poteto-mode/playbooks/refactoring.md from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/setup-pstack from commit bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7, adopted pstack/skills/poteto-mode/worker.md from commit 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/principle-explain-the-number from commit 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/unslop from commit 2f87c854fe3e2fcda44ca86b46ede35aad3c46b7, adopted pstack/skills/reframe from commit 9e278fe4d4ecd8bfe98b1b79bf4be662efb338cc, adopted pstack/skills/no-prose from commit aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb, adopted pstack/skills/poteto-mode/playbooks/eval.md from commit aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb, adopted pstack/skills/correct from commit e5136d82418d2db3165ea1050d17577cd618cc05, adopted pstack/skills/create-formal-verification-skill from commit 34b1b7c96f09f81a21a6c78f65b7833f7dcb5b24, adopted pstack/skills/statechart from commit eb55343ae3a4756eb49fee9367d1e870992414b4`,
		);
	});

	test("the origin of a root upstream names each adopted skill path with no upstream path", () => {
		const lock = frozenLock("tstack");
		expect(upstreamOrigin("tstack")).toBe(
			`${lock.repo}, commit ${lock.commit}, adopted skills/catch-up from commit 2b470e969b7a34a56a1c602d30539fcecba0efa5, adopted skills/council from commit b4260d887cf22bd26617cdf86847138577d46414, adopted skills/sol-loop from commits b4260d887cf22bd26617cdf86847138577d46414 and 1a1d7b076a633d31a33b2f3b984b7f9a9351246d, adopted skills/full-stop from commit 1b7c50ecfdd85154180fa0282a75a7f635ea451e, adopted skills/leaving-pr-comments from commit 680a65b151827c0844366a1aa03ef419d977dacf, adopted skills/babysit-pr from commit b4260d887cf22bd26617cdf86847138577d46414, adopted skills/full-send from commit 1a1d7b076a633d31a33b2f3b984b7f9a9351246d`,
		);
	});

	test("the origin of mattpocock/skills names each adopted skill path", () => {
		const lock = frozenLock("mattpocock-skills");
		expect(upstreamOrigin("mattpocock-skills")).toBe(
			`${lock.repo}, commit ${lock.commit}, adopted skills/in-progress/chief-of-staff from commit 419dac71f1dfe95e378bc1009f0b0fad2a3cb6ed, adopted skills/engineering/domain-modeling from commits 2b7ab8c9471fad3fca0a9c0c9e1f52153408172b and 9ea1c1c10c8cb59cb34d2f9f3c9f20199c144280, adopted skills/engineering/code-review from commit 665a2d04a818b88e57e5f535f958794134857c25, adopted skills/engineering/implement-spec from commit bc50b96f580a93cca116eb00f8ccba17e9c97ab4, adopted skills/engineering/implement from commit f56ededbf47d58775d2f18985744a6b0b7b06cb9, adopted skills/productivity/handoff from commit 4536c43243015826ff5a107fa6379f3f2419ae6c, adopted skills/productivity/grilling from commit 1fffdf0c54d934d4cde43044cdf7477ec5284dfd, adopted skills/engineering/tdd from commit 5bcbabacf49c8158152a05ce361e0b5b846dd888, adopted skills/engineering/wayfinder from commit 61703f8f71d668e40369940cc95e0d758d02e67b, adopted skills/engineering/setup-matt-pocock-skills from commit 6634aff3416b6cd9cc6ac825ab68349096ff35eb`,
		);
	});
});
