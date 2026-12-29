import {
	chmodSync,
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";
import { cleanEnv, run } from "./lib/exec.ts";
import { REPO_ROOT } from "./lib/files.ts";
import {
	type Grade,
	gradeCode,
	gradeReview,
	type Kit,
	NO_GRADE,
} from "./lib/skill-grade.ts";

const CASES = join(REPO_ROOT, "evals/skills");
const KIT = join(REPO_ROOT, "evals/kit");
const PLUGIN = "marketplace/plugins/astack";
const BASE = "/tmp/work-kits";

type Arm = { readonly name: string; readonly ref: string | undefined };

type Options = {
	readonly arms: readonly Arm[];
	readonly model: string;
	readonly runs: number;
	readonly jobs: number;
	readonly cases: readonly string[];
	readonly out: string;
};

type RunRow = {
	readonly case: string;
	readonly arm: string;
	readonly model: string;
	readonly grade: Grade;
	readonly opened: readonly string[];
	readonly outputTokens: number;
	readonly inputTokens: number;
	readonly costUsd: number;
	readonly seconds: number;
	readonly error: string | null;
};

type EvalRun = {
	readonly tracePath?: string;
	readonly costUsd?: number;
	readonly durationSeconds?: number;
	readonly error?: string | null;
};

type EvalResult = {
	readonly cases: readonly {
		readonly name: string;
		readonly arms: Readonly<Record<string, readonly EvalRun[]>>;
	}[];
};

function fail(message: string): never {
	process.stderr.write(`skill-eval: ${message}\n`);
	process.exit(2);
}

function options(args: readonly string[]): Options {
	const arms: Arm[] = [];
	const cases: string[] = [];
	const single = new Map<string, string>();
	for (let at = 0; at < args.length; at += 2) {
		const flag = args[at] ?? "";
		const value = args[at + 1];
		if (value === undefined) fail(`${flag} needs a value`);
		if (flag === "--arm") {
			const [name = "", ref] = value.split("=");
			arms.push({ name, ref });
		} else if (flag === "--case") cases.push(value);
		else if (["--model", "--runs", "--jobs", "--out"].includes(flag))
			single.set(flag, value);
		else fail(`unknown argument ${flag}`);
	}
	const out = single.get("--out");
	if (arms.length === 0 || out === undefined)
		fail("give one --arm or more, and --out");
	const known = readdirSync(CASES).filter((name) =>
		existsSync(join(CASES, name, "prompt.md")),
	);
	return {
		arms,
		model: single.get("--model") ?? "opus",
		runs: Number(single.get("--runs") ?? 4),
		jobs: Number(single.get("--jobs") ?? 4),
		cases: cases.length === 0 ? known : cases,
		out,
	};
}

async function must(argv: readonly string[], cwd: string): Promise<string> {
	const ran = await run(argv, { cwd, timeoutSeconds: 180 });
	if (ran.exitCode !== 0) fail(`${argv.join(" ")}: ${ran.stderr}`);
	return ran.stdout;
}

async function prepareKit(root: string): Promise<Kit> {
	const folder = join(root, "kit");
	cpSync(KIT, folder, { recursive: true });
	await must(["bun", "install", "--silent"], folder);
	const venv = join(folder, ".venv");
	await must(["python3", "-m", "venv", venv], folder);
	await must(
		[join(venv, "bin/pip"), "install", "-q", "pytest", "hypothesis"],
		folder,
	);
	return { folder, pytest: join(venv, "bin/pytest") };
}

function fixture(kit: Kit, seed: string, python: boolean): string {
	return [
		"#!/bin/bash",
		"set -euo pipefail",
		`cp -R "${seed}/." .`,
		...(python
			? [`ln -s "${kit.folder}/.venv" .venv`, "printf '.venv\\n' > .gitignore"]
			: [
					`cp "${kit.folder}/package.json" "${kit.folder}/tsconfig.json" .`,
					`cp -cR "${kit.folder}/node_modules" . 2>/dev/null || cp -R "${kit.folder}/node_modules" .`,
					"printf 'node_modules\\n' > .gitignore",
				]),
		"git init -q .",
		"git add -A",
		"git -c user.name=dev -c user.email=dev@example.com commit -qm 'Add the module'",
		"",
	].join("\n");
}

function installCases(
	root: string,
	plugin: string,
	kit: Kit,
	cases: readonly string[],
	rules: string,
): void {
	for (const name of cases) {
		const from = join(CASES, name);
		const seed = join(root, "seeds", name);
		if (!existsSync(seed))
			cpSync(join(from, "seed"), seed, { recursive: true });
		const to = join(plugin, "evals", name);
		mkdirSync(join(to, "graders"), { recursive: true });
		const python = existsSync(join(from, "hidden/probe_test.py"));
		const hint = python ? "\nRun the tests with `.venv/bin/pytest`.\n" : "";
		writeFileSync(
			join(to, "prompt.md"),
			`---\nmax_turns: 60\ntimeout_seconds: 600\nallowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]\n---\n\n${readFileSync(join(from, "prompt.md"), "utf8")}${hint}`,
		);
		writeFileSync(
			join(to, "case.yaml"),
			`schema_version: "1.1"\nname: ${name}\ncontext:\n  scaffold_script: fixture.sh\nexecution:\n  append_system_prompt: ${JSON.stringify(rules)}\n`,
		);
		writeFileSync(join(to, "fixture.sh"), fixture(kit, seed, python));
		writeFileSync(
			join(to, "graders/ended.md"),
			'---\ntype: regex\npattern: "[a-z]"\n---\n',
		);
	}
}

const RULES = ["rules/astack.md", "rules/coding.md"];

type Installed = { readonly plugin: string; readonly rules: string };

async function installArm(root: string, arm: Arm): Promise<Installed> {
	const folder = join(root, arm.name);
	mkdirSync(folder, { recursive: true });
	if (arm.ref === undefined) {
		mkdirSync(join(folder, ".claude-plugin"));
		writeFileSync(
			join(folder, ".claude-plugin/plugin.json"),
			`${JSON.stringify({ name: "empty", version: "0.0.1", description: "No skill." })}\n`,
		);
		return { plugin: folder, rules: " " };
	}
	const tar = join(root, `${arm.name}.tar`);
	await must(
		["git", "archive", "-o", tar, arm.ref, PLUGIN, ...RULES],
		REPO_ROOT,
	);
	await must(["tar", "-xf", tar, "-C", folder], root);
	return {
		plugin: join(folder, PLUGIN),
		rules: RULES.map((path) => readFileSync(join(folder, path), "utf8")).join(
			"\n",
		),
	};
}

type Trace = {
	readonly opened: readonly string[];
	readonly input: number;
	readonly output: number;
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function eventIn(line: string): unknown {
	try {
		return JSON.parse(line);
	} catch {
		return undefined;
	}
}

export function readTrace(path: string, plugin: string): Trace {
	const opened = new Set<string>();
	const usage = new Map<string, readonly [number, number]>();
	for (const line of readFileSync(path, "utf8").split("\n")) {
		if (line.trim() === "") continue;
		const event = eventIn(line);
		const message = isRecord(event) ? event.message : undefined;
		if (!isRecord(message)) continue;
		const { id, usage: used, content } = message;
		if (typeof id === "string" && isRecord(used)) {
			const count = (key: string): number => Number(used[key] ?? 0);
			usage.set(id, [
				count("input_tokens") +
					count("cache_read_input_tokens") +
					count("cache_creation_input_tokens"),
				count("output_tokens"),
			]);
		}
		for (const part of Array.isArray(content) ? content : []) {
			if (!isRecord(part) || part.type !== "tool_use") continue;
			const input = JSON.stringify(part.input);
			if (part.name === "Skill" && isRecord(part.input))
				opened.add(`skill ${String(part.input.skill)}`);
			for (const match of input.matchAll(/skills\/([\w./-]+\.md)/g))
				if (input.includes(plugin) || part.name === "Read")
					opened.add(match[1] ?? "");
		}
	}
	const rows = [...usage.values()];
	return {
		opened: [...opened].sort(),
		input: rows.reduce((sum, [input]) => sum + input, 0),
		output: rows.reduce((sum, [, output]) => sum + output, 0),
	};
}

function collect(kept: string, to: string): void {
	const sealed = join(kept, "sealed");
	chmodSync(kept, 0o700);
	chmodSync(sealed, 0o700);
	const from = join(sealed, "home/cwd");
	mkdirSync(to, { recursive: true });
	for (const name of readdirSync(from))
		if (!["node_modules", ".git", ".venv", "package.json"].includes(name))
			cpSync(join(from, name), join(to, name), {
				recursive: true,
				filter: (path) => !/__pycache__|\.hypothesis|\.pytest_cache/.test(path),
			});
}

export function gradeOf(kit: Kit, kase: string, work: string): Promise<Grade> {
	const folder = join(CASES, kase);
	return existsSync(join(folder, "hidden"))
		? gradeCode(kit, kase, folder, work)
		: Promise.resolve(gradeReview(folder, work));
}

export async function rowOf(
	kit: Kit,
	root: string,
	kase: string,
	index: number,
	arm: string,
	model: string,
	plugin: string,
	one: EvalRun,
): Promise<RunRow> {
	const work = join(root, "work", arm, kase, String(index));
	const trace =
		one.tracePath !== undefined && existsSync(one.tracePath)
			? one.tracePath
			: undefined;
	if (trace !== undefined) collect(resolve(trace, "../.."), work);
	const read =
		trace === undefined
			? { opened: [], input: 0, output: 0 }
			: readTrace(trace, plugin);
	return {
		case: kase,
		arm,
		model,
		grade:
			trace === undefined
				? { ...NO_GRADE, note: "no trace" }
				: await gradeOf(kit, kase, work),
		opened: read.opened,
		inputTokens: read.input,
		outputTokens: read.output,
		costUsd: one.costUsd ?? 0,
		seconds: one.durationSeconds ?? 0,
		error: one.error ?? null,
	};
}

async function evalArm(
	root: string,
	kit: Kit,
	arm: Arm,
	options: Options,
): Promise<readonly RunRow[]> {
	const { plugin, rules } = await installArm(root, arm);
	installCases(root, plugin, kit, options.cases, rules);
	const json = join(root, `${arm.name}.json`);
	const ran = await run(
		[
			"claude",
			"plugin",
			"eval",
			plugin,
			"--trust-plugin",
			"--scaffold",
			"--no-publish",
			"--keep-temp",
			"--ablation",
			"none",
			"--runs",
			String(options.runs),
			"-j",
			String(options.jobs),
			"--model",
			options.model,
			"--json",
			json,
			"--allow-tools",
			"Write",
			"Edit",
			"Bash",
		],
		{ cwd: root, timeoutSeconds: 7200, env: cleanEnv() },
	);
	if (!existsSync(json))
		fail(`arm ${arm.name} wrote no result: ${ran.stderr.slice(-800)}`);
	const result: EvalResult = JSON.parse(readFileSync(json, "utf8"));
	const wanted = options.cases.length * options.runs;
	const made = result.cases.reduce(
		(sum, kase) => sum + (kase.arms.with ?? []).length,
		0,
	);
	if (made !== wanted)
		fail(
			`arm ${arm.name} made ${made} of ${wanted} runs: ${`${ran.stdout}${ran.stderr}`.slice(-800)}`,
		);
	const rows: RunRow[] = [];
	for (const kase of result.cases)
		for (const [index, one] of (kase.arms.with ?? []).entries()) {
			rows.push(
				await rowOf(
					kit,
					root,
					kase.name,
					index,
					arm.name,
					options.model,
					plugin,
					one,
				),
			);
		}
	return rows;
}

export function median(values: readonly number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const middle = sorted.length >> 1;
	return sorted.length % 2 === 1
		? (sorted[middle] ?? 0)
		: ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function summary(rows: readonly RunRow[]): string {
	const keys = [...new Set(rows.map((row) => `${row.case} ${row.arm}`))].sort();
	return keys
		.map((key) => {
			const own = rows.filter((row) => `${row.case} ${row.arm}` === key);
			const scores = own.map((row) => row.grade.score);
			return `${key.padEnd(18)} median ${median(scores)} of ${scores.join(", ")}`;
		})
		.join("\n");
}

async function frozen(arm: Arm): Promise<Arm> {
	if (arm.ref === undefined) return arm;
	const commit = await must(
		["git", "rev-parse", "--verify", `${arm.ref}^{commit}`],
		REPO_ROOT,
	);
	return { name: arm.name, ref: commit.trim() };
}

async function main(): Promise<void> {
	const parsed = options(process.argv.slice(2));
	mkdirSync(BASE, { recursive: true });
	const root = mkdtempSync(join(BASE, "k-"));
	const kit = await prepareKit(root);
	const arms = await Promise.all(parsed.arms.map(frozen));
	const rows: RunRow[] = [];
	for (const arm of arms) rows.push(...(await evalArm(root, kit, arm, parsed)));
	const out = resolve(REPO_ROOT, parsed.out);
	mkdirSync(resolve(out, ".."), { recursive: true });
	writeFileSync(
		out,
		`${JSON.stringify({ version: 1, arms: arms.map(({ name, ref }) => ({ name, commit: ref ?? null })), runs: rows }, null, "\t")}\n`,
	);
	process.stdout.write(
		`${summary(rows)}\nwrote: ${relative(REPO_ROOT, out)}\nwork: ${root}\n`,
	);
}

if (import.meta.main) {
	await main();
	process.exit(0);
}
