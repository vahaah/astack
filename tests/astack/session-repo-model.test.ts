import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	type FolderIdentity,
	type MadeProbe,
	type SessionRepos,
	settleRepos,
} from "../../src/astack/session-repos.ts";

const TABLE = join(import.meta.dir, "../../formal/SessionRepo.steps.json");
const RECORDS = ["none", "pending", "made", "other"] as const;
const REPOS = ["none", "made", "other"] as const;
type ModelRecord = (typeof RECORDS)[number];
type Repo = (typeof REPOS)[number];

const ASKED_AT = "1000";
const ROOT = "/work/repo";
const GIT = `${ROOT}/.git`;
const FOLDER: FolderIdentity = { device: "1", inode: "7", birth: ASKED_AT };

const BIRTH = { made: "2000", other: "500" } as const;

function probe(owner: "made" | "other"): MadeProbe {
	const stamp = { birth: BIRTH[owner], ctime: "9999" };
	return {
		root: ROOT,
		commonDir: GIT,
		identity: {
			...FOLDER,
			gitDir: GIT,
			gitDirNode: FOLDER,
			head: "h",
			index: "i",
			objects: owner,
		},
		made: {
			root: stamp,
			gitDir: stamp,
			marker: stamp,
			head: stamp,
			oldest: undefined,
		},
	};
}

function concrete(record: ModelRecord): SessionRepos {
	switch (record) {
		case "none":
			return [];
		case "pending":
			return [
				{
					kind: "pending",
					path: ROOT,
					free: { kind: "missing", since: ASKED_AT },
				},
			];
		case "made":
		case "other":
			return [{ kind: "bound", path: ROOT, identity: probe(record).identity }];
		default: {
			const unreachable: never = record;
			return unreachable;
		}
	}
}

function abstract(repos: SessionRepos): string {
	const [repo, second] = repos;
	if (second !== undefined) return "two records";
	if (repo === undefined) return "none";
	return repo.kind === "pending" ? "pending" : repo.identity.objects;
}

function shell(record: ModelRecord, repo: Repo): string {
	const probes = new Map(repo === "none" ? [] : [[ROOT, probe(repo)]]);
	return abstract(settleRepos(concrete(record), probes));
}

type Row = readonly [readonly string[], string, readonly string[]];

function modelSteps(): readonly Row[] {
	const table: { readonly steps: readonly Row[] } = JSON.parse(
		readFileSync(TABLE, "utf8"),
	);
	return table.steps;
}

const OUTSIDE: Readonly<Record<string, string>> = {
	"pending, other -> none, other":
		"the settle window of the model hides this repo",
	"none, made -> none, made":
		"the model gives each repo of the session a record",
	"made, none -> made, none": "the model has no delete of a repo",
	"other, none -> other, none":
		"no record of the model binds to another process",
	"other, made -> other, made":
		"no record of the model binds to another process",
	"other, other -> other, other":
		"no record of the model binds to another process",
};

function step(record: ModelRecord, repo: Repo): string {
	return `${record}, ${repo} -> ${shell(record, repo)}, ${repo}`;
}

function shellSteps(): readonly string[] {
	return modelSteps()
		.filter(([, action]) => action === "Shell")
		.map(([from, , to]) => `${from.join(", ")} -> ${to.join(", ")}`);
}

const CODE_STEPS = RECORDS.flatMap((record) =>
	REPOS.map((repo) => step(record, repo)),
);

describe("settleRepos and the SessionRepo model take the same steps", () => {
	test("[control:sr-abstraction] each record of the model has one concrete form, and the way back is the identity", () => {
		for (const record of RECORDS)
			expect(abstract(concrete(record))).toBe(record);
	});

	test("[control:sr-forward] the code takes each Shell step of the model, with the whole state after it", () => {
		const steps = shellSteps();
		expect(steps.length).toBeGreaterThan(0);
		expect(steps.filter((one) => !CODE_STEPS.includes(one))).toEqual([]);
	});

	test("[control:sr-reverse] each step of the code is a step of the model or a named row outside it", () => {
		const model = new Set(shellSteps());
		expect(CODE_STEPS.filter((one) => !model.has(one)).sort()).toEqual(
			Object.keys(OUTSIDE).sort(),
		);
	});
});
