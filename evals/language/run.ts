import { createHash } from "node:crypto";
import {
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

type Model = "haiku" | "sonnet" | "opus";
type Question = { question: string; options: string[]; answer: number };
type Reply = { text: string; input: number; output: number; cost: number };
type Row = {
	part: "K" | "W" | "H" | "C";
	item: string;
	arm: string;
	model: Model;
	run: number;
	right: number;
	total: number;
	textTokens: number;
	cost: number;
};

const HERE = import.meta.dir;
const ROOT = resolve(HERE, "../..");
const RUNS = 3;
const CWD = mkdtempSync(join(tmpdir(), "language-eval-"));
const cache = process.argv[2] ?? join(CWD, "cache");
mkdirSync(cache, { recursive: true });
const parts = new Set((process.argv[3] ?? "K,W,H").split(","));

const read = (path: string) => readFileSync(join(HERE, path), "utf8");
const GUIDES = { notation: read("guide-1.md"), hybrid: read("guide-2.md") };
const STE = [
	"Write clear, plain English in the STE style.",
	"One idea for each sentence, at most 20 words. Active voice, simple present.",
	"No filler, no history that the reader does not need, no repeats.",
	"Copy each command, path, error text, number and owner word exactly.",
	"Say `unknown` for a fact that you did not check.",
].join("\n");

const TS_BLOCK = /```(?:ts|typescript)\n([\s\S]*?)```/;

let active = 0;
const waiting: (() => void)[] = [];
async function slot<T>(work: () => Promise<T>): Promise<T> {
	if (active >= 8) await new Promise<void>((go) => waiting.push(go));
	active++;
	try {
		return await work();
	} finally {
		active--;
		waiting.shift()?.();
	}
}

const asked = new Map<string, Promise<Reply>>();
function ask(
	id: string,
	model: Model,
	prompt: string,
	effort = "medium",
): Promise<Reply> {
	const key = `${id.replaceAll("/", "_")}-${digest(model, effort, prompt)}`;
	const known = asked.get(key);
	if (known !== undefined) return known;
	const reply = askOnce(key, model, prompt, effort);
	asked.set(key, reply);
	return reply;
}

function digest(...parts: readonly string[]): string {
	return createHash("sha256")
		.update(JSON.stringify(parts))
		.digest("hex")
		.slice(0, 16);
}

async function askOnce(
	key: string,
	model: Model,
	prompt: string,
	effort: string,
): Promise<Reply> {
	const file = join(cache, `${key}.json`);
	try {
		return JSON.parse(readFileSync(file, "utf8")) as Reply;
	} catch {}
	return slot(async () => {
		for (let attempt = 0; ; attempt++) {
			const child = Bun.spawn(
				[
					"claude",
					"-p",
					"--safe-mode",
					"--strict-mcp-config",
					"--no-session-persistence",
					"--tools",
					"",
					"--model",
					model,
					"--effort",
					effort,
					"--output-format",
					"json",
					"--system-prompt",
					"You are an engineer. Do exactly what the message asks.",
				],
				{ cwd: CWD, stdin: new Blob([prompt]), stdout: "pipe", stderr: "pipe" },
			);
			const out = await new Response(child.stdout).text();
			await child.exited;
			try {
				const { result, usage, total_cost_usd, is_error } = JSON.parse(out);
				if (is_error) throw new Error(result);
				const reply: Reply = {
					text: result,
					input:
						usage.input_tokens +
						(usage.cache_creation_input_tokens ?? 0) +
						(usage.cache_read_input_tokens ?? 0),
					output: usage.output_tokens,
					cost: total_cost_usd,
				};
				writeFileSync(file, JSON.stringify(reply));
				return reply;
			} catch (error) {
				if (attempt >= 2)
					throw new Error(`${key}: ${error} ${out.slice(0, 200)}`);
			}
		}
	});
}

function exam(text: string, questions: readonly Question[]): string {
	const list = questions.map(
		(q, at) =>
			`${at + 1}. ${q.question}\n${q.options.map((o, n) => `   ${n}) ${o}`).join("\n")}`,
	);
	const source =
		text === ""
			? "You have no text. Give your best guess."
			: `Answer from this text only.\n\n<text>\n${text}\n</text>`;
	return `${source}\n\n${list.join("\n")}\n\nReply with one JSON array of ${questions.length} option numbers in order, and nothing else.`;
}

function rightAnswers(reply: string, questions: readonly Question[]): number {
	const found = /\[[\d,\s]*\](?!.*\[)/s.exec(reply)?.[0];
	const given: number[] = found === undefined ? [] : JSON.parse(found);
	return questions.filter((q, at) => given[at] === q.answer).length;
}

const tokenCache = new Map<string, Promise<number>>();
function tokensOf(id: string, text: string): Promise<number> {
	const known = tokenCache.get(id);
	if (known !== undefined) return known;
	const count = Promise.all([
		ask(`tokens-${id}`, "sonnet", `${text}\nReply with the word ok.`),
		ask("tokens-empty", "sonnet", "\nReply with the word ok."),
	]).then(([full, empty]) => full.input - empty.input);
	tokenCache.set(id, count);
	return count;
}

const json = <T>(path: string): T => JSON.parse(read(path)) as T;
const each = <T>(items: readonly T[], work: (item: T) => Promise<Row[]>) =>
	Promise.all(items.map(work)).then((rows) => rows.flat());
const cells = <T>(items: readonly T[], models: readonly Model[], runs = RUNS) =>
	items.flatMap((item) =>
		models.flatMap((model) =>
			Array.from({ length: runs }, (_, run) => ({ item, model, run })),
		),
	);

async function inSte(log: string): Promise<string> {
	const entries = log.split(/\n(?=(?:gone )?\d{4}\.D\d+ )/).slice(1);
	const groups = Array.from(
		{ length: Math.ceil(entries.length / 24) },
		(_, at) => entries.slice(at * 24, at * 24 + 24).join("\n"),
	);
	const parts = await Promise.all(
		groups.map((group, at) =>
			ask(
				`K-ste-${at}`,
				"opus",
				`${STE}\n\nRewrite each decision below in that style for another agent. Keep its number, each rule, condition, order, number, default, reason, rejected choice and evidence. Use as few words as you can. Use no operators. Reply with the entries only.\n\n${group}`,
			),
		),
	);
	return parts.map((one) => one.text).join("\n\n");
}

async function knowledge(): Promise<Row[]> {
	const questions = [
		...json<Question[]>("questions-a.json"),
		...json<Question[]>("questions-b.json"),
	];
	const dir = join(ROOT, "docs/adr");
	const log = readFileSync(join(dir, "DECISIONS.md"), "utf8");
	const texts = {
		prose: readdirSync(dir)
			.filter((name) => /^\d{4}-/.test(name))
			.sort()
			.map((name) => readFileSync(join(dir, name), "utf8"))
			.join("\n\n"),
		notation: log,
		ste: await inSte(log),
		none: "",
	};
	return each(
		cells(["prose", "notation", "ste", "none"] as const, [
			"haiku",
			"sonnet",
			"opus",
		]),
		async ({ item: arm, model, run }) => {
			const reply = await ask(
				`K-${arm}-${model}-${run}`,
				model,
				exam(texts[arm], questions),
			);
			return [
				{
					part: "K",
					item: "log",
					arm,
					model,
					run,
					right: rightAnswers(reply.text, questions),
					total: questions.length,
					textTokens:
						arm === "none" ? 0 : await tokensOf(`K-${arm}`, texts[arm]),
					cost: reply.cost,
				},
			];
		},
	);
}

async function translate(
	id: string,
	text: string,
	guide: string,
): Promise<string> {
	const reply = await ask(
		id,
		"opus",
		`${guide}\n\nTranslate this brief into the astack language for another agent. Lose no rule, number, order, default or exception. Keep the ts code block as it is. Reply with the brief only.\n\n<brief>\n${text}\n</brief>`,
	);
	return reply.text;
}

const SYSTEM = [
	"/usr/lib",
	"/System/Library",
	"/System/Volumes/Preboot/Cryptexes",
	"/private/var/db/dyld",
];

function sandbox(folder: string): string {
	const bun = JSON.stringify(realpathSync(process.execPath));
	const own = `(subpath ${JSON.stringify(folder)})`;
	const system = SYSTEM.map((path) => `(subpath "${path}")`).join(" ");
	return [
		"(version 1)",
		"(deny default)",
		`(allow process-exec (literal ${bun}))`,
		"(allow sysctl-read)",
		"(allow file-read-metadata)",
		`(allow file-read* (literal "/") (literal ${bun}) ${system} (literal "/dev/null") (literal "/dev/urandom") (literal "/dev/random") ${own})`,
		`(allow file-write* ${own} (literal "/dev/null"))`,
	].join("\n");
}

async function passed(folderOf: string, code: string): Promise<number> {
	const folder = mkdtempSync(join(CWD, "w-"));
	writeFileSync(join(folder, "solution.ts"), code);
	writeFileSync(
		join(folder, "solution.test.ts"),
		read(`${folderOf}/solution.test.ts`),
	);
	const child = Bun.spawn(
		[
			"/usr/bin/sandbox-exec",
			"-p",
			sandbox(realpathSync(folder)),
			realpathSync(process.execPath),
			"test",
			"--timeout",
			"2000",
		],
		{
			cwd: folder,
			env: { HOME: folder, TMPDIR: folder, PATH: "/usr/bin:/bin" },
			stdout: "pipe",
			stderr: "pipe",
			timeout: 30_000,
			killSignal: "SIGKILL",
		},
	);
	const log = await new Response(child.stderr).text();
	await child.exited;
	return Number(/^\s*(\d+) pass$/m.exec(log)?.[1] ?? 0);
}

async function work(): Promise<Row[]> {
	const tasks = readdirSync(join(HERE, "tasks")).sort();
	const items = tasks.flatMap((task) =>
		(["prose", "notation", "hybrid"] as const).map((arm) => ({ task, arm })),
	);
	return each(
		cells(items, ["haiku", "sonnet"]),
		async ({ item: { task, arm }, model, run }) => {
			const prose = read(`tasks/${task}/spec.md`);
			const brief =
				arm === "prose"
					? prose
					: await translate(
							`W-translate-${task}${arm === "hybrid" ? "-hybrid" : ""}`,
							prose,
							GUIDES[arm],
						);
			const reply = await ask(
				`W-${task}-${arm}-${model}-${run}`,
				model,
				`${brief}\n\nWrite the function in TypeScript. Reply with one ts code block that holds the whole module, and nothing else.`,
			);
			const code = /```(?:ts|typescript)\n([\s\S]*?)```/.exec(reply.text)?.[1];
			const total =
				read(`tasks/${task}/solution.test.ts`).match(/^\s*(?:test|it)\(/gm)
					?.length ?? 0;
			return [
				{
					part: "W",
					item: task,
					arm,
					model,
					run,
					right: code === undefined ? 0 : await passed(`tasks/${task}`, code),
					total,
					textTokens: await tokensOf(`W-${task}-${arm}`, brief),
					cost: reply.cost,
				},
			];
		},
	);
}

async function handoffs(): Promise<Row[]> {
	const records = [
		...json<{ id: string; record: string; questions: Question[] }[]>(
			"handoffs-a.json",
		),
		...json<{ id: string; record: string; questions: Question[] }[]>(
			"handoffs-b.json",
		),
	];
	const items = records.flatMap((record) =>
		(["prose", "notation", "hybrid"] as const).map((arm) => ({ record, arm })),
	);
	return each(
		cells(items, ["haiku", "sonnet"]),
		async ({ item: { record, arm }, model, run }) => {
			const { id } = record;
			const sent = await ask(
				`H-send-${id}-${arm}-${run}`,
				"opus",
				`${arm === "prose" ? STE : GUIDES[arm]}\n\nThese are your raw notes. You stop now, and another agent takes over with your handoff only. Write that handoff. Keep all that the next agent needs, and make it as short as you can. Reply with the handoff only.\n\n<notes>\n${record.record}\n</notes>`,
			);
			const reply = await ask(
				`H-${id}-${arm}-${model}-${run}`,
				model,
				exam(sent.text, record.questions),
			);
			return [
				{
					part: "H",
					item: id,
					arm,
					model,
					run,
					right: rightAnswers(reply.text, record.questions),
					total: record.questions.length,
					textTokens: await tokensOf(`H-${id}-${arm}-${run}`, sent.text),
					cost: reply.cost,
				},
			];
		},
	);
}

const rows = [
	...(parts.has("K") ? await knowledge() : []),
	...(parts.has("W") ? await work() : []),
	...(parts.has("H") ? await handoffs() : []),
	...(parts.has("C") ? await chains() : []),
];
async function chains(): Promise<Row[]> {
	const items = readdirSync(join(HERE, "hard"))
		.sort()
		.flatMap((task) =>
			(["prose", "notation", "hybrid", "direct"] as const).map((arm) => ({
				task,
				arm,
			})),
		);
	const all = cells(items, ["haiku", "sonnet"], 5);
	return each(all, async ({ item: { task, arm }, model, run }) => {
		const request = read(`hard/${task}/request.md`);
		const key = `C-${task}-${arm}`;
		const row = async (
			code: string | undefined,
			text: number,
			cost: number,
		) => {
			const total =
				read(`hard/${task}/solution.test.ts`).match(/^\s*(?:test|it)\(/gm)
					?.length ?? 0;
			return [
				{
					part: "C" as const,
					item: task,
					arm,
					model,
					run,
					right: code === undefined ? 0 : await passed(`hard/${task}`, code),
					total,
					textTokens: text,
					cost,
				},
			];
		};
		if (arm === "direct") {
			const reply = await ask(
				`${key}-${model}-${run}`,
				model,
				`${request}\n\nWrite this module in TypeScript. Reply with one ts code block that holds the whole module, and nothing else.`,
				"low",
			);
			return row(TS_BLOCK.exec(reply.text)?.[1], 0, reply.cost);
		}
		const style = arm === "prose" ? STE : GUIDES[arm];
		const brief = await ask(
			`${key}-brief-${run}`,
			"opus",
			`${style}\n\nAn owner sent the request below. Write the brief for a worker who never sees the request and cannot ask you. The worker must be able to build the whole module from your brief alone. Lose no rule, number, order, default or exception. Keep the ts code block of the request. Reply with the brief only.\n\n<request>\n${request}\n</request>`,
		);
		const first = await ask(
			`${key}-first-${model}-${run}`,
			model,
			`${style}\n\nThis is your brief:\n\n<brief>\n${brief.text}\n</brief>\n\nBuild about the first half of the rules in a TypeScript module that compiles. Then stop. Another worker finishes the module. That worker sees only your module and your handoff, and never the brief. Write the handoff in the style above.\n\nReply with one ts code block that holds the module, then the handoff between <handoff> and </handoff>.`,
			"low",
		);
		const half = TS_BLOCK.exec(first.text)?.[1] ?? "";
		const handoff =
			/<handoff>([\s\S]*?)(?:<\/handoff>|$)/.exec(first.text)?.[1] ?? "";
		const second = await ask(
			`${key}-second-${model}-${run}`,
			model,
			`Another worker started this module and stopped. Finish it from the handoff.\n\n<module>\n${half}\n</module>\n\n<handoff>\n${handoff}\n</handoff>\n\nReply with one ts code block that holds the whole finished module, and nothing else.`,
			"low",
		);
		const text =
			(await tokensOf(`${key}-brief-${run}`, brief.text)) +
			(await tokensOf(`${key}-handoff-${model}-${run}`, handoff));
		return row(TS_BLOCK.exec(second.text)?.[1], text, first.cost + second.cost);
	});
}

const mean = (list: readonly number[]) =>
	list.reduce((sum, one) => sum + one, 0) / Math.max(1, list.length);
const score = (list: readonly Row[]) =>
	100 * mean(list.map(({ right, total }) => right / total));
for (const part of parts)
	for (const arm of ["prose", "notation", "hybrid", "ste", "direct", "none"]) {
		const list = rows.filter((row) => row.part === part && row.arm === arm);
		if (list.length === 0) continue;
		const models = [...new Set(list.map((row) => row.model))].map(
			(model) =>
				`${model} ${score(list.filter((row) => row.model === model)).toFixed(1)}`,
		);
		console.log(
			`${part} ${arm}: ${score(list).toFixed(1)} (${models.join(", ")}), text ${Math.round(mean(list.map((row) => row.textTokens)))} tokens, ${list.length} runs`,
		);
	}
const spent = readdirSync(cache).reduce(
	(sum, name) =>
		sum + (JSON.parse(readFileSync(join(cache, name), "utf8")) as Reply).cost,
	0,
);
console.log(`cost: ${spent.toFixed(2)} USD`);
writeFileSync(
	join(cache, "../rows.json"),
	`${JSON.stringify(rows, null, "\t")}\n`,
);
