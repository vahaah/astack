export type Client = "claude" | "codex";

type Rule<Id extends string> = readonly [Id, RegExp];

const MERGE_CLASSES = [
	["merge-unreadable", /cannot read this merge command/],
	["merge-endpoint", /cannot read the endpoint/],
	["merge-glob", /cannot read this gh command/],
	["merge-stdin", /cannot read the script that this shell/],
	["merge-mcp", /merge through an MCP tool|the merge tool call/],
	[
		"merge-no-grant",
		/no verified owner grant|did not say to merge|merge grant in this turn|records no merge grant/,
	],
	["merge-ci", /CI still runs|CI failed on|CI state that|shows no CI check/],
	["merge-threads", /review threads? (?:is|are) open/],
	["merge-chain", /Run gh pr merge as its own Bash call/],
	["merge-other", /^/],
] as const satisfies readonly Rule<string>[];

const DESTRUCTIVE_CLASSES = [
	["write-unreadable", /cannot read where [^\n]* writes/],
	["git-unreadable", /astack cannot read /],
	[
		"work-loss",
		/discards (?:the )?uncommitted|deletes (?:the )?untracked|untracked files/,
	],
	["hook-skip", /git hooks|--no-verify/],
	["force-push", /force-push/],
	["destructive-other", /^/],
] as const satisfies readonly Rule<string>[];

const HEADING_CLASSES = [
	["ste-text", /^astack STE blocked/],
	["guard-error", /its [\w-]+ check failed with|guard failed with/],
	["type-escape", /It adds code that hides type errors/],
	["code-comment", /: it adds /],
	["body-headings", /the body is missing/],
	["deny-list-name", /holds a name of the outbound deny list/],
	["plan-edit", /plan edit/],
	["pr-text", /gh pr |pull_request|PR body/],
	["other", /^/],
] as const satisfies readonly Rule<string>[];

export type ClassId =
	| (typeof MERGE_CLASSES)[number][0]
	| (typeof DESTRUCTIVE_CLASSES)[number][0]
	| (typeof HEADING_CLASSES)[number][0];

const CLASS_IDS: readonly ClassId[] = [
	...MERGE_CLASSES,
	...DESTRUCTIVE_CLASSES,
	...HEADING_CLASSES,
].map(([id]) => id);

function firstRule<Id extends string>(
	rules: readonly Rule<Id>[],
	text: string,
): readonly Id[] {
	const found = rules.find(([, pattern]) => pattern.test(text));
	return found ? [found[0]] : [];
}

function partClasses(part: string): readonly ClassId[] {
	const heading = part.split("\n", 1)[0] ?? "";
	if (heading.startsWith("astack blocked gh pr merge:"))
		return firstRule(MERGE_CLASSES, part);
	if (heading.startsWith("astack blocked a destructive command:"))
		return firstRule(DESTRUCTIVE_CLASSES, part);
	return firstRule(HEADING_CLASSES, heading);
}

export function denialClasses(text: string): readonly ClassId[] {
	const parts = text
		.split(/^(?=astack (?:STE )?blocked )/m)
		.filter((part) => /^astack (?:STE )?blocked /.test(part));
	return [...new Set(parts.flatMap(partClasses))];
}

export type ToolCall = {
	readonly client: Client;
	readonly session: string;
	readonly id: string;
	readonly denied: readonly ClassId[];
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

const CLAUDE_DENIAL = /^PreToolUse:\S+ hook error: \[[\s\S]*?\]: /;
const CODEX_DENIAL =
	/^(?:Script failed\n[\s\S]{0,80}?Script error:\n)?(?:Command|Tool call) blocked by PreToolUse hook: /;

function denialAfter(prefix: RegExp, text: string): readonly ClassId[] {
	const found = prefix.exec(text);
	return found ? denialClasses(text.slice(found[0].length)) : [];
}

const REQUEST_COPY = "api-request-blob";
const COUNTED_BY_DOCTOR: ReadonlySet<ClassId> = new Set([
	"ste-text",
	"code-comment",
]);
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
	const denied = new Map<string, readonly ClassId[]>();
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
						denied: [],
					});
				else if (type === "tool_result" && is_error === true) {
					denied.set(call, denialAfter(CLAUDE_DENIAL, textOf(content)));
				}
			}
			return true;
		},
	);
	return {
		calls: [...calls.values()].map((call) => ({
			...call,
			denied: denied.get(call.id) ?? [],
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
	const denied = new Map<string, readonly ClassId[]>();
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
				calls.set(id, { client: "codex", session, id, denied: [] });
			else {
				denied.set(id, denialAfter(CODEX_DENIAL, textOf(payload.output)));
			}
			return true;
		},
	);
	return {
		calls: [...calls.values()].map((call) => ({
			...call,
			denied: denied.get(call.id) ?? [],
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

export function uniqueCalls(calls: readonly ToolCall[]): readonly ToolCall[] {
	const byId = new Map<string, ToolCall>();
	for (const call of calls) {
		const key = `${call.client} ${call.id}`;
		const held = byId.get(key);
		if (held === undefined || held.denied.length === 0)
			byId.set(key, { ...(held ?? call), denied: call.denied });
	}
	return [...byId.values()];
}

export function classTable(calls: readonly ToolCall[]): readonly ClassRow[] {
	const unique = uniqueCalls(calls);
	const sessions = (rows: readonly ToolCall[]) =>
		new Set(rows.map(({ session }) => session));
	const rows = (["claude", "codex"] as const).flatMap((client) => {
		const own = unique.filter((call) => call.client === client);
		const total = sessions(own).size;
		return CLASS_IDS.flatMap((id): ClassRow[] => {
			const hits = own.filter(({ denied }) => denied.includes(id));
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
