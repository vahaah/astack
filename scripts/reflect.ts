import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { zstdDecompressSync } from "node:zlib";
import { coCodeSession, ownerInput } from "../src/astack/cocode.ts";
import { gitText } from "../src/astack/git.ts";
import { stateDir } from "../src/astack/state.ts";
import { REPO_ROOT } from "./lib/files.ts";
import { OWNER_WORDS, scanGrant } from "./lib/reflect-grant.ts";
import {
	type Client,
	classTable,
	claudeCalls,
	codexCalls,
	codexFolder,
	type Parsed,
	type Window,
} from "./lib/reflect-scan.ts";

const USAGE = `usage: bun scripts/reflect.ts [--all-projects] [--since <date>] [--until <date>] [--json]
       bun scripts/reflect.ts --show <session>:<event>
Counts the denials of astack by class. It prints no command, path or message text.
--all-projects needs the owner message "${OWNER_WORDS}" and runs at most once in 14 days.
--show prints the records of one example. It runs only for a person in a terminal.`;
const SHOWN_CHARACTERS = 3000;
const DAY_MS = 86_400_000;
const DEFAULT_DAYS = 30;

type SessionFile = { readonly client: Client; readonly path: string };

function filesUnder(dir: string, ends: readonly string[]): readonly string[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir, { recursive: true, encoding: "utf8" })
		.filter((name) => ends.some((end) => name.endsWith(end)))
		.map((name) => join(dir, name));
}

function configFolders(home: string, name: string): readonly string[] {
	return readdirSync(home)
		.filter((entry) => entry === name || entry.startsWith(`${name}-`))
		.map((entry) => join(home, entry));
}

function worktrees(): readonly string[] {
	const list = gitText(REPO_ROOT, ["worktree", "list", "--porcelain"]) ?? "";
	return [...list.matchAll(/^worktree (.+)$/gm)].flatMap(([, path]) =>
		path === undefined ? [] : [path],
	);
}

function claudeFiles(
	home: string,
	folders: readonly string[] | undefined,
): readonly SessionFile[] {
	const slugs = folders?.map((path) => path.replace(/[^A-Za-z0-9]/g, "-"));
	return configFolders(home, ".claude").flatMap((config) => {
		const projects = join(config, "projects");
		if (!existsSync(projects)) return [];
		return readdirSync(projects)
			.filter(
				(name) =>
					slugs === undefined ||
					slugs.some(
						(slug) =>
							name === slug || name.startsWith(`${slug}--claude-worktrees-`),
					),
			)
			.flatMap((name) => filesUnder(join(projects, name), [".jsonl"]))
			.map((path) => ({ client: "claude" as const, path }));
	});
}

function codexFiles(home: string): readonly SessionFile[] {
	return configFolders(home, ".codex").flatMap((config) =>
		["sessions", "archived_sessions"]
			.flatMap((name) =>
				filesUnder(join(config, name), [".jsonl", ".jsonl.zst"]),
			)
			.map((path) => ({ client: "codex" as const, path })),
	);
}

function textOf(path: string): string {
	const bytes = readFileSync(path);
	return (path.endsWith(".zst") ? zstdDecompressSync(bytes) : bytes).toString(
		"utf8",
	);
}

function parsed(
	{ client, path }: SessionFile,
	folders: readonly string[] | undefined,
	window: Window,
): Parsed | undefined {
	if (statSync(path).mtimeMs < window.since) return undefined;
	const text = textOf(path);
	if (client === "claude") return claudeCalls(text, window);
	const folder = codexFolder(text.slice(0, text.indexOf("\n")));
	return folders === undefined || folders.includes(folder ?? "")
		? codexCalls(text, window)
		: undefined;
}

function show(home: string, example: string, terminal: boolean): number {
	const [session, event, ...more] = example.split(":");
	if (!terminal) {
		console.error("reflect: only a person in a terminal can read a record.");
		return 1;
	}
	if (!session || !event || more.length > 0) {
		console.error(USAGE);
		return 1;
	}
	const lines = [...claudeFiles(home, undefined), ...codexFiles(home)]
		.filter(({ path }) => path.includes(session))
		.flatMap(({ path }) => textOf(path).split("\n"))
		.filter((line) => line.includes(`"${event}"`));
	for (const line of new Set(lines))
		console.log(`${line.slice(0, SHOWN_CHARACTERS)}\n`);
	return lines.length > 0 ? 0 : 1;
}

function dateOf(value: string | undefined, fallback: number): number {
	const time = value === undefined ? fallback : Date.parse(value);
	if (Number.isNaN(time)) throw new Error("--since and --until take a date.");
	return time;
}

function lastScan(path: string | undefined): number | undefined {
	if (path === undefined || !existsSync(path)) return undefined;
	const at = Date.parse(readFileSync(path, "utf8").trim());
	return Number.isNaN(at) ? undefined : at;
}

function main(argv: readonly string[]): number {
	const { values } = parseArgs({
		args: [...argv],
		options: {
			"all-projects": { type: "boolean", default: false },
			since: { type: "string" },
			until: { type: "string" },
			json: { type: "boolean", default: false },
			show: { type: "string" },
			help: { type: "boolean", default: false },
		},
	});
	if (values.help) {
		console.log(USAGE);
		return 0;
	}
	const now = new Date();
	const env = process.env;
	const home = env.HOME ?? homedir();
	const terminal =
		process.stdin.isTTY === true && process.stdout.isTTY === true;
	if (values.show !== undefined) return show(home, values.show, terminal);
	const state = stateDir(env);
	const record = state && join(state, "reflect", "last-scan");
	const all = values["all-projects"];
	const coCode = coCodeSession(env);
	const grant = scanGrant(
		{
			allProjects: all,
			coCode,
			ownerSaid:
				all &&
				coCode &&
				ownerInput(env, env.CLAUDE_CODE_SESSION_ID ?? "", OWNER_WORDS) !==
					undefined,
			terminal,
			lastScan: lastScan(record),
		},
		now,
	);
	if (grant.kind === "refused") {
		console.error(`reflect: ${grant.reason} No session was read.`);
		return 1;
	}
	if (all && !record) {
		console.error("reflect: no state folder can hold the date of this scan.");
		return 1;
	}
	const window: Window = {
		since: dateOf(values.since, now.getTime() - DEFAULT_DAYS * DAY_MS),
		until: dateOf(values.until, now.getTime()),
	};
	const folders = all ? undefined : worktrees();
	const files = [...claudeFiles(home, folders), ...codexFiles(home)];
	let failed = 0;
	const results = files.flatMap((file) => {
		try {
			return parsed(file, folders, window) ?? [];
		} catch {
			failed++;
			return [];
		}
	});
	const calls = results.flatMap((result) => result.calls);
	if (calls.length === 0) {
		console.error(
			`reflect: 0 tool calls in ${results.length} session files. ${failed} files failed. The session format can be new.`,
		);
		return 1;
	}
	if (all && record) {
		mkdirSync(dirname(record), { recursive: true });
		writeFileSync(record, `${now.toISOString()}\n`);
	}
	const table = classTable(calls);
	const summary = {
		scope: grant.kind,
		since: new Date(window.since).toISOString(),
		until: new Date(window.until).toISOString(),
		files: results.length,
		failedFiles: failed,
		unknownRecords: results.reduce((sum, { unknown }) => sum + unknown, 0),
		sessions: new Set(calls.map(({ session }) => session)).size,
		calls: new Set(calls.map(({ client, id }) => `${client} ${id}`)).size,
	};
	if (values.json) {
		console.log(JSON.stringify({ ...summary, classes: table }, null, 2));
		return 0;
	}
	console.log(
		Object.entries(summary)
			.map(([name, value]) => `${name}: ${value}`)
			.join("\n"),
	);
	console.table(
		table.map(({ examples, ...row }) => ({ ...row, example: examples[0] })),
	);
	return 0;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
