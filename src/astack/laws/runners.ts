import { posix } from "node:path";

const RUNNERS = ["bun", "vitest", "pytest", "cargo", "go", "swift"] as const;

export type Runner = (typeof RUNNERS)[number];

export type Outcome = "green" | "red" | "empty" | "crash";

export type LawTest = {
	readonly runner: Runner;
	readonly file: string;
	readonly name: string | undefined;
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
): readonly [program: string, args: readonly string[]] {
	const { runner, file, name } = test;
	const filter = name === undefined ? [] : ["-t", literal(name)];
	switch (runner) {
		case "bun":
			return ["bun", ["test", `./${file}`, ...filter]];
		case "vitest":
			return [
				"node_modules/.bin/vitest",
				["run", file, ...filter, "--no-color"],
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
					name === undefined ? file : `${file}::${name}`,
				],
			];
		case "cargo":
			return [
				"cargo",
				["test", ...(name === undefined ? [] : ["--", "--exact", name])],
			];
		case "go":
			return [
				"go",
				[
					"test",
					"-count=1",
					"-v",
					"-run",
					name === undefined ? "." : `^${literal(name)}$`,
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

type Counts = { readonly passed: number; readonly failed: number };

function total(text: string, shape: RegExp): number {
	return [...text.matchAll(shape)].reduce(
		(sum, match) => sum + Number(match[1] ?? 0),
		0,
	);
}

function swiftCounts(text: string): Counts {
	const last = [
		...text.matchAll(/Executed (\d+) tests?, with (\d+) failures?/g),
	].at(-1);
	const testing = /Test run with (\d+) tests?.* (passed|failed) after/.exec(
		text,
	);
	const ran = Number(last?.[1] ?? 0) + Number(testing?.[1] ?? 0);
	const broken = Number(last?.[2] ?? 0) > 0 || testing?.[2] === "failed";
	return { passed: broken ? 0 : ran, failed: broken ? 1 : 0 };
}

const CRASH: Readonly<Record<Runner, RegExp>> = {
	bun: /^\s*[1-9]\d* errors?$/m,
	vitest: /Test Files .*failed[\s\S]*Tests\s+no tests/,
	pytest: /\b[1-9]\d* errors?\b/,
	cargo: /^error(?:\[E\d+\])?: /m,
	go: /\[(?:build|setup) failed\]/,
	swift: /^error: /m,
};

function counts(runner: Runner, text: string): Counts {
	switch (runner) {
		case "bun":
			return {
				passed: total(text, /^\s*(\d+) pass$/gm),
				failed: total(text, /^\s*(\d+) fail$/gm),
			};
		case "vitest": {
			const [line = ""] = /^\s*Tests\s.*$/m.exec(text) ?? [];
			return {
				passed: total(line, /(\d+) passed/g),
				failed: total(line, /(\d+) failed/g),
			};
		}
		case "pytest":
			return {
				passed: total(text, /(\d+) passed/g),
				failed: total(text, /(\d+) failed/g),
			};
		case "cargo":
			return {
				passed: total(text, /^test result: .*?(\d+) passed/gm),
				failed: total(text, /^test result: .*?(\d+) failed/gm),
			};
		case "go":
			return {
				passed: [...text.matchAll(/^--- PASS: /gm)].length,
				failed: [...text.matchAll(/^--- FAIL: /gm)].length,
			};
		case "swift":
			return swiftCounts(text);
		default: {
			const unreachable: never = runner;
			return unreachable;
		}
	}
}

export function runOutcome(runner: Runner, text: string): Outcome {
	const { passed, failed } = counts(runner, text);
	const crashed = CRASH[runner].test(text);
	if (runner === "swift" || runner === "cargo") {
		if (failed > 0) return "red";
		if (passed > 0) return "green";
		return crashed ? "crash" : "empty";
	}
	if (crashed) return "crash";
	if (failed > 0) return "red";
	return passed > 0 ? "green" : "empty";
}
