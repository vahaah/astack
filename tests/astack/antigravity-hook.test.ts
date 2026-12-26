import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
	runAntigravityHook,
	UNMATCHED,
	UNREADABLE,
} from "../../src/astack/hook/antigravity.ts";
import {
	type AntigravityEvent,
	decodeAntigravity,
	lastReply,
} from "../../src/astack/hook/decode/antigravity.ts";
import type { HookDeps } from "../../src/astack/hook/dispatch.ts";
import {
	ALLOW,
	continueWith,
	defineHandler,
	deny,
	type Handler,
	note,
	type Verdict,
} from "../../src/astack/hook/events.ts";
import { HANDLERS } from "../../src/astack/hook/handlers/index.ts";
import { processPorts } from "../../src/astack/ports.ts";

const ROOT = resolve(import.meta.dir, "../..");
const FIXTURE = join(
	ROOT,
	"tests/fixtures/hook-input/antigravity/run-command.json",
);
const LAUNCHER = join(ROOT, "marketplace/plugins/astack/bin/astack");
const SESSION = "11111111-2222-4333-8444-555555555555";
const dirs: string[] = [];
afterAll(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function scratch(): string {
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "astack-agy-")));
	dirs.push(dir);
	return dir;
}

function deps(cwd: string, handlers: readonly Handler[]): HookDeps {
	return { cwd, today: "2026-12-22", ports: processPorts, handlers };
}

function toolCall(cwd: string, name: string, args: unknown) {
	return {
		conversationId: SESSION,
		rootConversationId: SESSION,
		hookEventName: "PreToolUse",
		cwd,
		workspacePaths: [cwd],
		stepIdx: 3,
		toolCall: { id: "call_1", name, args },
	};
}

function eventsOf(cwd: string, name: string, args: unknown) {
	const decoded = decodeAntigravity("PreToolUse", toolCall(cwd, name, args), {
		env: {},
		cwd: "/elsewhere",
		readText: processPorts().files.readText,
	});
	return decoded.ok ? decoded.value.events : decoded.error;
}

const TRANSCRIPT = [
	{ step_index: 0, source: "USER_EXPLICIT", type: "USER_INPUT", content: "a" },
	{ step_index: 1, source: "MODEL", type: "PLANNER_RESPONSE", content: "old" },
	{ step_index: 2, source: "USER_EXPLICIT", type: "USER_INPUT", content: "b" },
	{ step_index: 3, source: "MODEL", type: "PLANNER_RESPONSE" },
	{ step_index: 4, source: "MODEL", type: "GENERIC", content: "tool output" },
	{ step_index: 5, source: "MODEL", type: "PLANNER_RESPONSE", content: "new" },
];
const lines = (rows: readonly unknown[]): string =>
	`${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
const printed = (value: unknown) => ({
	stdout: `${JSON.stringify(value)}\n`,
	stderr: "",
	exit: 0 as const,
});

describe("[control:agy-decode] the Antigravity decoder", () => {
	test("a captured shell call gives the command in the folder of the agent", () => {
		const raw: unknown = JSON.parse(readFileSync(FIXTURE, "utf8"));
		expect(
			decodeAntigravity("PreToolUse", raw, {
				env: { CLAUDE_PROJECT_DIR: "/wrong" },
				cwd: "/elsewhere",
				readText: () => undefined,
			}),
		).toEqual({
			ok: true,
			value: {
				cwd: "/work/repo",
				projectDir: "/work/repo",
				session: SESSION,
				events: [
					{ kind: "shell", command: "touch denied.txt", cwd: "/work/repo" },
				],
			},
		});
	});

	test("a write, an append and an edit give the text after the call", () => {
		const dir = scratch();
		const path = join(dir, "a.txt");
		const before = "alpha\nbeta\n";
		writeFileSync(path, before);
		expect(
			eventsOf(dir, "write_file", { Path: "b.txt", Content: "x" }),
		).toEqual([
			{
				kind: "write",
				path: join(dir, "b.txt"),
				before: undefined,
				after: "x",
			},
		]);
		expect(
			eventsOf(dir, "write_file", { Path: path, Content: "c\n", Append: true }),
		).toEqual([{ kind: "write", path, before, after: "alpha\nbeta\nc\n" }]);
		expect(
			eventsOf(dir, "edit_file", {
				Path: path,
				Target: "beta",
				Replacement: "gamma",
			}),
		).toMatchObject([
			{
				kind: "edit",
				path,
				before,
				after: "alpha\ngamma\n",
				oldText: "beta",
				newText: "gamma",
			},
		]);
	});

	test("both forms of an MCP call name the server and the tool", () => {
		const input = { title: "t" };
		const event = {
			kind: "mcp",
			server: "linear",
			tool: "save_issue",
			input,
		} as const;
		expect(
			eventsOf("/r", "call_mcp_tool", {
				ServerName: "linear",
				ToolName: "save_issue",
				Arguments: input,
			}),
		).toEqual([event]);
		expect(eventsOf("/r", "mcp_linear_save_issue", input)).toContainEqual(
			event,
		);
	});

	test("a direct MCP name gives each split, because a server name can hold an underscore", () => {
		const events = eventsOf("/r", "mcp_my_github_create_pull_request", {});
		if (typeof events === "string") throw new Error(events);
		expect(
			events.map((event) =>
				event.kind === "mcp" ? [event.server, event.tool] : [],
			),
		).toEqual([
			["my", "github_create_pull_request"],
			["my_github", "create_pull_request"],
			["my_github_create", "pull_request"],
			["my_github_create_pull", "request"],
		]);
	});

	test("the arguments of an MCP call can be JSON text, or absent", () => {
		const call = { ServerName: "s", ToolName: "t" };
		const input = { a: 1 };
		const event = { kind: "mcp", server: "s", tool: "t" } as const;
		expect(
			eventsOf("/r", "call_mcp_tool", {
				...call,
				Arguments: JSON.stringify(input),
			}),
		).toEqual([{ ...event, input }]);
		expect(eventsOf("/r", "call_mcp_tool", call)).toEqual([
			{ ...event, input: {} },
		]);
	});

	test("text that goes into a running command counts as a shell command", () => {
		const Input = "git push --force origin main\n";
		expect(
			eventsOf("/r", "manage_task", {
				Action: "send_input",
				TaskId: "t",
				Input,
			}),
		).toEqual([{ kind: "shell", command: Input, cwd: "/r" }]);
		expect(eventsOf("/r", "manage_task", { Action: "kill", Input })).toEqual([
			{ kind: "shell", command: Input, cwd: "/r" },
		]);
		for (const Action of ["list", "kill", "status"])
			expect(eventsOf("/r", "manage_task", { Action })).toEqual([]);
	});

	test("a folder in a shell call wins over the folder of the agent", () => {
		const shell = (Cwd: string) =>
			eventsOf("/r", "run_command", { CommandLine: "ls", Cwd });
		expect(shell("/other")).toEqual([
			{ kind: "shell", command: "ls", cwd: "/other" },
		]);
		expect(shell("sub")).toEqual([
			{ kind: "shell", command: "ls", cwd: "/r/sub" },
		]);
	});

	test("a tool that no guard reads gives no event", () => {
		expect(eventsOf("/r", "read_file", { Path: "a" })).toEqual([]);
	});

	test("the reply is the last answer after the last user input", () => {
		expect(lastReply(lines(TRANSCRIPT))).toEqual({ text: "new", turn: "2" });
		expect(lastReply(lines(TRANSCRIPT.slice(0, 4)))).toEqual({
			text: undefined,
			turn: "2",
		});
		expect(lastReply("not json\n")).toEqual({
			text: undefined,
			turn: undefined,
		});
	});

	test("Stop gives a reply only for a turn that the model ended", () => {
		const dir = scratch();
		const transcriptPath = join(dir, "t.jsonl");
		writeFileSync(transcriptPath, lines(TRANSCRIPT));
		const stop = (fields: Readonly<Record<string, unknown>>) =>
			decodeAntigravity(
				"Stop",
				{
					conversationId: "c1",
					rootConversationId: "c1",
					cwd: dir,
					workspacePaths: [dir],
					transcriptPath,
					terminationReason: "NO_TOOL_CALL",
					continuationActive: false,
					...fields,
				},
				{ env: {}, cwd: dir, readText: processPorts().files.readText },
			);
		const reply = {
			kind: "reply",
			text: "new",
			session: "c1",
			interactive: true,
			subagent: false,
			fresh: true,
			chain: "2",
			crons: [],
		};
		expect(stop({})).toMatchObject({ value: { events: [reply] } });
		expect(
			stop({ continuationActive: true, rootConversationId: "c0" }),
		).toMatchObject({
			value: { events: [{ ...reply, fresh: false, subagent: true }] },
		});
		expect(stop({ terminationReason: "USER_CANCELED" })).toMatchObject({
			value: { events: [] },
		});
	});
});

describe("[control:agy-output] the Antigravity output", () => {
	const run = (event: AntigravityEvent, verdict: Verdict, raw: unknown) => {
		const handler = defineHandler({
			id: "answer",
			on: ["shell", "session-start", "reply"],
			run: () => verdict,
		});
		return runAntigravityHook(
			event,
			JSON.stringify(raw),
			{},
			deps("/r", [handler]),
		);
	};
	const shell = toolCall("/r", "run_command", { CommandLine: "ls" });
	const stop = { conversationId: "c1", terminationReason: "NO_TOOL_CALL" };

	test("a deny is a printed decision with exit 0", () => {
		expect(run("PreToolUse", deny("no /astack:plan"), shell)).toEqual(
			printed({ decision: "deny", reason: "no /astack-plan" }),
		);
	});

	test("an allow and advice print no opinion, because Antigravity drops the advice", () => {
		expect(run("PreToolUse", ALLOW, shell)).toEqual(printed({}));
		expect(run("PreToolUse", note("advice"), shell)).toEqual(printed({}));
	});

	test("a session note is an injected system message", () => {
		expect(run("SessionStart", note("plans"), { cwd: "/r" })).toEqual(
			printed({ injectSteps: [{ systemMessage: { systemMessage: "plans" } }] }),
		);
		expect(run("SessionStart", ALLOW, { cwd: "/r" })).toEqual(printed({}));
	});

	test("a rewrite continues the turn, and any other verdict lets it end", () => {
		expect(run("Stop", continueWith("again"), stop)).toEqual(
			printed({ decision: "continue", reason: "again" }),
		);
		expect(run("Stop", note("n"), stop)).toEqual(printed({}));
	});
});

describe("[control:agy-unreadable] a call that astack cannot read", () => {
	const denied = printed({ decision: "deny", reason: UNREADABLE });
	test.each<[string, string]>([
		["no JSON", "{"],
		["no tool call", JSON.stringify({ cwd: "/r" })],
		[
			"the Claude format",
			JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" } }),
		],
		[
			"a shell call with no command",
			JSON.stringify(toolCall("/r", "run_command", { command: "ls" })),
		],
		[
			"a write with no content",
			JSON.stringify(toolCall("/r", "write_file", { Path: "a" })),
		],
		[
			"an edit with no replacement",
			JSON.stringify(toolCall("/r", "edit_file", { Path: "a", Target: "b" })),
		],
		[
			"an MCP call with no tool",
			JSON.stringify(toolCall("/r", "call_mcp_tool", { ServerName: "x" })),
		],
		[
			"an MCP call with arguments that are no object",
			JSON.stringify(
				toolCall("/r", "call_mcp_tool", {
					ServerName: "x",
					ToolName: "y",
					Arguments: "gh pr merge 5",
				}),
			),
		],
		[
			"a direct MCP name with no tool",
			JSON.stringify(toolCall("/r", "mcp_linear", {})),
		],
		[
			"a shell call with a folder that is no text",
			JSON.stringify(
				toolCall("/r", "run_command", { CommandLine: "ls", Cwd: 5 }),
			),
		],
		[
			"an unknown action on a running command",
			JSON.stringify(toolCall("/r", "manage_task", { Action: "write" })),
		],
		[
			"input for a running command with no text",
			JSON.stringify(toolCall("/r", "manage_task", { Action: "send_input" })),
		],
	])("%s gets a deny that names the cause", (_name, stdin) => {
		expect(runAntigravityHook("PreToolUse", stdin, {}, deps("/r", []))).toEqual(
			denied,
		);
	});

	test.each<[string, string]>([
		["absent", "gamma"],
		["there two times", "a"],
	])(
		"an edit whose old text is %s gets a deny that asks for the exact text",
		(_name, Target) => {
			const dir = scratch();
			writeFileSync(join(dir, "a.txt"), "alpha\n");
			const call = toolCall(dir, "edit_file", {
				Path: "a.txt",
				Target,
				Replacement: "x",
			});
			expect(
				runAntigravityHook(
					"PreToolUse",
					JSON.stringify(call),
					{},
					deps(dir, []),
				),
			).toEqual(printed({ decision: "deny", reason: UNMATCHED }));
		},
	);

	test("an error outside the handlers gets a deny too", () => {
		const broken: HookDeps = {
			...deps("/r", []),
			ports: () => {
				throw new Error("no ports");
			},
		};
		const stdin = JSON.stringify(
			toolCall("/r", "run_command", { CommandLine: "ls" }),
		);
		expect(runAntigravityHook("PreToolUse", stdin, {}, broken)).toEqual(denied);
	});

	test("SessionStart and Stop never block on such an input", () => {
		for (const event of ["SessionStart", "Stop"] as const)
			expect(runAntigravityHook(event, "{", {}, deps("/r", []))).toEqual(
				printed({}),
			);
	});
});

describe("[control:agy-guards] the real guards in Antigravity", () => {
	const answer = (command: string, env: Readonly<Record<string, string>>) => {
		const dir = scratch();
		const output = runAntigravityHook(
			"PreToolUse",
			JSON.stringify(toolCall(dir, "run_command", { CommandLine: command })),
			{ HOME: dir, PATH: process.env.PATH ?? "", ...env },
			deps(dir, HANDLERS),
		);
		const parsed: unknown = JSON.parse(output.stdout);
		return parsed;
	};

	test("a force-push to main gets a deny, and a plain command passes", () => {
		expect(answer("git push --force origin main", {})).toMatchObject({
			decision: "deny",
			reason: expect.stringContaining("force-push to the shared branch main"),
		});
		expect(answer("ls", {})).toEqual({});
	});

	test("Stop reads the transcript only for an enabled STE hook", () => {
		const dir = scratch();
		mkdirSync(join(dir, ".astack"));
		const transcriptPath = join(dir, "transcript.jsonl");
		const seen: string[] = [];
		const stop = (hooks: unknown) => {
			writeFileSync(
				join(dir, ".astack/profile.json"),
				JSON.stringify({ hooks }),
			);
			const ports = processPorts();
			runAntigravityHook(
				"Stop",
				JSON.stringify({
					cwd: dir,
					transcriptPath,
					terminationReason: "NO_TOOL_CALL",
					conversationId: SESSION,
				}),
				{},
				{
					...deps(dir, HANDLERS),
					ports: () => ({
						...ports,
						files: {
							...ports.files,
							readText: (path) => {
								seen.push(path);
								return lines(TRANSCRIPT);
							},
						},
					}),
				},
			);
		};
		stop(undefined);
		stop({ workflow: true });
		expect(seen).toEqual([]);
		stop({ ste: true });
		expect(seen).toEqual([transcriptPath]);
	});

	test("a merge with several possible MCP server names passes", () => {
		const dir = scratch();
		const { stdout } = runAntigravityHook(
			"PreToolUse",
			JSON.stringify(
				toolCall(dir, "mcp_my_git_hub_merge_pull_request", { number: 1 }),
			),
			{ HOME: dir, PATH: process.env.PATH ?? "" },
			deps(dir, HANDLERS),
		);
		expect(JSON.parse(stdout)).toEqual({});
	});

	test("[control:agy-prune] a session start deletes the state of old sessions", () => {
		const home = scratch();
		const old = join(home, ".local/state/astack/ste/old");
		mkdirSync(old, { recursive: true });
		utimesSync(old, 1, 1);
		runAntigravityHook(
			"SessionStart",
			JSON.stringify({ conversationId: SESSION, cwd: home }),
			{ HOME: home, PATH: process.env.PATH ?? "" },
			deps(home, HANDLERS),
		);
		expect(existsSync(old)).toBe(false);
	});

	test.each<Readonly<Record<string, string>>>([
		{},
		{ CLAUDE_CODE_ENTRYPOINT: "cocode" },
	])("the host handles each merge with the environment %p", (env) => {
		expect(answer("gh pr merge 12 --squash", env)).toEqual({});
	});
});

describe("[control:agy-launcher] the launcher in Antigravity", () => {
	const launch = (event: string, runtime: string, stdin = "{}") => {
		const home = scratch();
		const run = spawnSync("/bin/sh", [LAUNCHER, "hook", "antigravity", event], {
			cwd: home,
			encoding: "utf8",
			input: stdin,
			env: { PATH: "/usr/bin:/bin", HOME: home, ASTACK_RUNTIME: runtime },
		});
		const parsed: unknown = JSON.parse(run.stdout);
		return { code: run.status, answer: parsed };
	};
	const crashing = (output = ""): string => {
		const path = join(scratch(), "bun");
		writeFileSync(path, `#!/bin/sh\nprintf '%s' '${output}'\nexit 1\n`);
		chmodSync(path, 0o755);
		return path;
	};

	test("a CLI that crashes gives a printed deny before a tool call", () => {
		expect(launch("PreToolUse", crashing())).toMatchObject({
			code: 0,
			answer: { decision: "deny" },
		});
		expect(launch("Stop", crashing())).toEqual({ code: 0, answer: {} });
		for (const output of ["{}", '{"decision":"de'])
			expect(launch("PreToolUse", crashing(output))).toMatchObject({
				code: 0,
				answer: { decision: "deny" },
			});
	});

	test("the bundled CLI denies a force-push with exit 0", () => {
		const push = toolCall("/", "run_command", {
			CommandLine: "git push --force origin main",
		});
		expect(
			launch("PreToolUse", process.execPath, JSON.stringify(push)),
		).toMatchObject({ code: 0, answer: { decision: "deny" } });
	});
});
