import { readFileSync } from "node:fs";
import {
	changedPaths,
	historyGit,
} from "../../src/astack/change-proof/candidate.ts";
import type { Env } from "../../src/astack/process.ts";
import { err, ok, type Result } from "../../src/astack/result.ts";

const NO_DEFAULT_BRANCH =
	"A push proof needs repository.default_branch in the GITHUB_EVENT_PATH payload.";

function eventPayload(path: string | undefined): unknown {
	if (path === undefined || path === "") return undefined;
	try {
		return JSON.parse(readFileSync(path, "utf8"));
	} catch {
		return undefined;
	}
}

function fieldOf(value: unknown, key: string): unknown {
	return typeof value === "object" && value !== null
		? Reflect.get(value, key)
		: undefined;
}

function defaultBranch(payload: unknown): Result<string, string> {
	const branch = fieldOf(fieldOf(payload, "repository"), "default_branch");
	return typeof branch === "string" && branch !== ""
		? ok(branch)
		: err(NO_DEFAULT_BRANCH);
}

function pushStart(root: string, payload: unknown): string | undefined {
	const before = fieldOf(payload, "before");
	if (typeof before !== "string" || !/^[0-9a-f]{40}$/.test(before))
		return undefined;
	const held = historyGit(root, [
		"merge-base",
		"--is-ancestor",
		before,
		"HEAD^",
	]).ok;
	return held ? before : undefined;
}

function localBase(root: string): string | undefined {
	const followed = historyGit(root, [
		"symbolic-ref",
		"--quiet",
		"refs/remotes/origin/HEAD",
	]);
	if (!followed.ok) return undefined;
	const tip = followed.stdout
		.toString("utf8")
		.trim()
		.replace(/^refs\/remotes\//, "");
	if (
		!historyGit(root, ["rev-parse", "--verify", "--quiet", `${tip}^{commit}`])
			.ok
	)
		return undefined;
	const dirty = changedPaths(root, "HEAD");
	const clean = dirty.ok && dirty.value.length === 0;
	if (
		!clean ||
		!historyGit(root, ["merge-base", "--is-ancestor", "HEAD", tip]).ok
	)
		return tip;
	return historyGit(root, ["rev-parse", "--verify", "--quiet", "HEAD^"]).ok
		? "HEAD^"
		: undefined;
}

export function baseRef(
	env: Env,
	root: string,
): Result<string | undefined, string> {
	switch (env.GITHUB_EVENT_NAME) {
		case "pull_request": {
			const base = env.GITHUB_BASE_REF;
			return base === undefined || base === ""
				? err("A pull-request proof needs GITHUB_BASE_REF.")
				: ok(`origin/${base}`);
		}
		case "push": {
			const ref = env.GITHUB_REF ?? "";
			if (ref.startsWith("refs/tags/")) return ok("HEAD^");
			const payload = eventPayload(env.GITHUB_EVENT_PATH);
			const branch = defaultBranch(payload);
			if (!branch.ok) return branch;
			const tip = `origin/${branch.value}`;
			if (ref === `refs/heads/${branch.value}`)
				return ok(pushStart(root, payload) ?? "HEAD^");
			const heldByDefault = historyGit(root, [
				"merge-base",
				"--is-ancestor",
				"HEAD",
				tip,
			]).ok;
			return ok(heldByDefault ? "HEAD^" : tip);
		}
		default:
			return ok(localBase(root));
	}
}
