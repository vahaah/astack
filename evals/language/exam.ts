import { createHash } from "node:crypto";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Item = {
	readonly id: string;
	readonly files: readonly string[];
	readonly situation: string;
	readonly options: readonly string[];
	readonly answers: readonly number[] | null;
};

type Reply = { readonly text: string; readonly cost: number };

type Row = {
	readonly id: string;
	readonly arm: string;
	readonly model: string;
	readonly run: number;
	readonly given: readonly number[];
	readonly ok: boolean;
};

const USAGE =
	"bun evals/language/exam.ts <cache> <runs> <models> <batch> <arm>=<folder|none>... -- <exam.json>...";
const SYSTEM =
	"You are a software engineering agent. Follow the instruction files exactly.";
const PARALLEL = 10;
const CWD = mkdtempSync(join(realpathSync(tmpdir()), "exam-"));

const args = process.argv.slice(2);
const cut = args.indexOf("--");
const [cache, runs, models, batch, ...arms] = args.slice(0, Math.max(0, cut));
if (
	cache === undefined ||
	runs === undefined ||
	models === undefined ||
	batch === undefined ||
	arms.length === 0
) {
	process.stderr.write(`${USAGE}\n`);
	process.exit(2);
}
mkdirSync(cache, { recursive: true });

const items = args
	.slice(cut + 1)
	.flatMap((path) => JSON.parse(readFileSync(path, "utf8")) as Item[])
	.filter((item) => item.answers !== null);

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

async function start(model: string, prompt: string): Promise<Reply> {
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
			"low",
			"--output-format",
			"json",
			"--system-prompt",
			SYSTEM,
		],
		{ cwd: CWD, stdin: new Blob([prompt]), stdout: "pipe", stderr: "pipe" },
	);
	const out = await new Response(child.stdout).text();
	await child.exited;
	const data = JSON.parse(out);
	if (data.is_error) throw new Error(data.result);
	return { text: data.result, cost: data.total_cost_usd };
}

async function ask(model: string, prompt: string, run: number): Promise<Reply> {
	const key = createHash("sha256")
		.update(JSON.stringify([model, prompt, run]))
		.digest("hex")
		.slice(0, 24);
	const file = join(cache ?? CWD, `${key}.json`);
	try {
		return JSON.parse(readFileSync(file, "utf8")) as Reply;
	} catch {}
	return slot(async () => {
		for (let attempt = 1; ; attempt++) {
			try {
				const reply = await start(model, prompt);
				writeFileSync(file, JSON.stringify(reply));
				return reply;
			} catch (error) {
				if (attempt >= 4) throw error;
				await Bun.sleep(3000 * attempt);
			}
		}
	});
}

function promptOf(folder: string, group: readonly Item[]): string {
	const files = group[0]?.files ?? [];
	const text =
		folder === "none"
			? "No instruction file is open."
			: files
					.map(
						(path) =>
							`<file path="${path}">\n${readFileSync(join(folder, path), "utf8")}\n</file>`,
					)
					.join("\n\n");
	const questions = group.map(
		(item, at) =>
			`Situation ${at + 1}. ${item.situation}\n${item.options.map((option, n) => `   ${n}) ${option}`).join("\n")}`,
	);
	return `${text}\n\nEach situation is separate. Choose every option that the instruction files support, and no other.\n\n${questions.join("\n\n")}\n\nReply with one JSON array of ${group.length} arrays of option numbers, in order, and nothing else. Example: [[0,2],[1]]`;
}

function answersIn(text: string): readonly (readonly number[])[] {
	try {
		return JSON.parse(/\[\s*\[[\s\S]*\]\s*\]/.exec(text)?.[0] ?? "[]");
	} catch {
		return [];
	}
}

const size = Number(batch);
const groups = [
	...Map.groupBy(items, (item) => item.files.join("|")).values(),
].flatMap((group) =>
	Array.from({ length: Math.ceil(group.length / size) }, (_, at) =>
		group.slice(at * size, at * size + size),
	),
);

let cost = 0;
const rows: Row[] = [];
await Promise.all(
	arms.flatMap((pair) => {
		const [arm = "", folder = "none"] = pair.split("=");
		return groups.flatMap((group) =>
			models.split(",").flatMap((model) =>
				Array.from({ length: Number(runs) }, async (_, run) => {
					const reply = await ask(model, promptOf(folder, group), run);
					cost += reply.cost;
					const given = answersIn(reply.text);
					group.forEach((item, at) => {
						const sorted = [...(given[at] ?? [])].sort((a, b) => a - b);
						rows.push({
							id: item.id,
							arm,
							model,
							run,
							given: sorted,
							ok: JSON.stringify(sorted) === JSON.stringify(item.answers),
						});
					});
				}),
			),
		);
	}),
);

const share = (list: readonly Row[]) =>
	((100 * list.filter((row) => row.ok).length) / list.length).toFixed(1);
for (const pair of arms) {
	const arm = pair.split("=")[0];
	const own = rows.filter((row) => row.arm === arm);
	const each = models
		.split(",")
		.map(
			(model) => `${model} ${share(own.filter((row) => row.model === model))}`,
		);
	process.stdout.write(`${arm}: ${share(own)} (${each.join(", ")})\n`);
}
process.stdout.write(`${items.length} items, ${cost.toFixed(2)} USD\n`);
writeFileSync(
	join(cache, "rows.json"),
	`${JSON.stringify(rows, null, "\t")}\n`,
);
