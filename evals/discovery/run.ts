import { readFileSync, writeFileSync } from "node:fs";
import { runAgent, versionOf } from "./agent.ts";

type Request = {
	readonly id: string;
	readonly request: string;
	readonly must: readonly string[];
	readonly may: readonly string[];
};

type Situation = {
	readonly id: string;
	readonly files: readonly string[];
	readonly situation: string;
	readonly options: readonly string[];
	readonly answers: readonly number[];
};

const USAGE =
	"bun evals/discovery/run.ts <repo> <cache> <out.json> <runs> <models> <arm>=<astack checkout>... -- <requests.json or situations.json>";
const REQUEST_TOOLS = 14;
const SITUATION_TOOLS = 12;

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
const items = JSON.parse(readFileSync(exam, "utf8")) as readonly (
	| Request
	| Situation
)[];

function promptOf(item: Request | Situation): string {
	if ("request" in item) return item.request;
	const options = item.options.map((option, n) => `${n}) ${option}`).join("\n");
	return `You work as the coding agent in the situation below. Its repo is not on this machine, so do not look for its files.\n\n${item.situation}\n${options}\n\nChoose every option that is right, and no other. End with one line that holds only a JSON array of option numbers, such as [0,2].`;
}

function chosen(text: string): string {
	const last = text.match(/\[\s*(?:\d+\s*(?:,\s*\d+\s*)*)?\]/g)?.at(-1) ?? "[]";
	return JSON.stringify((JSON.parse(last) as number[]).toSorted());
}

const rows = await Promise.all(
	arms.map(versionOf).flatMap((version) =>
		models.split(",").flatMap((model) =>
			items.flatMap((item) =>
				Array.from({ length: Number(runs) }, async (_, run) => {
					const limit = "request" in item ? REQUEST_TOOLS : SITUATION_TOOLS;
					const { text, ...seen } = await runAgent(
						repo,
						cache,
						version,
						model,
						promptOf(item),
						run,
						limit,
					);
					const about =
						"request" in item
							? item
							: { must: [item.files[0]?.split("/")[0] ?? ""], may: undefined };
					return {
						id: item.id,
						arm: version.arm,
						model,
						run,
						...seen,
						plain: about.must.length === 0,
						hit: about.must.some((name) => seen.opened.includes(name)),
						unrelated: seen.opened.filter(
							(name) =>
								about.may !== undefined &&
								![...about.must, ...about.may].includes(name),
						),
						right:
							"request" in item
								? null
								: chosen(text) === JSON.stringify(item.answers.toSorted()),
					};
				}),
			),
		),
	),
);
writeFileSync(out, `${JSON.stringify(rows)}\n`);

type Row = (typeof rows)[number];

function share(list: readonly Row[], test: (row: Row) => boolean): string {
	return list.length === 0
		? "-"
		: `${((100 * list.filter(test).length) / list.length).toFixed(1)}% of ${list.length}`;
}

for (const key of new Set(rows.map((row) => `${row.arm} ${row.model}`))) {
	const mine = rows.filter((row) => `${row.arm} ${row.model}` === key);
	const parts = mine.some((row) => row.right !== null)
		? [
				`right answers ${share(mine, (row) => row.right === true)}`,
				`opened the skill ${share(mine, (row) => row.hit)}`,
				`right with the skill ${share(
					mine.filter((row) => row.hit),
					(row) => row.right === true,
				)}`,
				`right without ${share(
					mine.filter((row) => !row.hit),
					(row) => row.right === true,
				)}`,
			]
		: [
				`right skill ${share(
					mine.filter((row) => !row.plain),
					(row) => row.hit,
				)}`,
				`unrelated skill ${share(mine, (row) => row.unrelated.length > 0)}`,
				`any skill on a plain request ${share(
					mine.filter((row) => row.plain),
					(row) => row.opened.length > 0,
				)}`,
			];
	console.log(`${key}: ${parts.join(", ")}`);
}
