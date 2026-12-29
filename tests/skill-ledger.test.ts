import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import {
	changedSince,
	type LedgerEntry,
	lastScored,
	parseLedger,
	skillTrees,
} from "../scripts/lib/skill-ledger.ts";

const ROOT = resolve(import.meta.dir, "..");
const TREE = "0123456789abcdef";
const entry: LedgerEntry = {
	skill: "types",
	tree: TREE,
	date: "2026-12-29",
	verdict: "trim",
	evidence: "evals/skills/results/a.json",
};

describe("the skill eval ledger", () => {
	test("[control:se-changed] a text with no entry or with another hash is a finding, and the last entry of a skill counts", () => {
		const trees = new Map([
			["plan", TREE],
			["types", TREE],
		]);
		expect(changedSince(trees, [entry])).toEqual([
			"plan: the ledger has no entry",
		]);
		const old = { ...entry, tree: "fedcba9876543210" };
		expect(changedSince(new Map([["types", TREE]]), [entry, old])).toEqual([
			"types: the text changed after its entry of 2026-12-29",
		]);
		expect(changedSince(new Map([["types", TREE]]), [old, entry])).toEqual([]);
	});

	test("[control:se-parse] a scored entry needs a result file, and each field is required", () => {
		const parsed = (change: object) =>
			parseLedger(JSON.stringify([{ ...entry, ...change }])).ok;
		expect(parsed({})).toBe(true);
		expect(parsed({ evidence: "it felt better" })).toBe(false);
		expect(parsed({ verdict: "mechanical", evidence: "a cut duplicate" })).toBe(
			true,
		);
		expect(parsed({ verdict: "fine" })).toBe(false);
		expect(parsed({ tree: "x" })).toBe(false);
		expect(parseLedger("{").ok).toBe(false);
	});

	test("[control:se-audit] a mechanical entry is no eval, and an old eval is due", () => {
		const trees = new Map([
			["plan", TREE],
			["types", TREE],
		]);
		const mechanical: LedgerEntry = {
			...entry,
			skill: "plan",
			verdict: "mechanical",
			evidence: "a link",
		};
		expect(lastScored(trees, [entry, mechanical], "2026-12-30", 90)).toEqual([
			"plan: no eval yet",
		]);
		expect(lastScored(trees, [entry], "2027-06-01", 90)).toEqual([
			"plan: no eval yet",
			"types: last eval on 2026-12-29",
		]);
	});

	test("[control:se-tree] the hash covers each skill of this repo", () => {
		const trees = skillTrees(ROOT);
		expect(trees.size).toBe(28);
		expect(new Set(trees.values()).size).toBe(28);
	});

	test("[control:se-cli] an unknown argument exits 2, and the plain check gives advice only", () => {
		const run = (...args: string[]) =>
			spawnSync(process.execPath, ["scripts/check-skill-evals.ts", ...args], {
				cwd: ROOT,
				encoding: "utf8",
			});
		expect(run("--nope").status).toBe(2);
		const typo = run(
			"--record",
			"types",
			"trim",
			"evals/skills/results/typo.json",
		);
		expect(typo.status).toBe(2);
		expect(typo.stderr).toContain("typo.json is missing");
		expect(run().status).toBe(0);
	});
});
