import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
	chmodSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zstdCompressSync } from "node:zlib";
import {
	classTable,
	claudeCalls,
	codexCalls,
	codexHead,
	denialClasses,
	type ToolCall,
} from "../scripts/lib/reflect-scan.ts";

const ROOT = join(import.meta.dir, "..");
const TEMP = mkdtempSync(join(tmpdir(), "astack-reflect-"));
afterAll(() => rmSync(TEMP, { recursive: true, force: true }));

const DAY = "2026-12-20T10:00:00.000Z";
const WINDOW = {
	since: Date.parse("2026-12-01"),
	until: Date.parse("2026-12-22"),
};
const SECRET = "planted-secret-value";
const PLACE = "/planted/client-folder";
const DENIED = `astack blocked a destructive command:
- astack cannot read where cp ${SECRET} ${PLACE} writes.`;
const DENIAL = `PreToolUse:Bash hook error: [sh -c 'x']: Nothing in this command ran. It had 60 steps. ${"echo, ".repeat(200)}
${DENIED}`;
const CODEX_DENIAL = `Script failed\nWall time 0.1 seconds\nOutput:\n\nScript error:\nCommand blocked by PreToolUse hook: ${DENIED}`;

const jsonl = (rows: readonly object[]) =>
	`${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
const use = (id: string, session = "s1", timestamp = DAY, cwd = PLACE) => ({
	type: "assistant",
	sessionId: session,
	timestamp,
	cwd,
	message: {
		content: [
			{ type: "tool_use", id, name: "Bash", input: { command: SECRET } },
		],
	},
});
const result = (id: string, content: unknown, session = "s1") => ({
	type: "user",
	sessionId: session,
	timestamp: DAY,
	message: {
		content: [
			{ type: "tool_result", tool_use_id: id, is_error: true, content },
		],
	},
});
const codex = (type: string, payload: object, timestamp: string = DAY) => ({
	type,
	timestamp,
	payload,
});

describe("[control:reflect-parse] the session readers", () => {
	test("Claude calls hold the class of a denial and no other error", () => {
		const text = jsonl([
			use("a"),
			result("a", DENIAL),
			use("b"),
			result("b", [{ type: "text", text: DENIAL }]),
			use("c"),
			result("c", `Exit code 1\n${DENIAL}`),
			use("d", "s1", "2026-11-01T00:00:00Z"),
			{
				type: "api-request-blob",
				sessionId: "s1",
				message: use("z").message,
			},
		]);
		const { calls, unknown } = claudeCalls(text, WINDOW);
		expect(calls.map(({ id, denied }) => [id, denied])).toEqual([
			["a", ["write-unreadable"]],
			["b", ["write-unreadable"]],
			["c", []],
		]);
		expect(unknown).toBe(0);
	});

	test("Codex calls take the session of the first record", () => {
		const text = jsonl([
			codex("session_meta", { id: "x1", cwd: PLACE }),
			codex("response_item", { type: "function_call", call_id: "a" }),
			codex("response_item", {
				type: "function_call_output",
				call_id: "a",
				output: CODEX_DENIAL,
			}),
			codex("response_item", { type: "custom_tool_call", call_id: "b" }),
			codex("response_item", {
				type: "custom_tool_call_output",
				call_id: "b",
				output: `Process exited with code 0\nOutput:\n${DENIED}`,
			}),
		]);
		expect(codexHead(text)).toEqual({ session: "x1", folder: PLACE });
		expect(codexCalls(text, WINDOW)).toEqual({
			calls: [
				{
					client: "codex",
					session: "x1",
					id: "a",
					denied: ["write-unreadable"],
				},
				{ client: "codex", session: "x1", id: "b", denied: [] },
			],
			unknown: 0,
		});
	});

	test("a broken record, a new shape and an unsafe id count as unknown", () => {
		const text = [
			'{"type":"tool_use"',
			JSON.stringify({ ...use("a"), sessionId: undefined }),
			JSON.stringify({ ...use("a"), sessionId: `${PLACE} ${SECRET}` }),
			JSON.stringify({ ...use("a"), timestamp: undefined }),
		].join("\n");
		expect(claudeCalls(text, WINDOW)).toEqual({ calls: [], unknown: 4 });
	});

	test.each([
		[
			"astack STE blocked this commit message: 1 finding\nL1 no force-push",
			["ste-text"],
		],
		["astack blocked gh pr merge:\n- CI still runs on head", ["merge-ci"]],
		["astack blocked gh pr merge:\n- a new reason", ["merge-other"]],
		[
			"astack blocked gh pr merge:\n- astack records no merge grant from prompts",
			["merge-no-grant"],
		],
		[
			"astack blocked a destructive command:\n- git clean -fd deletes the untracked files in x",
			["work-loss"],
		],
		[
			"astack blocked a destructive command:\n- astack cannot read git $x, because",
			["git-unreadable"],
		],
		[
			"astack blocked this write. It adds code that hides type errors from the compiler.\n- run('--no-verify')",
			["type-escape"],
		],
		["astack blocked this write: it adds 1 comment.", ["code-comment"]],
		[
			"astack blocked gh issue create, because it cannot read the outbound deny list",
			["other"],
		],
		[
			"astack blocked this call, because its merge-guard check failed with",
			["guard-error"],
		],
		[
			"astack STE blocked this PR body: 4 findings\n- x\nastack blocked gh pr create: the body is missing Why",
			["ste-text", "body-headings"],
		],
		["astack blocked something new", ["other"]],
		["a plain error", []],
	] as const)("%p has the classes %p", (text, classes) => {
		expect(denialClasses(text)).toEqual([...classes]);
	});
});

describe("classTable", () => {
	const call = (
		id: string,
		session: string,
		...denied: ToolCall["denied"]
	): ToolCall => ({ client: "claude", session, id, denied });

	test("counts sessions first, and a copied record only once", () => {
		const rows = classTable([
			call("1", "s1"),
			call("1", "s1", "work-loss", "ste-text"),
			call("1", "s1"),
			call("2", "s1", "work-loss"),
			call("3", "s1", "work-loss"),
			call("4", "s2", "merge-ci"),
			call("5", "s3", "merge-ci"),
			call("6", "s4"),
			call("7", "s4", "ste-text"),
			call("8", "s4", "code-comment"),
		]);
		expect(rows).toEqual([
			{
				class: "merge-ci",
				client: "claude",
				calls: 2,
				sessions: 2,
				sessionShare: 50,
				examples: ["s2:4", "s3:5"],
			},
			{
				class: "work-loss",
				client: "claude",
				calls: 3,
				sessions: 1,
				sessionShare: 25,
				examples: ["s1:1"],
			},
		]);
	});
});

describe("[control:reflect-no-text] the scan command", () => {
	function machine(name: string) {
		const home = join(TEMP, name);
		const slug = ROOT.replace(/[^A-Za-z0-9]/g, "-");
		const put = (path: string, body: string | Uint8Array) => {
			const file = join(home, path);
			mkdirSync(join(file, ".."), { recursive: true });
			writeFileSync(file, body);
		};
		put(
			`.claude/projects/${slug}/s1.jsonl`,
			jsonl([use("a", "s1", DAY, ROOT), result("a", DENIAL)]),
		);
		put(
			".claude-hub/projects/-planted-client-folder/s2/subagents/agent-1.jsonl",
			jsonl([use("b", "s2"), result("b", DENIAL, "s2")]),
		);
		const rollout = (id: string, cwd: string) =>
			jsonl([
				codex("session_meta", { id, cwd }),
				codex("response_item", { type: "function_call", call_id: id }),
				codex("response_item", {
					type: "function_call_output",
					call_id: id,
					output: CODEX_DENIAL,
				}),
			]);
		put(".codex/sessions/2026/r1.jsonl", rollout("x1", ROOT));
		put(
			".codex/archived_sessions/r2.jsonl.zst",
			zstdCompressSync(Buffer.from(rollout("x2", PLACE))),
		);
		const run = (args: readonly string[], env: Record<string, string> = {}) =>
			spawnSync(
				process.execPath,
				[
					join(ROOT, "scripts/reflect.ts"),
					"--since",
					"2026-12-01",
					"--until",
					"2026-12-22",
					"--json",
					...args,
				],
				{
					encoding: "utf8",
					env: { HOME: home, PATH: process.env.PATH ?? "", ...env },
				},
			);
		return { home, run, put, slug };
	}

	test("a workspace scan reads only the sessions of this repo and prints no text of them", () => {
		const { run } = machine("workspace");
		const scan = run([]);
		expect(scan.stderr).toBe("");
		const out = JSON.parse(scan.stdout);
		expect(out).toMatchObject({ scope: "workspace", files: 2, sessions: 2 });
		expect(
			out.classes.map((row: { examples: string[] }) => row.examples),
		).toEqual([["s1:a"], ["x1:x1"]]);
		for (const planted of [SECRET, PLACE, "client-folder", ROOT])
			expect(scan.stdout).not.toContain(planted);
	});

	test("a scan of all projects stops with no owner words and leaves no date", () => {
		const { home, run } = machine("refused");
		const machines: readonly Record<string, string>[] = [
			{},
			{ COCODE_THREAD_ID: "t", CLAUDE_CODE_ENTRYPOINT: "cocode" },
		];
		for (const env of machines) {
			const scan = run(["--all-projects"], env);
			expect(scan.status).toBe(1);
			expect(scan.stdout).toBe("");
			expect(scan.stderr).toContain("No session was read.");
		}
		expect(() =>
			readFileSync(join(home, ".local/state/astack/reflect/last-scan")),
		).toThrow();
	});

	function granted(name: string) {
		const { home, run } = machine(name);
		const folder = join(home, ".cocode/userdata");
		mkdirSync(folder, { recursive: true });
		const script = join(TEMP, "db.ts");
		writeFileSync(
			script,
			`import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(process.argv[2]);
const p = "orchestration_v2_projection_";
db.exec(\`CREATE TABLE \${p}threads (thread_id, payload_json);
CREATE TABLE \${p}runs (thread_id, run_id, status, payload_json);
CREATE TABLE \${p}run_attempts (thread_id, run_id, attempt_id, status, payload_json);
CREATE TABLE \${p}turn_items (thread_id, run_id, ordinal, type, payload_json);
CREATE TABLE \${p}messages (thread_id, run_id, message_id, role, payload_json, created_at);
INSERT INTO \${p}threads VALUES ('t','{"lineage":{"parentThreadId":null}}');
INSERT INTO \${p}runs VALUES ('t','r','running','{"activeAttemptId":"a"}');
INSERT INTO \${p}run_attempts VALUES ('t','r','a','running','{"nativeThreadId":"native"}');
INSERT INTO \${p}turn_items VALUES ('t','r',1,'user_message','{"messageId":"m"}');
INSERT INTO \${p}messages VALUES ('t','r','m','user','{"createdBy":"user","creationSource":"web","text":"reflect across all projects"}','2026-12-22');\`);`,
		);
		const made = spawnSync(
			process.execPath,
			[script, join(folder, "statev2.sqlite")],
			{ encoding: "utf8" },
		);
		expect(made.stderr).toBe("");
		const env = {
			COCODE_THREAD_ID: "t",
			CLAUDE_CODE_ENTRYPOINT: "cocode",
			CLAUDE_CODE_SESSION_ID: "native",
		};
		return { home, run, env };
	}

	test("the owner words start one scan of all projects, and a second one stops", () => {
		const { run, env } = granted("granted");
		const first = run(["--all-projects"], env);
		expect(first.stderr).toBe("");
		expect(JSON.parse(first.stdout)).toMatchObject({
			scope: "all",
			files: 4,
			sessions: 4,
			calls: 4,
		});
		for (const planted of [SECRET, PLACE, "client-folder"])
			expect(first.stdout).not.toContain(planted);
		const second = run(["--all-projects"], env);
		expect(second.status).toBe(1);
		expect(second.stderr).toContain("less than 14 days old");
	});

	test("a scan with zero calls and a scan that runs now each use the grant", () => {
		const zero = granted("zero");
		expect(
			zero.run(["--all-projects", "--since", "2026-12-21"], zero.env).stderr,
		).toContain("0 tool calls");
		expect(zero.run(["--all-projects"], zero.env).stderr).toContain(
			"less than 14 days old",
		);
		const busy = granted("busy");
		const folder = join(busy.home, ".local/state/astack/reflect");
		mkdirSync(folder, { recursive: true });
		writeFileSync(join(folder, "last-scan.lock"), "");
		const scan = busy.run(["--all-projects"], busy.env);
		expect(scan.status).toBe(1);
		expect(scan.stdout).toBe("");
		expect(scan.stderr).toContain("another scan");
		const old = new Date(Date.now() - 120_000);
		utimesSync(join(folder, "last-scan.lock"), old, old);
		expect(busy.run(["--all-projects"], busy.env).status).toBe(0);
	});

	test("two scans that start together give one result", async () => {
		const { home, env } = granted("race");
		const start = () =>
			Bun.spawn(
				[
					process.execPath,
					join(ROOT, "scripts/reflect.ts"),
					"--all-projects",
					"--since",
					"2026-12-01",
				],
				{
					env: { HOME: home, PATH: process.env.PATH ?? "", ...env },
					stdout: "pipe",
					stderr: "pipe",
				},
			).exited;
		const codes = await Promise.all([start(), start(), start()]);
		expect(codes.toSorted()).toEqual([0, 1, 1]);
	});

	test("a client folder outside the home folder counts, and a folder that is named twice counts once", () => {
		const { home, run } = machine("configured");
		const outside = join(TEMP, "outside");
		renameSync(join(home, ".codex"), join(outside));
		const scan = run([], {
			CLAUDE_CONFIG_DIR: join(home, ".claude"),
			CODEX_HOME: outside,
		});
		expect(JSON.parse(scan.stdout)).toMatchObject({ files: 2, sessions: 2 });
	});

	const underTerminal = (home: string, args: string[], env: object = {}) =>
		spawnSync(
			"python3",
			[
				"-c",
				"import pty,sys,os; sys.exit(os.waitstatus_to_exitcode(pty.spawn(sys.argv[1:])))",
				process.execPath,
				join(ROOT, "scripts/reflect.ts"),
				...args,
			],
			{
				encoding: "utf8",
				input: "",
				env: { HOME: home, PATH: process.env.PATH ?? "", ...env },
			},
		);

	test("a person in a terminal reads one exact record, and an agent with a terminal reads none", () => {
		const { home, run } = machine("show");
		const person = underTerminal(home, ["--show", "s1:a"]);
		expect(person.status).toBe(0);
		expect(person.stdout).toContain(SECRET);
		for (const env of [{ CLAUDECODE: "1" }, { COCODE_THREAD_ID: "t" }]) {
			for (const args of [["--show", "s1:a"], ["--all-projects"]]) {
				const agent = underTerminal(home, args, env);
				expect(agent.status).toBe(1);
				expect(agent.stdout).not.toContain(SECRET);
				expect(agent.stdout).not.toContain("scope");
			}
		}
		for (const example of ["s:a", "s1:x", "s1:tool_use", "s1", "../s1:a"]) {
			const other = underTerminal(home, ["--show", example]);
			expect(other.status).toBe(1);
			expect(other.stdout).not.toContain(SECRET);
		}
		expect(run(["--show", "s1:a"]).stdout).toBe("");
	});

	test("a folder that refuses a read counts as failed, and its name stays out of the output", () => {
		const { home, run, slug } = machine("locked");
		const folder = join(home, `.claude/projects/${slug}-planted-client-folder`);
		mkdirSync(folder);
		chmodSync(folder, 0o000);
		try {
			const scan = run([]);
			expect(scan.status).toBe(0);
			expect(JSON.parse(scan.stdout).failed).toBe(1);
			expect(scan.stdout + scan.stderr).not.toContain("client-folder");
		} finally {
			chmodSync(folder, 0o755);
		}
	});

	test("a wrong flag or date prints no value of it", () => {
		const { run } = machine("flags");
		for (const args of [[`--${SECRET}`], ["--since", SECRET], [SECRET]]) {
			const scan = run(args);
			expect(scan.status).toBe(1);
			expect(scan.stdout + scan.stderr).not.toContain(SECRET);
		}
	});

	test("a workspace scan leaves out a project with the same slug, and GIT_DIR changes nothing", () => {
		const { home, run, put, slug } = machine("slug");
		put(
			`.claude/projects/${slug}/twin.jsonl`,
			jsonl([
				use("t", "twin", DAY, ROOT.replace(/\/([^/]*)$/, "-$1")),
				result("t", DENIAL, "twin"),
			]),
		);
		const other = join(home, "other-repo");
		mkdirSync(other);
		spawnSync("git", ["init", "-q", other]);
		put(
			`.claude/projects/${other.replace(/[^A-Za-z0-9]/g, "-")}/o.jsonl`,
			jsonl([use("o", "other", DAY, other), result("o", DENIAL, "other")]),
		);
		const places: readonly Record<string, string>[] = [
			{},
			{ GIT_DIR: join(other, ".git") },
		];
		for (const env of places) {
			const scan = run([], env);
			expect(JSON.parse(scan.stdout)).toMatchObject({ files: 2, sessions: 2 });
			expect(scan.stdout).not.toContain("twin");
			expect(scan.stdout).not.toContain("other");
		}
	});

	test("a client with files and no call gives a warning", () => {
		const { run, put } = machine("format");
		put(
			".codex/sessions/2026/r1.jsonl",
			jsonl([
				codex("session_meta", { id: "x1", cwd: ROOT }),
				codex("response_item", { type: "tool_invocation", call_id: "x1" }),
			]),
		);
		const scan = run([]);
		expect(scan.status).toBe(0);
		expect(scan.stderr).toContain("1 session files of codex hold no call");
	});

	test("no readable call is an error, not an empty table", () => {
		const { run } = machine("empty");
		const scan = run(["--since", "2026-12-21"]);
		expect(scan.status).toBe(1);
		expect(scan.stderr).toContain("0 tool calls");
	});
});
