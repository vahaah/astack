import { createHash } from "node:crypto";
import { join } from "node:path";
import type { Env } from "./process.ts";

export function coCodeSession(env: Env): boolean {
	return (
		env.CLAUDE_CODE_ENTRYPOINT === "cocode" ||
		(env.COCODE_THREAD_ID !== undefined &&
			(env.CLAUDE_CODE_ENTRYPOINT?.startsWith("sdk") === true ||
				env.CLAUDE_CODE_SESSION_ATTENDED === "0"))
	);
}

const OWNER_INPUT = `
WITH active AS (
	SELECT * FROM orchestration_v2_projection_runs
	WHERE thread_id = ? AND status = 'running'
), latest AS (
	SELECT i.* FROM orchestration_v2_projection_turn_items i
	JOIN active r USING (thread_id, run_id)
	WHERE i.type IN ('user_message', 'notification')
	ORDER BY i.ordinal DESC LIMIT 1
)
SELECT m.message_id, a.attempt_id
FROM active r
JOIN orchestration_v2_projection_threads t USING (thread_id)
JOIN orchestration_v2_projection_run_attempts a USING (thread_id, run_id)
JOIN latest i USING (thread_id, run_id)
JOIN orchestration_v2_projection_messages m USING (thread_id, run_id)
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
AND i.type = 'user_message'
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

export function ownerInput(
	env: Env,
	session: string,
	prompt?: string,
): string | undefined {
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
			const row = db
				.prepare(OWNER_INPUT)
				.get(thread, session, prompt ?? null, prompt ?? null);
			if (
				typeof row?.message_id !== "string" ||
				typeof row.attempt_id !== "string"
			)
				return undefined;
			return createHash("sha256")
				.update(
					JSON.stringify([thread, session, row.attempt_id, row.message_id]),
				)
				.digest("hex");
		} finally {
			db.close();
		}
	} catch {
		return undefined;
	}
}
