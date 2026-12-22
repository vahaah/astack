import {
	closeSync,
	existsSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { zstdDecompressSync } from "node:zlib";
import { coCodeSession, ownerInput } from "../src/astack/cocode.ts";
import { runProcess } from "../src/astack/process.ts";
import { stateDir } from "../src/astack/state.ts";
import { cleanEnv } from "./lib/exec.ts";
import { REPO_ROOT } from "./lib/files.ts";
import { agentShell, OWNER_WORDS, scanGrant } from "./lib/reflect-grant.ts";
import {
	type Client,
	classTable,
	claudeCalls,
	claudeFolder,
	codexCalls,
	codexHead,
	holdsEvent,
	isId,
	type Parsed,
	uniqueCalls,
	type Window,
} from "./lib/reflect-scan.ts";

const USAGE = `usage: bun scripts/reflect.ts [--all-projects] [--since <date>] [--until <date>] [--json]
       bun scripts/reflect.ts --show <session>:<event>
Counts the denials of astack by class. It prints no command, path or message text.
--all-projects needs the owner message "${OWNER_WORDS}" and runs at most once in 14 days.
--show prints the records of one example. It runs only for a person in a terminal with no agent.`;
const SHOWN_CHARACTERS = 3000;
const DAY_MS = 86_400_000;
const DEFAULT_DAYS = 30;
const STALE_LOCK_MS = 60_000;

type SessionFile = { readonly client: Client; readonly path: string };
type Found = {
	readonly files: readonly SessionFile[];
	readonly failed: number;
};

function names(dir: string, recursive: boolean): readonly string[] | undefined {
	if (!existsSync(dir)) return [];
	try {
		return readdirSync(dir, { recursive, encoding: "utf8" });
	} catch {
		return undefined;
	}
}

function configFolders(
	home: string,
	name: string,
	configured: string | undefined,
): readonly string[] {
	const found = (names(home, false) ?? [])
		.filter((entry) => entry === name || entry.startsWith(`${name}-`))
		.map((entry) => join(home, entry));
	return [...new Set([...found, ...(configured ? [resolve(configured)] : [])])];
}

function filesIn(
	client: Client,
	dirs: readonly string[],
	ends: readonly string[],
): Found {
	const lists = dirs.map((dir) =>
		names(dir, true)
			?.filter((name) => ends.some((end) => name.endsWith(end)))
			.map((name): SessionFile => ({ client, path: join(dir, name) })),
	);
	return {
		files: lists.flatMap((list) => list ?? []),
		failed: lists.filter((list) => list === undefined).length,
	};
}

function worktrees(): readonly string[] {
	const run = runProcess("git", ["worktree", "list", "--porcelain"], {
		cwd: REPO_ROOT,
		env: cleanEnv(),
	});
	const list = run.ok ? run.value.stdout.toString("utf8") : "";
	return [
		REPO_ROOT,
		...[...list.matchAll(/^worktree (.+)$/gm)].flatMap(([, path]) =>
			path === undefined ? [] : [path],
		),
	];
}

function claudeFiles(
	home: string,
	folders: readonly string[] | undefined,
): Found {
	const slugs = folders?.map((path) => path.replace(/[^A-Za-z0-9]/g, "-"));
	const lists = configFolders(
		home,
		".claude",
		process.env.CLAUDE_CONFIG_DIR,
	).map((config) => {
		const projects = join(config, "projects");
		return names(projects, false)
			?.filter(
				(name) =>
					slugs === undefined || slugs.some((slug) => name.startsWith(slug)),
			)
			.map((name) => join(projects, name));
	});
	const found = filesIn(
		"claude",
		lists.flatMap((list) => list ?? []),
		[".jsonl"],
	);
	return {
		files: found.files,
		failed: found.failed + lists.filter((list) => list === undefined).length,
	};
}

function codexFiles(home: string): Found {
	return filesIn(
		"codex",
		configFolders(home, ".codex", process.env.CODEX_HOME).flatMap((config) => [
			join(config, "sessions"),
			join(config, "archived_sessions"),
		]),
		[".jsonl", ".jsonl.zst"],
	);
}

function textOf(path: string): string {
	const bytes = readFileSync(path);
	return (path.endsWith(".zst") ? zstdDecompressSync(bytes) : bytes).toString(
		"utf8",
	);
}

function inside(
	folder: string | undefined,
	folders: readonly string[] | undefined,
): boolean {
	return (
		folders === undefined ||
		folders.some((root) => folder === root || folder?.startsWith(root + sep))
	);
}

function parsed(
	{ client, path }: SessionFile,
	folders: readonly string[] | undefined,
	window: Window,
): Parsed | undefined {
	if (statSync(path).mtimeMs < window.since) return undefined;
	const text = textOf(path);
	if (client === "claude")
		return inside(claudeFolder(text), folders)
			? claudeCalls(text, window)
			: undefined;
	return inside(codexHead(text).folder, folders)
		? codexCalls(text, window)
		: undefined;
}

function show(home: string, example: string, person: boolean): number {
	const [session, event, ...more] = example.split(":");
	if (!person) {
		console.error(
			"reflect: only a person in a terminal with no agent can read a record.",
		);
		return 1;
	}
	if (!session || !event || more.length > 0 || !isId(session) || !isId(event)) {
		console.error(USAGE);
		return 1;
	}
	const lines = [
		...claudeFiles(home, undefined).files,
		...codexFiles(home).files,
	].flatMap(({ client, path }) => {
		if (!path.includes(session)) return [];
		const text = textOf(path);
		return client === "codex" && codexHead(text).session !== session
			? []
			: text.split("\n").filter((line) => holdsEvent(line, session, event));
	});
	for (const line of new Set(lines))
		console.log(`${line.slice(0, SHOWN_CHARACTERS)}\n`);
	return lines.length > 0 ? 0 : 1;
}

function dateOf(value: string | undefined, fallback: number): number {
	return value === undefined ? fallback : Date.parse(value);
}

function lastScan(path: string | undefined): number | undefined {
	if (path === undefined || !existsSync(path)) return undefined;
	const at = Date.parse(readFileSync(path, "utf8").trim());
	return Number.isNaN(at) ? statSync(path).mtimeMs : at;
}

function claimed(path: string): (() => void) | undefined {
	const lock = `${path}.lock`;
	try {
		mkdirSync(dirname(path), { recursive: true });
		const held = statSync(lock, { throwIfNoEntry: false });
		if (held && Date.now() - held.mtimeMs > STALE_LOCK_MS)
			rmSync(lock, { force: true });
		closeSync(openSync(lock, "wx"));
		return () => rmSync(lock, { force: true });
	} catch {
		return undefined;
	}
}

type Options = {
	readonly all: boolean;
	readonly json: boolean;
	readonly window: Window;
};

function scan(home: string, { all, json, window }: Options): number {
	const folders = all ? undefined : worktrees();
	const found = [claudeFiles(home, folders), codexFiles(home)];
	let failed = found.reduce((sum, part) => sum + part.failed, 0);
	const results = found
		.flatMap(({ files }) => files)
		.flatMap((file) => {
			try {
				const read = parsed(file, folders, window);
				return read ? [{ ...read, client: file.client }] : [];
			} catch {
				failed++;
				return [];
			}
		});
	const calls = results.flatMap((result) => result.calls);
	if (calls.length === 0) {
		console.error(
			`reflect: 0 tool calls in ${results.length} session files. ${failed} files or folders failed. The session format can be new.`,
		);
		return 1;
	}
	const unique = uniqueCalls(calls);
	const byClient = (["claude", "codex"] as const).map((client) => ({
		client,
		files: results.filter((result) => result.client === client).length,
		calls: unique.filter((call) => call.client === client).length,
	}));
	for (const { client, files } of byClient.filter(
		(part) => part.files > 0 && part.calls === 0,
	))
		console.error(
			`reflect: ${files} session files of ${client} hold no call. Its session format can be new.`,
		);
	const table = classTable(unique);
	const summary = {
		scope: all ? "all" : "workspace",
		since: new Date(window.since).toISOString(),
		until: new Date(window.until).toISOString(),
		files: results.length,
		failed,
		unknownRecords: results.reduce((sum, { unknown }) => sum + unknown, 0),
		sessions: new Set(calls.map(({ session }) => session)).size,
		calls: unique.length,
		...Object.fromEntries(
			byClient.map(({ client, files, calls }) => [
				client,
				`${calls} calls in ${files} files`,
			]),
		),
	};
	if (json) {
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

function mayScanAll(now: Date): boolean {
	const env = process.env;
	const state = stateDir(env);
	const record = state && join(state, "reflect", "last-scan");
	const release = record && claimed(record);
	if (!record || !release) {
		console.error(
			"reflect: another scan of all projects starts now, or the state folder refuses a write. No session was read.",
		);
		return false;
	}
	try {
		const coCode = coCodeSession(env);
		const grant = scanGrant(
			{
				allProjects: true,
				coCode,
				ownerSaid:
					coCode &&
					ownerInput(env, env.CLAUDE_CODE_SESSION_ID ?? "", OWNER_WORDS) !==
						undefined,
				person: isPerson(),
				lastScan: lastScan(record),
			},
			now,
		);
		if (grant.kind === "refused") {
			console.error(`reflect: ${grant.reason} No session was read.`);
			return false;
		}
		writeFileSync(record, `${now.toISOString()}\n`);
		return true;
	} finally {
		release();
	}
}

function isPerson(): boolean {
	return (
		process.stdin.isTTY === true &&
		process.stdout.isTTY === true &&
		!agentShell(process.env)
	);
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
	const home = process.env.HOME ?? homedir();
	if (values.show !== undefined) return show(home, values.show, isPerson());
	const window: Window = {
		since: dateOf(values.since, now.getTime() - DEFAULT_DAYS * DAY_MS),
		until: dateOf(values.until, now.getTime()),
	};
	if (Number.isNaN(window.since) || Number.isNaN(window.until)) {
		console.error("reflect: --since and --until take a date.");
		return 1;
	}
	const options = { all: values["all-projects"], json: values.json, window };
	return options.all && !mayScanAll(now) ? 1 : scan(home, options);
}

if (import.meta.main)
	try {
		process.exitCode = main(process.argv.slice(2));
	} catch {
		console.error(`reflect: the command failed.\n${USAGE}`);
		process.exitCode = 1;
	}
