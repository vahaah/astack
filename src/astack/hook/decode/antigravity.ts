import { isAbsolute, relative } from "node:path";
import { absoluteIn } from "../../absolute-path.ts";
import { sessionAttended } from "../../attended.ts";
import { applyEdit } from "../../comments/added.ts";
import { err, map, ok, type Result } from "../../result.ts";
import { replyInteractive } from "../../ste/session.ts";
import type { HookEvent } from "../events.ts";
import type { DecodeDeps, Decoded } from "./types.ts";

export const ANTIGRAVITY_EVENTS = [
	"SessionStart",
	"PreToolUse",
	"Stop",
] as const;
export type AntigravityEvent = (typeof ANTIGRAVITY_EVENTS)[number];

export const ANTIGRAVITY_MATCHER =
	"run_command|manage_task|write_file|edit_file|call_mcp_tool|mcp_.*";

export function parseAntigravityEvent(
	value: string | undefined,
): AntigravityEvent | undefined {
	return ANTIGRAVITY_EVENTS.find((event) => event === value);
}

type Payload = Readonly<Record<string, unknown>>;
export type Unread = "unreadable" | "unmatched";
type Events = Result<readonly HookEvent[], Unread>;

const DIRECT_MCP = "mcp_";
const SILENT_ACTIONS = ["list", "kill", "status"];

function isPayload(value: unknown): value is Payload {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | undefined {
	return typeof value === "string" ? value : undefined;
}

function projectOf(payload: Payload, cwd: string): string | undefined {
	const roots = Array.isArray(payload.workspacePaths)
		? payload.workspacePaths.flatMap((root) => text(root) || [])
		: [];
	const holdsCwd = (root: string) => {
		const path = relative(root, cwd);
		return path !== ".." && !path.startsWith("../") && !isAbsolute(path);
	};
	return roots.find(holdsCwd) ?? roots[0];
}

function writtenFile(args: Payload, dir: string, deps: DecodeDeps): Events {
	const file = text(args.Path);
	const content = text(args.Content);
	if (!file || content === undefined) return err("unreadable");
	const path = absoluteIn(dir, file);
	const before = deps.readText(path);
	const after = args.Append === true ? `${before ?? ""}${content}` : content;
	return ok([{ kind: "write", path, before, after }]);
}

function editedFile(args: Payload, dir: string, deps: DecodeDeps): Events {
	const file = text(args.Path);
	const oldText = text(args.Target);
	const newText = text(args.Replacement);
	if (!file || oldText === undefined || newText === undefined)
		return err("unreadable");
	const path = absoluteIn(dir, file);
	const before = deps.readText(path);
	const edit = applyEdit(before, oldText, newText, false);
	if (!edit) return err("unmatched");
	const after = edit.content;
	return ok([
		before === undefined
			? { kind: "write", path, before, after }
			: {
					kind: "edit",
					path,
					before,
					after,
					regions: edit.regions,
					oldText,
					newText,
				},
	]);
}

function inputOf(value: unknown): Payload | undefined {
	if (value === undefined) return {};
	if (isPayload(value)) return value;
	try {
		const parsed: unknown = JSON.parse(text(value) ?? "");
		return isPayload(parsed) ? parsed : undefined;
	} catch {
		return undefined;
	}
}

function directMcpEvents(name: string, args: unknown): Events {
	const input = inputOf(args);
	const parts = name.slice(DIRECT_MCP.length).split("_");
	const splits = parts
		.slice(1)
		.map((_, at) => ({
			server: parts.slice(0, at + 1).join("_"),
			tool: parts.slice(at + 1).join("_"),
		}))
		.filter(({ server, tool }) => server !== "" && tool !== "");
	return input === undefined || splits.length === 0
		? err("unreadable")
		: ok(splits.map((split) => ({ kind: "mcp", ...split, input })));
}

function taskEvents(args: Payload, cwd: string): Events {
	if (args.Input === undefined)
		return SILENT_ACTIONS.some((action) => action === args.Action)
			? ok([])
			: err("unreadable");
	const command = text(args.Input);
	return command === undefined
		? err("unreadable")
		: ok([{ kind: "shell", command, cwd }]);
}

function toolEvents(
	call: unknown,
	cwd: string,
	dir: string,
	deps: DecodeDeps,
): Events {
	if (!isPayload(call)) return err("unreadable");
	const name = text(call.name);
	if (!name) return err("unreadable");
	const args = isPayload(call.args) ? call.args : {};
	switch (name) {
		case "run_command": {
			const command = text(args.CommandLine);
			const folder = args.Cwd === undefined ? cwd : text(args.Cwd);
			return command === undefined || folder === undefined
				? err("unreadable")
				: ok([{ kind: "shell", command, cwd: absoluteIn(cwd, folder) }]);
		}
		case "manage_task":
			return taskEvents(args, cwd);
		case "write_file":
			return writtenFile(args, dir, deps);
		case "edit_file":
			return editedFile(args, dir, deps);
		case "call_mcp_tool": {
			const server = text(args.ServerName);
			const tool = text(args.ToolName);
			const input = inputOf(args.Arguments);
			return server === undefined || !tool || input === undefined
				? err("unreadable")
				: ok([{ kind: "mcp", server, tool, input }]);
		}
		default:
			return name.startsWith(DIRECT_MCP)
				? directMcpEvents(name, call.args)
				: ok([]);
	}
}

export type LastReply = {
	readonly text: string | undefined;
	readonly turn: string | undefined;
};

function step(line: string): Payload {
	try {
		const parsed: unknown = JSON.parse(line);
		return isPayload(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

export function lastReply(transcript: string): LastReply {
	let reply: string | undefined;
	for (const line of transcript.trimEnd().split("\n").reverse()) {
		const { type, source, content, step_index: index } = step(line);
		if (type === "USER_INPUT") return { text: reply, turn: String(index) };
		if (type === "PLANNER_RESPONSE" && source === "MODEL")
			reply ??= text(content);
	}
	return { text: undefined, turn: undefined };
}

function replyEvents(
	payload: Payload,
	cwd: string,
	dir: string,
	deps: DecodeDeps,
): readonly HookEvent[] {
	if (payload.terminationReason !== "NO_TOOL_CALL") return [];
	const session = text(payload.conversationId) ?? "";
	const root = text(payload.rootConversationId);
	const transcript =
		deps.hooks?.(cwd, dir).ste === false
			? undefined
			: text(payload.transcriptPath);
	const reply = lastReply((transcript && deps.readText(transcript)) || "");
	return [
		{
			kind: "reply",
			text: reply.text,
			session,
			interactive: replyInteractive(deps.env),
			subagent: root !== undefined && root !== session,
			fresh: payload.continuationActive === false,
			chain: reply.turn,
			crons: [],
		},
	];
}

function eventsFor(
	event: AntigravityEvent,
	payload: Payload,
	cwd: string,
	dir: string,
	deps: DecodeDeps,
): Events {
	switch (event) {
		case "SessionStart":
			return ok([
				{ kind: "session-start", cwd, attended: sessionAttended(deps.env) },
			]);
		case "PreToolUse":
			return toolEvents(payload.toolCall, cwd, dir, deps);
		case "Stop":
			return ok(replyEvents(payload, cwd, dir, deps));
	}
}

export function decodeAntigravity(
	event: AntigravityEvent,
	raw: unknown,
	deps: DecodeDeps,
): Result<Decoded, Unread> {
	if (!isPayload(raw)) return err("unreadable");
	const cwd = text(raw.cwd) || projectOf(raw, "") || deps.cwd;
	const projectDir = projectOf(raw, cwd);
	const session = text(raw.conversationId);
	return map(eventsFor(event, raw, cwd, projectDir ?? cwd, deps), (events) => ({
		cwd,
		projectDir,
		...(session ? { session } : {}),
		events,
	}));
}
