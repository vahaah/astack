export type Client = "claude" | "codex";

const CLASSES = [
	["merge-unreadable", /cannot read this merge command/],
	["merge-endpoint", /cannot read the endpoint/],
	["merge-glob", /cannot read this gh command/],
	["merge-stdin", /cannot read the script that this shell/],
	["merge-mcp", /merge through an MCP tool/],
	[
		"merge-no-grant",
		/no verified owner grant|did not say to merge|merge grant in this turn/,
	],
	["merge-ci", /CI still runs|CI failed on|CI state that|shows no CI check/],
	["merge-threads", /review threads? (?:is|are) open/],
	["merge-chain", /Run gh pr merge as its own Bash call/],
	["write-unreadable", /cannot read where [^\n]* writes/],
	["work-loss", /discards (?:the )?uncommitted/],
	["hook-skip", /skips? the git hooks|--no-verify/],
	["force-push", /force-push/],
	["ste-text", /astack STE blocked/],
	["code-comment", /astack blocked [^\n]*: it adds /],
	["type-escape", /hides type errors/],
	["body-headings", /the body is missing/],
	["deny-list-name", /outbound deny list/],
	["guard-error", /its [\w-]+ check failed with/],
	["merge-other", /astack blocked gh pr merge/],
	["destructive-other", /astack blocked a destructive command/],
	["other", /astack (?:STE )?blocked/],
] as const;

export type ClassId = (typeof CLASSES)[number][0];

export function denialClass(text: string): ClassId | undefined {
	return CLASSES.find(([, pattern]) => pattern.test(text))?.[0];
}

export type ToolCall = {
	readonly client: Client;
	readonly session: string;
	readonly id: string;
	readonly denied: ClassId | undefined;
};

export type Parsed = {
	readonly calls: readonly ToolCall[];
	readonly unknown: number;
};

export type Window = {
	readonly since: number;
	readonly until: number;
};

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;

type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fieldsOf(value: unknown): Fields {
	return isFields(value) ? value : {};
}

function listOf(value: unknown): readonly unknown[] {
	return Array.isArray(value) ? value : [];
}

function safeId(value: unknown): string | undefined {
	return typeof value === "string" && SAFE_ID.test(value) ? value : undefined;
}

function textOf(value: unknown): string {
	if (typeof value === "string") return value;
	return listOf(value)
		.map((block) => fieldsOf(block).text)
		.filter((text) => typeof text === "string")
		.join("\n");
}

function inWindow(timestamp: unknown, window: Window): boolean {
	const at = typeof timestamp === "string" ? Date.parse(timestamp) : Number.NaN;
	return at >= window.since && at < window.until;
}

function records(
	text: string,
	wanted: RegExp,
	read: (record: Fields) => boolean,
): number {
	let unknown = 0;
	for (const line of text.split("\n")) {
		if (!wanted.test(line)) continue;
		try {
			if (!read(fieldsOf(JSON.parse(line)))) unknown++;
		} catch {
			unknown++;
		}
	}
	return unknown;
}

const HOOK_ERROR = /hook error/;
const REQUEST_COPY = "api-request-blob";
const COUNTED_BY_DOCTOR: ReadonlySet<ClassId> = new Set([
	"ste-text",
	"code-comment",
]);
const DENIAL_HEAD = 400;

function denialIn(text: string): ClassId | undefined {
	const at = text.search(/astack (?:STE )?blocked/);
	return at >= 0 && at < DENIAL_HEAD ? denialClass(text) : undefined;
}

export function isId(value: string): boolean {
	return SAFE_ID.test(value);
}

export function claudeFolder(text: string): string | undefined {
	for (const line of text.split("\n")) {
		if (!line.includes('"cwd"')) continue;
		try {
			const { cwd } = fieldsOf(JSON.parse(line));
			if (typeof cwd === "string") return cwd;
		} catch {}
	}
	return undefined;
}

export function holdsEvent(
	line: string,
	session: string,
	event: string,
): boolean {
	try {
		const record = fieldsOf(JSON.parse(line));
		const payload = fieldsOf(record.payload);
		if (payload.call_id === event) return true;
		return (
			record.sessionId === session &&
			listOf(fieldsOf(record.message).content)
				.map(fieldsOf)
				.some(({ id, tool_use_id }) => id === event || tool_use_id === event)
		);
	} catch {
		return false;
	}
}

export function claudeCalls(text: string, window: Window): Parsed {
	const calls = new Map<string, ToolCall>();
	const denied = new Map<string, ClassId>();
	const unknown = records(
		text,
		/"type":"tool_use"|"is_error":true/,
		(record) => {
			if (record.type === REQUEST_COPY) return true;
			if (!inWindow(record.timestamp, window))
				return typeof record.timestamp === "string";
			const session = safeId(record.sessionId);
			if (session === undefined) return false;
			for (const block of listOf(fieldsOf(record.message).content)) {
				const { type, id, tool_use_id, is_error, content } = fieldsOf(block);
				const call = safeId(type === "tool_use" ? id : tool_use_id);
				if (call === undefined) continue;
				if (type === "tool_use")
					calls.set(call, {
						client: "claude",
						session,
						id: call,
						denied: undefined,
					});
				else if (type === "tool_result" && is_error === true) {
					const body = textOf(content);
					const kind = HOOK_ERROR.test(body.slice(0, 200))
						? denialIn(body)
						: undefined;
					if (kind !== undefined) denied.set(call, kind);
				}
			}
			return true;
		},
	);
	return {
		calls: [...calls.values()].map((call) => ({
			...call,
			denied: denied.get(call.id),
		})),
		unknown,
	};
}

const CODEX_CALL = new Set([
	"custom_tool_call",
	"function_call",
	"local_shell_call",
]);
const CODEX_OUTPUT = new Set([
	"custom_tool_call_output",
	"function_call_output",
]);

export type CodexHead = {
	readonly session: string | undefined;
	readonly folder: string | undefined;
};

export function codexHead(text: string): CodexHead {
	try {
		const end = text.indexOf("\n");
		const record = fieldsOf(JSON.parse(end < 0 ? text : text.slice(0, end)));
		const { id, cwd } = fieldsOf(record.payload);
		return record.type === "session_meta"
			? {
					session: safeId(id),
					folder: typeof cwd === "string" ? cwd : undefined,
				}
			: { session: undefined, folder: undefined };
	} catch {
		return { session: undefined, folder: undefined };
	}
}

export function codexCalls(text: string, window: Window): Parsed {
	const calls = new Map<string, ToolCall>();
	const denied = new Map<string, ClassId>();
	let session: string | undefined;
	const unknown = records(
		text,
		/"session_meta"|"(?:custom_tool|function|local_shell)_call(?:_output)?"/,
		(record) => {
			const payload = fieldsOf(record.payload);
			if (record.type === "session_meta") {
				session ??= safeId(payload.id);
				return session !== undefined;
			}
			const kind = String(payload.type);
			if (!CODEX_CALL.has(kind) && !CODEX_OUTPUT.has(kind)) return true;
			if (!inWindow(record.timestamp, window))
				return typeof record.timestamp === "string";
			const id = safeId(payload.call_id);
			if (id === undefined || session === undefined) return false;
			if (CODEX_CALL.has(kind))
				calls.set(id, { client: "codex", session, id, denied: undefined });
			else {
				const found = denialIn(textOf(payload.output));
				if (found !== undefined) denied.set(id, found);
			}
			return true;
		},
	);
	return {
		calls: [...calls.values()].map((call) => ({
			...call,
			denied: denied.get(call.id),
		})),
		unknown,
	};
}

export type ClassRow = {
	readonly class: ClassId;
	readonly client: Client;
	readonly calls: number;
	readonly sessions: number;
	readonly sessionShare: number;
	readonly examples: readonly string[];
};

const EXAMPLES = 3;

export function classTable(calls: readonly ToolCall[]): readonly ClassRow[] {
	const unique = [
		...new Map(calls.map((call) => [`${call.client} ${call.id}`, call])),
	].map(([, call]) => call);
	const sessions = (rows: readonly ToolCall[]) =>
		new Set(rows.map(({ session }) => session));
	const rows = (["claude", "codex"] as const).flatMap((client) => {
		const own = unique.filter((call) => call.client === client);
		const total = sessions(own).size;
		return CLASSES.flatMap(([id]): ClassRow[] => {
			const hits = own.filter(({ denied }) => denied === id);
			if (hits.length === 0 || COUNTED_BY_DOCTOR.has(id)) return [];
			const seen = sessions(hits);
			const examples = [...seen]
				.slice(0, EXAMPLES)
				.map(
					(session) =>
						`${session}:${hits.find((hit) => hit.session === session)?.id}`,
				);
			return [
				{
					class: id,
					client,
					calls: hits.length,
					sessions: seen.size,
					sessionShare: Math.round((100 * seen.size) / total),
					examples,
				},
			];
		});
	});
	return rows.toSorted((a, b) => b.sessions - a.sessions || b.calls - a.calls);
}
