import { createHash } from "node:crypto";
import {
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { cleanEnv } from "../../scripts/lib/exec.ts";

type Request = {
	readonly id: string;
	readonly request: string;
	readonly must: readonly string[];
	readonly may: readonly string[];
};

type Seen = {
	readonly opened: readonly string[];
	readonly tools: number;
	readonly end: "change" | "answer" | "limit" | "time";
};

type Row = Seen & {
	readonly id: string;
	readonly arm: string;
	readonly model: string;
	readonly run: number;
	readonly hit: boolean;
	readonly extra: readonly string[];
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

const USAGE =
	"bun evals/discovery/run.ts <repo> <cache> <out.json> <runs> <models> <arm>=<astack checkout>... -- <requests.json>";
const PARALLEL = 12;
const MAX_TOOLS = 14;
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

const args = process.argv.slice(2);
const cut = args.indexOf("--");
const [repo, cache, out, runs, models, ...arms] = args.slice(
	0,
	Math.max(0, cut),
);
const exam = args[cut + 1];
if (
	repo === undefined ||
	cache === undefined ||
	out === undefined ||
	runs === undefined ||
	models === undefined ||
	arms.length === 0 ||
	exam === undefined
) {
	process.stderr.write(`${USAGE}\n`);
	process.exit(2);
}
mkdirSync(join(cache, "work"), { recursive: true });
const work = realpathSync(join(cache, "work"));
const requests = JSON.parse(readFileSync(exam, "utf8")) as Request[];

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
	return ["status --porcelain", "rev-parse HEAD"]
		.map((command) =>
			Bun.spawnSync(["git", ...command.split(" ")], {
				cwd: folder,
				env: cleanEnv(),
			}).stdout.toString(),
		)
		.join();
}

async function watch(
	model: string,
	plugin: string,
	rules: string,
	prompt: string,
	folder: string,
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
	const seen = (end: Seen["end"]): Seen => ({
		opened: [...opened].map((name) => name.replace("astack:", "")),
		tools,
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
				if (tools >= MAX_TOOLS) return seen("limit");
				if (event.type === "result") {
					if (event.is_error) throw new Error(String(event.result));
					return seen("answer");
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

async function inCopy<T>(run: (folder: string) => Promise<T>): Promise<T> {
	const folder = mkdtempSync(join(work, "r-"));
	try {
		cpSync(repo ?? "", folder, { recursive: true, verbatimSymlinks: true });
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

async function descriptionsOf(plugin: string): Promise<string> {
	const listed = await Array.fromAsync(
		new Bun.Glob("skills/*/SKILL.md").scan(plugin),
	);
	return listed
		.sort()
		.map((path) =>
			readFileSync(join(plugin, path), "utf8").split("\n---\n", 1).join(""),
		)
		.join("\n");
}

const rows = await Promise.all(
	arms.flatMap((spec) => {
		const [arm = "", folder = ""] = spec.split("=");
		const plugin = join(folder, "marketplace/plugins/astack");
		const rules = ["rules/astack.md", "rules/coding.md"]
			.map((path) => readFileSync(join(folder, path), "utf8"))
			.join("\n");
		const text = descriptionsOf(plugin);
		return models.split(",").flatMap((model) =>
			requests.flatMap((item) =>
				Array.from({ length: Number(runs) }, async (_, at): Promise<Row> => {
					const key = createHash("sha256")
						.update(
							JSON.stringify([model, rules, await text, item.request, at]),
						)
						.digest("hex")
						.slice(0, 24);
					const file = join(cache, `${key}.json`);
					const seen = await slot(async (): Promise<Seen> => {
						try {
							return JSON.parse(readFileSync(file, "utf8")) as Seen;
						} catch {}
						for (let attempt = 1; ; attempt++) {
							try {
								const found = await inCopy((folder) =>
									watch(model, plugin, rules, item.request, folder),
								);
								writeFileSync(file, JSON.stringify(found));
								return found;
							} catch (error) {
								if (attempt >= 3) throw error;
								await Bun.sleep(3000 * attempt);
							}
						}
					});
					return {
						id: item.id,
						arm,
						model,
						run: at,
						...seen,
						hit: item.must.some((name) => seen.opened.includes(name)),
						extra: seen.opened.filter(
							(name) => !item.must.includes(name) && !item.may.includes(name),
						),
					};
				}),
			),
		);
	}),
);
writeFileSync(out, `${JSON.stringify(rows)}\n`);

const calls = new Set(
	requests.filter((r) => r.must.length > 0).map((r) => r.id),
);
const share = (list: readonly Row[], test: (row: Row) => boolean) =>
	list.length === 0
		? "-"
		: `${((100 * list.filter(test).length) / list.length).toFixed(1)}% of ${list.length}`;
for (const key of new Set(rows.map((row) => `${row.arm} ${row.model}`))) {
	const mine = rows.filter((row) => `${row.arm} ${row.model}` === key);
	const called = mine.filter((row) => calls.has(row.id));
	const plain = mine.filter((row) => !calls.has(row.id));
	console.log(
		`${key}: right skill ${share(called, (row) => row.hit)}, unrelated skill ${share(mine, (row) => row.extra.length > 0)}, any skill on a plain request ${share(plain, (row) => row.opened.length > 0)}`,
	);
}
