import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "./lib/files.ts";
import {
	changedSince,
	isVerdict,
	LEDGER_PATH,
	type LedgerEntry,
	lastScored,
	parseLedger,
	skillTrees,
} from "./lib/skill-ledger.ts";

const USAGE = [
	"usage:",
	"  bun scripts/check-skill-evals.ts [--block]",
	"  bun scripts/check-skill-evals.ts --older-than <days>",
	"  bun scripts/check-skill-evals.ts --record <skill>,... <promote|trim|mechanical> <result file or reason>",
	"",
].join("\n");

function stop(message: string): never {
	process.stderr.write(`skill-evals: ${message}\n${USAGE}`);
	process.exit(2);
}

function entries(): readonly LedgerEntry[] {
	const path = join(REPO_ROOT, LEDGER_PATH);
	const read = existsSync(path)
		? parseLedger(readFileSync(path, "utf8"))
		: undefined;
	if (read === undefined) return [];
	if (!read.ok) stop(read.error);
	const lost = read.value.find(
		(entry) =>
			entry.verdict !== "mechanical" &&
			!existsSync(join(REPO_ROOT, entry.evidence)),
	);
	if (lost !== undefined) stop(`${lost.evidence} is missing`);
	return read.value;
}

function today(): string {
	return new Date().toISOString().slice(0, 10);
}

function record(names: string, verdict: string, evidence: string): void {
	const trees = skillTrees(REPO_ROOT);
	if (!isVerdict(verdict)) stop(`unknown verdict ${verdict}`);
	const added = names.split(",").map((skill): LedgerEntry => {
		const tree = trees.get(skill);
		if (tree === undefined) stop(`unknown skill ${skill}`);
		return { skill, tree, date: today(), verdict, evidence };
	});
	if (verdict !== "mechanical" && !existsSync(join(REPO_ROOT, evidence)))
		stop(`${evidence} is missing`);
	const text = `${JSON.stringify([...entries(), ...added], null, "\t")}\n`;
	const checked = parseLedger(text);
	if (!checked.ok) stop(checked.error);
	writeFileSync(join(REPO_ROOT, LEDGER_PATH), text);
	process.stdout.write(`recorded: ${added.length} entries\n`);
}

function main(args: readonly string[]): number {
	const [flag, first = "", second = "", third = ""] = args;
	const trees = skillTrees(REPO_ROOT);
	switch (flag) {
		case "--record":
			if (third === "") stop("--record needs a skill, a verdict and evidence");
			record(first, second, third);
			return 0;
		case "--older-than": {
			const days = Number(first);
			if (!Number.isInteger(days) || days < 1)
				stop("--older-than needs a number of days");
			for (const line of lastScored(trees, entries(), today(), days))
				process.stdout.write(`audit: ${line}\n`);
			return 0;
		}
		case undefined:
		case "--block": {
			const label = flag === undefined ? "advice" : "stop";
			const found = changedSince(trees, entries());
			for (const line of found) process.stdout.write(`${label}: ${line}\n`);
			process.stdout.write(
				`skill-evals: ${trees.size} skills, ${found.length} with no current entry\n`,
			);
			return flag === undefined || found.length === 0 ? 0 : 1;
		}
		default:
			return stop(`unknown argument ${flag}`);
	}
}

process.exit(main(process.argv.slice(2)));
