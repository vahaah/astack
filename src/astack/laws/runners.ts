import { posix } from "node:path";

const RUNNERS = ["bun", "vitest", "pytest", "cargo", "go", "swift"] as const;

export type Runner = (typeof RUNNERS)[number];

export type Outcome = "green" | "red" | "empty" | "many" | "crash";

export type LawTest = {
	readonly runner: Runner;
	readonly file: string;
	readonly name: string | undefined;
};

export type RunResult = {
	readonly status: number | null;
	readonly text: string;
	readonly report: string | undefined;
};

const BY_EXTENSION: readonly (readonly [RegExp, Runner])[] = [
	[/\.[cm]?[jt]sx?$/, "bun"],
	[/\.py$/, "pytest"],
	[/\.rs$/, "cargo"],
	[/_test\.go$/, "go"],
	[/\.swift$/, "swift"],
];

export function isRunner(value: unknown): value is Runner {
	return RUNNERS.some((runner) => runner === value);
}

export function runnerFor(file: string): Runner | undefined {
	return BY_EXTENSION.find(([shape]) => shape.test(file))?.[1];
}

function literal(name: string): string {
	return name.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

export function commandFor(
	test: LawTest,
	report: string,
): readonly [program: string, args: readonly string[]] {
	const { runner, file, name } = test;
	const filter = name === undefined ? [] : ["-t", literal(name)];
	switch (runner) {
		case "bun":
			return [
				"bun",
				[
					"test",
					`./${file}`,
					...filter,
					"--reporter=junit",
					`--reporter-outfile=${report}`,
				],
			];
		case "vitest":
			return [
				"node_modules/.bin/vitest",
				["run", file, ...filter, "--reporter=json", `--outputFile=${report}`],
			];
		case "pytest":
			return [
				"python3",
				[
					"-m",
					"pytest",
					"-q",
					"-p",
					"no:cacheprovider",
					`--junitxml=${report}`,
					name === undefined ? file : `${file}::${name}`,
				],
			];
		case "cargo":
			return [
				"cargo",
				[
					"test",
					...cargoTarget(file),
					...(name === undefined ? [] : ["--", "--exact", name]),
				],
			];
		case "go":
			return [
				"go",
				[
					"test",
					"-count=1",
					"-json",
					"-run",
					name === undefined
						? "."
						: name
								.split("/")
								.map((part) => `^${literal(part)}$`)
								.join("/"),
					`./${posix.dirname(file)}`,
				],
			];
		case "swift":
			return [
				"swift",
				["test", ...(name === undefined ? [] : ["--filter", literal(name)])],
			];
		default: {
			const unreachable: never = runner;
			return unreachable;
		}
	}
}

const MANIFESTS: Readonly<Partial<Record<Runner, string>>> = {
	cargo: "Cargo.toml",
	go: "go.mod",
	swift: "Package.swift",
	vitest: "node_modules/.bin/vitest",
};

export function packageOf(
	test: LawTest,
	exists: (path: string) => boolean,
): { readonly folder: string; readonly test: LawTest } {
	const manifest = MANIFESTS[test.runner];
	if (manifest === undefined) return { folder: ".", test };
	let folder = posix.dirname(test.file);
	while (folder !== "." && !exists(posix.join(folder, manifest)))
		folder = posix.dirname(folder);
	return {
		folder,
		test: { ...test, file: posix.relative(folder, test.file) },
	};
}

function cargoTarget(file: string): readonly string[] {
	const [, kind, name = ""] =
		/^(tests|src\/bin)\/([^/]+?)(?:\.rs|\/.*)$/.exec(file) ?? [];
	switch (kind) {
		case "tests":
			return ["--test", name];
		case "src/bin":
			return ["--bin", name];
		default:
			return [];
	}
}

type Case = {
	readonly name: string;
	readonly place?: string;
	readonly failed: boolean;
	readonly broken?: boolean;
};

function attribute(text: string, key: string): string {
	return new RegExp(`(?<![\\w-])${key}="([^"]*)"`).exec(text)?.[1] ?? "";
}

function junitCases(xml: string): readonly Case[] {
	return [
		...xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g),
	].flatMap(([, attributes = "", body = ""]) =>
		/<skipped\b/.test(body)
			? []
			: [
					{
						name: attribute(attributes, "name"),
						place: `${attribute(attributes, "classname")}:${attribute(attributes, "line")}`,
						failed: /<(?:failure|error)\b/.test(body),
						broken: /<error\b/.test(body),
					},
				],
	);
}

function field(value: unknown, key: string): unknown {
	return typeof value === "object" && value !== null
		? Reflect.get(value, key)
		: undefined;
}

function list(value: unknown): readonly unknown[] {
	return Array.isArray(value) ? value : [];
}

function parsed(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

function vitestCases(json: string): readonly Case[] {
	return list(field(parsed(json), "testResults"))
		.flatMap((file) => list(field(file, "assertionResults")))
		.flatMap((one) => {
			const status = field(one, "status");
			return status === "passed" || status === "failed"
				? [
						{
							name: String(field(one, "fullName")),
							failed: status === "failed",
						},
					]
				: [];
		});
}

function goCases(text: string, name: string | undefined): readonly Case[] {
	return text.split("\n").flatMap((line) => {
		const event = parsed(line);
		const action = field(event, "Action");
		const test = field(event, "Test");
		return typeof test === "string" &&
			(action === "pass" || action === "fail") &&
			(name === undefined ? !test.includes("/") : test === name)
			? [{ name: test, failed: action === "fail" }]
			: [];
	});
}

function countedCases(text: string, shape: RegExp): readonly Case[] {
	return [...text.matchAll(shape)].flatMap((match) =>
		Array.from({ length: Number(match[1] ?? 0) }, (_, at) => ({
			name: `${match.index}.${at}`,
			failed: false,
		})),
	);
}

function casesOf(test: LawTest, run: RunResult): readonly Case[] {
	const { text, report = "", status } = run;
	switch (test.runner) {
		case "bun":
			return junitCases(report);
		case "pytest":
			return junitCases(report).map((one) => ({
				...one,
				name: one.name.replace(/\[.*\]$/, ""),
			}));
		case "vitest":
			return vitestCases(report);
		case "go":
			return goCases(text, test.name);
		case "cargo": {
			const shape =
				/^test result: (?:ok|FAILED)\. (\d+) passed; (\d+) failed;/gm;
			return [...text.matchAll(shape)].flatMap(([, passed, failed], target) =>
				[Number(passed), Number(failed)].flatMap((count, kind) =>
					Array.from({ length: count }, (_, at) => ({
						name: `${target}.${kind}.${at}`,
						failed: kind === 1,
					})),
				),
			);
		}
		case "swift": {
			const last = [...text.matchAll(/^\s*Executed (\d+) tests?, with/gm)]
				.slice(-1)
				.map(([line]) => line)
				.join("\n");
			const testing = countedCases(
				text,
				/^.{0,4}Test run with (\d+) tests?.* (?:passed|failed) after/gm,
			);
			return [...countedCases(last, /Executed (\d+) tests?/g), ...testing].map(
				(one) => ({ ...one, failed: status !== 0 }),
			);
		}
		default: {
			const unreachable: never = test.runner;
			return unreachable;
		}
	}
}

export function selectedTest(
	test: LawTest,
	run: RunResult,
): string | undefined {
	switch (test.runner) {
		case "bun":
		case "vitest": {
			const [first] = casesOf(test, run);
			return first === undefined
				? undefined
				: JSON.stringify([first.place, first.name]);
		}
		case "swift":
			return /^.{0,4}Test (?:Case )?(.+?) started/m.exec(run.text)?.[1];
		case "pytest":
		case "cargo":
		case "go":
			return test.name;
		default: {
			const unreachable: never = test.runner;
			return unreachable;
		}
	}
}

export function runOutcome(test: LawTest, run: RunResult): Outcome {
	const cases = casesOf(test, run);
	const names = new Set(
		cases.map(({ name, place = "" }) => JSON.stringify([place, name])),
	);
	const failed = cases.some((one) => one.failed);
	if (cases.length === 0) {
		const built =
			run.status === 0 ||
			(test.runner === "bun" && /regex .* matched 0 tests/.test(run.text)) ||
			(test.runner === "pytest" && (run.status === 4 || run.status === 5));
		return built ? "empty" : "crash";
	}
	if (cases.some((one) => one.broken)) return "crash";
	if (test.name !== undefined && names.size > 1) return "many";
	if (failed !== (run.status !== 0)) return "crash";
	return failed ? "red" : "green";
}
