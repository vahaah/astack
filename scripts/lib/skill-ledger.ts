import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { err, ok, type Result } from "../../src/astack/result.ts";

export const LEDGER_PATH = "evals/skills/ledger.json";
const RESULTS = "evals/skills/results/";
const SKILLS = "marketplace/plugins/astack/skills";
const VERDICTS = ["promote", "trim", "mechanical"] as const;

export type Verdict = (typeof VERDICTS)[number];

export type LedgerEntry = {
	readonly skill: string;
	readonly tree: string;
	readonly date: string;
	readonly verdict: Verdict;
	readonly evidence: string;
};

export type SkillTrees = ReadonlyMap<string, string>;

export function isVerdict(value: unknown): value is Verdict {
	return VERDICTS.some((verdict) => verdict === value);
}

export function skillTrees(root: string): SkillTrees {
	const folder = join(root, SKILLS);
	return new Map(
		readdirSync(folder)
			.filter((name) => existsSync(join(folder, name, "SKILL.md")))
			.sort()
			.map((name) => {
				const hash = createHash("sha256");
				const files = readdirSync(join(folder, name), {
					recursive: true,
					encoding: "utf8",
				})
					.filter((path) => path.endsWith(".md"))
					.map((path) => path.replaceAll("\\", "/"))
					.sort();
				for (const path of files)
					hash.update(
						`${path}\0${readFileSync(join(folder, name, path), "utf8")}\0`,
					);
				return [name, hash.digest("hex").slice(0, 16)];
			}),
	);
}

function readEntry(value: unknown, at: number): Result<LedgerEntry, string> {
	const get = (key: string): unknown =>
		typeof value === "object" && value !== null
			? Reflect.get(value, key)
			: undefined;
	const text = (key: string): string => {
		const found = get(key);
		return typeof found === "string" ? found.trim() : "";
	};
	const verdict = get("verdict");
	const entry = {
		skill: text("skill"),
		tree: text("tree"),
		date: text("date"),
		evidence: text("evidence"),
	};
	if (!isVerdict(verdict))
		return err(`entry ${at} needs the verdict ${VERDICTS.join(", ")}`);
	if (
		entry.skill === "" ||
		!/^[0-9a-f]{16}$/.test(entry.tree) ||
		!/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
		entry.evidence === ""
	)
		return err(`entry ${at} needs skill, tree, date and evidence`);
	if (verdict !== "mechanical" && !entry.evidence.startsWith(RESULTS))
		return err(`entry ${at} needs a result file under ${RESULTS}`);
	return ok({ ...entry, verdict });
}

export function parseLedger(
	text: string,
): Result<readonly LedgerEntry[], string> {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		return err(`${LEDGER_PATH} is not valid JSON`);
	}
	if (!Array.isArray(parsed)) return err(`${LEDGER_PATH} must be a list`);
	const entries: LedgerEntry[] = [];
	for (const [at, value] of parsed.entries()) {
		const entry = readEntry(value, at);
		if (!entry.ok) return err(`${LEDGER_PATH}: ${entry.error}`);
		entries.push(entry.value);
	}
	return ok(entries);
}

function latest(
	entries: readonly LedgerEntry[],
	skill: string,
): LedgerEntry | undefined {
	return entries.filter((entry) => entry.skill === skill).at(-1);
}

export function changedSince(
	trees: SkillTrees,
	entries: readonly LedgerEntry[],
): readonly string[] {
	return [...trees].flatMap(([skill, tree]) => {
		const last = latest(entries, skill);
		if (last === undefined) return [`${skill}: the ledger has no entry`];
		return last.tree === tree
			? []
			: [`${skill}: the text changed after its entry of ${last.date}`];
	});
}

export function lastScored(
	trees: SkillTrees,
	entries: readonly LedgerEntry[],
	today: string,
	days: number,
): readonly string[] {
	const limit = Date.parse(today) - days * 86_400_000;
	return [...trees.keys()].flatMap((skill) => {
		const scored = entries
			.filter(
				(entry) => entry.skill === skill && entry.verdict !== "mechanical",
			)
			.at(-1);
		if (scored === undefined) return [`${skill}: no eval yet`];
		return Date.parse(scored.date) < limit
			? [`${skill}: last eval on ${scored.date}`]
			: [];
	});
}
