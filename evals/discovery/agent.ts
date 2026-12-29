import { createHash } from "node:crypto";
import {
	cpSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { cleanEnv } from "../../scripts/lib/exec.ts";

export type Seen = {
	readonly opened: readonly string[];
	readonly tools: number;
	readonly text: string;
	readonly end: "change" | "answer" | "limit" | "time";
};

type Use = {
	readonly name: string;
	readonly input: Readonly<Record<string, unknown>>;
};

type Event =
	| {
			readonly type: "assistant";
			readonly message: {
				readonly content: readonly (Use & { readonly type: string })[];
			};
	  }
	| {
			readonly type: "result";
			readonly is_error: boolean;
			readonly result?: string;
	  }
	| { readonly type: "system" | "user" };

export type Version = {
	readonly arm: string;
	readonly plugin: string;
	readonly rules: string;
	readonly digest: string;
};

const PARALLEL = 20;
const SECONDS = 150;
const CHANGES = new Set(["Edit", "Write", "NotebookEdit"]);

const TOOLS = ["Read", "Glob", "Grep", "Skill"];
const SETTINGS = JSON.stringify({
	permissions: { deny: ["Read(~/**)"] },
	sandbox: {
		enabled: true,
		failIfUnavailable: true,
		autoAllowBashIfSandboxed: true,
		allowUnsandboxedCommands: false,
		filesystem: { denyRead: ["~/"] },
		network: { allowedDomains: [] },
	},
});

function skillsIn(use: Use): readonly string[] {
	if (use.name === "Skill")
		return [String(use.input.skill ?? "")].filter((name) =>
			name.startsWith("astack:"),
		);
	const text = JSON.stringify(use.input);
	return [
		...text.matchAll(/skills\/([a-z-]+)\/[\w./-]+\.md/g),
		...text.matchAll(/skill-path astack:([a-z-]+)/g),
	].map((match) => `astack:${match[1]}`);
}

function usesOf(event: Event): readonly Use[] {
	if (event.type !== "assistant") return [];
	return event.message.content.filter((part) => part.type === "tool_use");
}

function stateOf(folder: string): string {
	const hash = createHash("sha256");
	const visit = (path: string): void => {
		const full = join(folder, path);
		const found = lstatSync(full, { throwIfNoEntry: false });
		if (found?.isDirectory())
			for (const name of readdirSync(full).sort())
				if (path !== "" || name !== ".git") visit(join(path, name));
		if (found?.isFile()) hash.update(path).update(readFileSync(full));
	};
	for (const path of ["", ".git/HEAD", ".git/refs", ".git/packed-refs"])
		visit(path);
	return hash.digest("hex");
}

async function watch(
	model: string,
	{ plugin, rules }: Version,
	prompt: string,
	folder: string,
	maxTools: number,
): Promise<Seen> {
	const before = stateOf(folder);
	const child = Bun.spawn(
		[
			"claude",
			"-p",
			"--setting-sources",
			"",
			"--strict-mcp-config",
			"--no-session-persistence",
			"--plugin-dir",
			plugin,
			"--append-system-prompt",
			rules,
			"--model",
			model,
			"--output-format",
			"stream-json",
			"--verbose",
			"--settings",
			SETTINGS,
			"--allowed-tools",
			...TOOLS,
		],
		{
			cwd: folder,
			env: cleanEnv({ GIT_CONFIG_GLOBAL: "/dev/null" }),
			stdin: new Blob([prompt]),
			stdout: "pipe",
			stderr: "pipe",
		},
	);
	const opened = new Set<string>();
	let tools = 0;
	let late = false;
	const timer = setTimeout(() => {
		late = true;
		child.kill();
	}, SECONDS * 1000);
	const seen = (end: Seen["end"], text = ""): Seen => ({
		opened: [...opened].map((name) => name.replace("astack:", "")),
		tools,
		text,
		end,
	});
	const decoder = new TextDecoder();
	let rest = "";
	try {
		for await (const chunk of child.stdout) {
			const lines = (rest + decoder.decode(chunk, { stream: true })).split(
				"\n",
			);
			rest = lines.pop() ?? "";
			for (const line of lines) {
				const event = JSON.parse(line) as Event;
				const uses = usesOf(event);
				for (const use of uses)
					for (const name of skillsIn(use)) opened.add(name);
				tools += uses.length;
				if (uses.some((use) => CHANGES.has(use.name))) return seen("change");
				if (event.type === "user" && stateOf(folder) !== before)
					return seen("change");
				if (tools >= maxTools) return seen("limit");
				if (event.type === "result") {
					if (event.is_error) throw new Error(String(event.result));
					return seen("answer", event.result);
				}
			}
		}
		if (late) return seen("time");
		throw new Error(`no result: ${await new Response(child.stderr).text()}`);
	} finally {
		clearTimeout(timer);
		child.kill();
		await child.exited;
	}
}

async function inCopy(
	repo: string,
	cache: string,
	run: (folder: string) => Promise<Seen>,
): Promise<Seen> {
	mkdirSync(join(cache, "work"), { recursive: true });
	const folder = mkdtempSync(join(realpathSync(join(cache, "work")), "r-"));
	try {
		cpSync(repo, folder, { recursive: true, verbatimSymlinks: true });
		return await run(folder);
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
}

let active = 0;
const waiting: (() => void)[] = [];
async function slot<T>(work: () => Promise<T>): Promise<T> {
	if (active >= PARALLEL) await new Promise<void>((go) => waiting.push(go));
	active++;
	try {
		return await work();
	} finally {
		active--;
		waiting.shift()?.();
	}
}

export function versionOf(spec: string): Version {
	const [arm = "", folder = ""] = spec.split("=");
	const plugin = join(folder, "marketplace/plugins/astack");
	const hash = createHash("sha256");
	for (const path of [
		...new Bun.Glob("skills/**/*.md").scanSync(plugin),
	].sort())
		hash.update(path).update(readFileSync(join(plugin, path)));
	const rules = ["rules/astack.md", "rules/coding.md"]
		.map((path) => readFileSync(join(folder, path), "utf8"))
		.join("\n");
	return { arm, plugin, rules, digest: hash.update(rules).digest("hex") };
}

export async function runAgent(
	repo: string,
	cache: string,
	version: Version,
	model: string,
	prompt: string,
	run: number,
	maxTools: number,
): Promise<Seen> {
	const key = createHash("sha256")
		.update(JSON.stringify([version.digest, model, prompt, run, maxTools]))
		.digest("hex")
		.slice(0, 24);
	const file = join(cache, `${key}.json`);
	return slot(async () => {
		try {
			return JSON.parse(readFileSync(file, "utf8")) as Seen;
		} catch {}
		for (let attempt = 1; ; attempt++) {
			try {
				const seen = await inCopy(repo, cache, (folder) =>
					watch(model, version, prompt, folder, maxTools),
				);
				writeFileSync(file, JSON.stringify(seen));
				return seen;
			} catch (error) {
				if (attempt >= 3) throw error;
				await Bun.sleep(3000 * attempt);
			}
		}
	});
}
