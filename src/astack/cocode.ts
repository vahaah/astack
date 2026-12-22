import { createHash } from "node:crypto";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { Env } from "./process.ts";

export function coCodeSession(env: Env): boolean {
	return (
		env.CLAUDE_CODE_ENTRYPOINT === "cocode" ||
		(env.COCODE_THREAD_ID !== undefined &&
			(env.CLAUDE_CODE_ENTRYPOINT?.startsWith("sdk") === true ||
				env.CLAUDE_CODE_SESSION_ATTENDED === "0"))
	);
}

const ACTIVE_RUN = `
WITH active AS (
	SELECT * FROM orchestration_v2_projection_runs
	WHERE thread_id = ? AND status = 'running'
), latest AS (
	SELECT i.* FROM orchestration_v2_projection_turn_items i
	JOIN active r USING (thread_id, run_id)
	WHERE i.type IN ('user_message', 'notification')
	ORDER BY i.ordinal DESC LIMIT 1
), input AS (
SELECT r.thread_id, r.run_id, a.attempt_id, i.type, i.payload_json
FROM active r
JOIN orchestration_v2_projection_threads t USING (thread_id)
JOIN orchestration_v2_projection_run_attempts a USING (thread_id, run_id)
JOIN latest i USING (thread_id, run_id)
WHERE (SELECT count(*) FROM active) = 1
AND a.status = 'running' AND a.attempt_id = json_extract(r.payload_json, '$.activeAttemptId')
AND json_extract(a.payload_json, '$.nativeThreadId') = ?
AND json_type(t.payload_json, '$.lineage.parentThreadId') = 'null'
AND json_extract(t.payload_json, '$.lineage.relationshipToParent') IS NULL
AND json_extract(t.payload_json, '$.workflowRun') IS NULL
AND json_extract(t.payload_json, '$.delegatedFrom') IS NULL
AND json_extract(t.payload_json, '$.linkOrigin') IS NULL
AND json_extract(r.payload_json, '$.delegatedTaskId') IS NULL
AND json_extract(r.payload_json, '$.restartContinuationOfRunId') IS NULL
AND json_extract(r.payload_json, '$.manualContinuationOfRunId') IS NULL
AND json_extract(r.payload_json, '$.usageLimitContinuationOfRunId') IS NULL
)
`;

const OWNER_INPUT = `${ACTIVE_RUN}
SELECT m.message_id, i.attempt_id
FROM input i
JOIN orchestration_v2_projection_messages m USING (thread_id, run_id)
WHERE i.type = 'user_message'
AND m.message_id = json_extract(i.payload_json, '$.messageId') AND m.role = 'user'
AND json_extract(m.payload_json, '$.createdBy') = 'user'
AND json_extract(m.payload_json, '$.creationSource') IN ('web', 'mobile')
AND json_extract(m.payload_json, '$.scheduledTaskId') IS NULL
AND json_extract(m.payload_json, '$.senderThreadId') IS NULL
AND json_extract(m.payload_json, '$.linkedSender') IS NULL
AND json_extract(m.payload_json, '$.notification') IS NULL
AND json_extract(m.payload_json, '$.delegatedCompletion') IS NULL
AND json_extract(m.payload_json, '$.idleCompaction') IS NULL
AND json_extract(m.payload_json, '$.workflowScript') IS NULL
AND (? IS NULL OR json_extract(m.payload_json, '$.text') = ?)
`;

const NOTIFICATION_WAKE = `${ACTIVE_RUN}
SELECT attempt_id FROM input WHERE type = 'notification'
`;

const OWNER_ACTS = `
WITH acts AS (
	SELECT message_id AS act_id, created_at AS at
	FROM orchestration_v2_projection_messages
	WHERE thread_id = ? AND role = 'user'
	AND json_extract(payload_json, '$.createdBy') IS NOT 'agent'
	UNION ALL
	SELECT json_extract(payload_json, '$.id'), json_extract(payload_json, '$.startedAt')
	FROM orchestration_v2_projection_turn_items
	WHERE thread_id = ? AND type = 'run_interrupt_request'
)
`;

const NEWEST_ACT = `${OWNER_ACTS}
SELECT act_id FROM acts ORDER BY at DESC, act_id DESC LIMIT 1
`;

const ACT_BEFORE = `${OWNER_ACTS}
SELECT act_id FROM acts
WHERE (at, act_id) < (SELECT at, act_id FROM acts WHERE act_id = ?)
ORDER BY at DESC, act_id DESC LIMIT 1
`;

function digest(...parts: readonly string[]): string {
	return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

function readThread<T>(
	env: Env,
	session: string,
	read: (db: DatabaseSync, thread: string) => T | undefined,
): T | undefined {
	const thread = env.COCODE_THREAD_ID;
	if (!thread || !session || !env.HOME) return undefined;
	try {
		const sqlite = process.getBuiltinModule("node:sqlite");
		if (!sqlite) return undefined;
		const db = new sqlite.DatabaseSync(
			join(env.HOME, ".cocode/userdata/statev2.sqlite"),
			{ readOnly: true },
		);
		try {
			return read(db, thread);
		} finally {
			db.close();
		}
	} catch {
		return undefined;
	}
}

type OwnerRow = { readonly message: string; readonly attempt: string };

function ownerRow(
	db: DatabaseSync,
	thread: string,
	session: string,
	prompt: string | undefined,
): OwnerRow | undefined {
	const row = db
		.prepare(OWNER_INPUT)
		.get(thread, session, prompt ?? null, prompt ?? null);
	return typeof row?.message_id === "string" &&
		typeof row.attempt_id === "string"
		? { message: row.message_id, attempt: row.attempt_id }
		: undefined;
}

export function ownerInput(
	env: Env,
	session: string,
	prompt?: string,
): string | undefined {
	return readThread(env, session, (db, thread) => {
		const row = ownerRow(db, thread, session, prompt);
		return row && digest(thread, session, row.attempt, row.message);
	});
}

export type OwnerWake =
	| {
			readonly active: "owner";
			readonly message: string;
			readonly previous: string | undefined;
			readonly newest: string | undefined;
	  }
	| { readonly active: "notification"; readonly newest: string | undefined };

export function ownerWake(env: Env, session: string): OwnerWake | undefined {
	return readThread<OwnerWake>(env, session, (db, thread) => {
		const id = (row: Record<string, unknown> | undefined) =>
			typeof row?.act_id === "string"
				? digest(thread, session, row.act_id)
				: undefined;
		const newest = id(db.prepare(NEWEST_ACT).get(thread, thread));
		const owner = ownerRow(db, thread, session, undefined);
		if (owner)
			return {
				active: "owner",
				message: digest(thread, session, owner.message),
				previous: id(db.prepare(ACT_BEFORE).get(thread, thread, owner.message)),
				newest,
			};
		return db.prepare(NOTIFICATION_WAKE).get(thread, session)
			? { active: "notification", newest }
			: undefined;
	});
}
