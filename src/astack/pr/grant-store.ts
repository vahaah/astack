import {
	existsSync,
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { Env } from "../process.ts";
import { err, ok, type Result } from "../result.ts";
import { sessionFileName, stateDir } from "../state.ts";
import { type FullStopRecord, type MergeGrant, NO_GRANT } from "./grant.ts";
import {
	type EndCause,
	type LastingGrant,
	NO_LASTING,
} from "./lasting-grant.ts";

export type GrantStore =
	| { readonly kind: "none" }
	| { readonly kind: "file"; readonly path: string };

export type GrantSaveStop = { readonly path: string; readonly message: string };

export function grantStore(env: Env, session: string | undefined): GrantStore {
	const dir = stateDir(env);
	const name = session === undefined ? undefined : sessionFileName(session);
	return dir && name
		? { kind: "file", path: join(dir, "merge-grants", `${name}.json`) }
		: { kind: "none" };
}

function failed(path: string, error: unknown): Result<never, GrantSaveStop> {
	return err({
		path,
		message: error instanceof Error ? error.message : String(error),
	});
}

export function saveGrant(
	grant: MergeGrant,
	store: GrantStore,
	ownerInput?: string,
): Result<void, GrantSaveStop> {
	if (store.kind === "none") return ok(undefined);
	const { path } = store;
	try {
		if (grant.kind === "none") {
			rmSync(path, { force: true });
			return ok(undefined);
		}
		mkdirSync(dirname(path), { recursive: true });
		const temporary = `${path}.${process.pid}.tmp`;
		writeFileSync(temporary, JSON.stringify({ ...grant, ownerInput }));
		renameSync(temporary, path);
		return ok(undefined);
	} catch (error) {
		return failed(path, error);
	}
}

function fullStopPath(path: string): string {
	return path.replace(/\.json$/, ".full-stop");
}

export function saveFullStop(
	fullStop: boolean,
	store: GrantStore,
): Result<void, GrantSaveStop> {
	if (store.kind === "none") return ok(undefined);
	const path = fullStopPath(store.path);
	try {
		if (!fullStop) {
			rmSync(path, { force: true });
			return ok(undefined);
		}
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, "");
		return ok(undefined);
	} catch (error) {
		return failed(path, error);
	}
}

export function loadFullStop(store: GrantStore): FullStopRecord {
	if (store.kind === "none") return "unknown";
	return existsSync(fullStopPath(store.path)) ? "present" : "absent";
}

function parseGrant(value: unknown): MergeGrant {
	if (typeof value !== "object" || value === null) return NO_GRANT;
	if ("kind" in value && value.kind === "any") return { kind: "any" };
	if (
		"kind" in value &&
		value.kind === "prs" &&
		"numbers" in value &&
		Array.isArray(value.numbers)
	) {
		const numbers = value.numbers.filter(
			(entry): entry is number => typeof entry === "number",
		);
		return numbers.length > 0 ? { kind: "prs", numbers } : NO_GRANT;
	}
	return NO_GRANT;
}

export function loadGrant(
	store: GrantStore,
	ownerInput?: string,
): Result<MergeGrant, never> {
	if (store.kind === "none") return ok(NO_GRANT);
	try {
		const raw: unknown = JSON.parse(readFileSync(store.path, "utf8"));
		if (
			typeof raw !== "object" ||
			raw === null ||
			Reflect.get(raw, "ownerInput") !== ownerInput
		)
			return ok(NO_GRANT);
		return ok(parseGrant(raw));
	} catch {
		return ok(NO_GRANT);
	}
}

function lastingPath(path: string): string {
	return path.replace(/\.json$/, ".lasting");
}

export function saveLasting(
	grant: LastingGrant,
	store: GrantStore,
): Result<void, GrantSaveStop> {
	if (store.kind === "none") return ok(undefined);
	const path = lastingPath(store.path);
	try {
		if (grant.prs.length === 0 && grant.ended.length === 0) {
			rmSync(path, { force: true });
			return ok(undefined);
		}
		mkdirSync(dirname(path), { recursive: true });
		const temporary = `${path}.${process.pid}.tmp`;
		writeFileSync(temporary, JSON.stringify(grant));
		renameSync(temporary, path);
		return ok(undefined);
	} catch (error) {
		return failed(path, error);
	}
}

const END_CAUSES: readonly EndCause[] = ["hold", "unread", "machine"];

function fieldOf(value: unknown, key: string): unknown {
	return typeof value === "object" && value !== null
		? Reflect.get(value, key)
		: undefined;
}

function rowsOf(value: unknown, key: string): readonly unknown[] {
	const rows = fieldOf(value, key);
	return Array.isArray(rows) ? rows : [];
}

function parseLasting(value: unknown): LastingGrant {
	const message = fieldOf(value, "message");
	const repo = fieldOf(value, "repo");
	if (typeof message !== "string" || typeof repo !== "string")
		return NO_LASTING;
	return {
		message,
		repo,
		prs: rowsOf(value, "prs").flatMap((row) => {
			const number = fieldOf(row, "number");
			const since = fieldOf(row, "since");
			return typeof number === "number" && typeof since === "number"
				? [{ number, since }]
				: [];
		}),
		ended: rowsOf(value, "ended").flatMap((row) => {
			const number = fieldOf(row, "number");
			const cause = END_CAUSES.find((one) => one === fieldOf(row, "cause"));
			return typeof number === "number" && cause ? [{ number, cause }] : [];
		}),
	};
}

export function loadLasting(store: GrantStore): LastingGrant {
	if (store.kind === "none") return NO_LASTING;
	try {
		return parseLasting(
			JSON.parse(readFileSync(lastingPath(store.path), "utf8")),
		);
	} catch {
		return NO_LASTING;
	}
}
