import { join } from "node:path";
import { parseRegistry } from "../change-proof/registry.ts";
import { REGISTRY_PATH } from "../change-proof/rung.ts";
import { runGit } from "../git.ts";
import { readOptional } from "../paths.ts";
import { err, ok, type Result } from "../result.ts";
import {
	type LawFinding,
	type Obligation,
	obligationsOf,
	registryFindings,
} from "./check.ts";
import { type SourceFile, unregisteredNames } from "./names.ts";
import { LAWS_PATH, type Laws, parseLaws } from "./registry.ts";
import { runLaws } from "./run.ts";
import { runnerFor } from "./runners.ts";

export type LawsReport = {
	readonly instances: number;
	readonly laws: number;
	readonly skipped: readonly string[];
	readonly findings: readonly LawFinding[];
};

const SOURCE = /\.(?:[cm]?[jt]sx?|py|rs|go|swift|kts?|md)$/;
const NO_CLAIM =
	/(?:^|\/)(?:tests?|__tests__|Tests|fixtures|evals|vendor|dist|build|upstream|node_modules)\/|\.(?:test|spec)\.[^/]+$|_test\.go$/;
const NONE: Laws = { instances: [], exempt: [] };

function sources(root: string): Result<readonly SourceFile[], string> {
	const listed = runGit(root, ["ls-files", "-z"]);
	if (!listed.ok) return err("git cannot list the tracked files");
	return ok(
		listed.stdout
			.toString("utf8")
			.split("\0")
			.filter((path) => SOURCE.test(path) && !NO_CLAIM.test(path))
			.flatMap((path) => {
				const text = readOptional(join(root, path));
				return text === undefined ? [] : [{ path, text }];
			}),
	);
}

function nameFindings(
	files: readonly SourceFile[],
	laws: Laws,
): readonly LawFinding[] {
	const known = new Set(
		[...laws.instances, ...laws.exempt].map(({ name }) => name),
	);
	return unregisteredNames(files, known).map(({ path, line, name }) => ({
		path: `${path}:${line}`,
		rule: "name",
		message: `${name} claims a structure, and ${LAWS_PATH} holds no instance of that name; add its laws or use a domain name`,
	}));
}

function modelObligations(root: string): Result<readonly Obligation[], string> {
	const text = readOptional(join(root, REGISTRY_PATH));
	if (text === undefined) return ok([]);
	const registry = parseRegistry(text);
	if (!registry.ok) return registry;
	return ok(
		registry.value.models.flatMap(({ name, conformance }) =>
			conformance === undefined
				? []
				: [
						{
							instance: name,
							law: "conforms",
							lean: undefined,
							test: {
								runner: runnerFor(conformance.test) ?? "bun",
								file: conformance.test,
								name: undefined,
							},
							broken: {
								file: conformance.mutation.file,
								from: conformance.mutation.original,
								to: conformance.mutation.replacement,
							},
						},
					],
		),
	);
}

export type ReportStop = {
	readonly kind: "input" | "run";
	readonly message: string;
};

export function lawsReport(root: string): Result<LawsReport, ReportStop> {
	const text = readOptional(join(root, LAWS_PATH));
	const parsed = text === undefined ? ok(NONE) : parseLaws(text);
	if (!parsed.ok) return err({ kind: "input", message: parsed.error });
	const models = modelObligations(root);
	if (!models.ok) return err({ kind: "input", message: models.error });
	const files = sources(root);
	if (!files.ok) return err({ kind: "run", message: files.error });
	const laws = parsed.value;
	const obligations = [...obligationsOf(laws), ...models.value];
	const run = runLaws(root, obligations);
	if (!run.ok) return err({ kind: "run", message: run.error.message });
	return ok({
		instances:
			laws.instances.length +
			new Set(models.value.map((one) => one.instance)).size,
		laws: obligations.length,
		findings: [
			...nameFindings(files.value, laws),
			...registryFindings(laws, (path) => readOptional(join(root, path))),
			...run.value.findings,
		],
		skipped: run.value.skipped,
	});
}

function counted(count: number, noun: string): string {
	return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function reportLines(
	report: LawsReport,
	label: "advice" | "stop",
): readonly string[] {
	return [
		...report.skipped.map((line) => `skip: ${line}`),
		...report.findings.map(
			({ path, rule, message }) => `${label}: ${path}: ${rule}: ${message}`,
		),
		`laws: ${counted(report.instances, "instance")}, ${counted(report.laws, "law")}, ${counted(report.findings.length, "finding")}`,
	];
}
