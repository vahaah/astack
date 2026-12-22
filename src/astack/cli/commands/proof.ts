import { mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	changedPaths,
	lstatOrUndefined,
	mergeBase,
	readCommittedFile,
	readRepoFile,
} from "../../change-proof/candidate.ts";
import {
	EFFECTS,
	groupedMessages,
	isFolderManifest,
	isManifestPath,
	isRepoPath,
	LEGACY_PROOF_MANIFEST,
	PROOF_MANIFEST_FOLDER,
	readChangeProof,
} from "../../change-proof/contract.ts";
import { manifestsAt, manifestsHeldAt } from "../../change-proof/manifest.ts";
import { parseRegistry } from "../../change-proof/registry.ts";
import { type ModelRegistry, REGISTRY_PATH } from "../../change-proof/rung.ts";
import {
	candidateCriteria,
	proofSkeleton,
	type SkeletonModel,
	selectedModels,
} from "../../change-proof/skeleton.ts";
import { repoRoot } from "../../git.ts";
import { kindOf, readFacts } from "../../repo-facts.ts";
import { err, ok, type Result } from "../../result.ts";
import { parseMatrix } from "../../spec-drift.ts";
import type { Command } from "../command.ts";
import { type Io, usageError } from "../io.ts";

const NAME = "astack proof";
const USAGE =
	"proof init <change> [--base <ref>] [--model <name>] [--plan <file>]";

type Options = {
	readonly change: string;
	readonly manifest: string;
	readonly base: string;
	readonly model: string | undefined;
	readonly plan: string | undefined;
};

const FLAGS = ["--base", "--model", "--plan"] as const;
type Flag = (typeof FLAGS)[number];

function options(args: readonly string[]): Result<Options, string> {
	const [action, ...rest] = args;
	if (action !== "init") return err(`usage: astack ${USAGE}`);
	const values = new Map<Flag, string>();
	const names: string[] = [];
	for (let at = 0; at < rest.length; at++) {
		const arg = rest[at] ?? "";
		const flag = FLAGS.find((name) => name === arg);
		if (flag !== undefined) {
			const value = rest[at + 1];
			if (value === undefined || value === "" || value.startsWith("-"))
				return err(`${flag} needs a value`);
			if (values.has(flag)) return err(`give ${flag} once`);
			values.set(flag, value);
			at++;
		} else if (arg.startsWith("-")) return err(`unknown argument ${arg}`);
		else names.push(arg);
	}
	const [change, ...others] = names;
	if (change === undefined || others.length > 0)
		return err("give one change name");
	const manifest = `${PROOF_MANIFEST_FOLDER}${change}.json`;
	if (
		change.trim() === "" ||
		!isRepoPath(manifest) ||
		!isFolderManifest(manifest)
	)
		return err(
			`${change} is no name of a manifest under ${PROOF_MANIFEST_FOLDER}`,
		);
	return ok({
		change,
		manifest,
		base: values.get("--base") ?? "origin/HEAD",
		model: values.get("--model"),
		plan: values.get("--plan"),
	});
}

function messageOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function folderProblem(root: string): string | undefined {
	return [".astack", ".astack/proof"]
		.filter(
			(folder) =>
				!["missing", "directory"].includes(kindOf(join(root, folder))),
		)
		.map((folder) => `${folder} is not a folder of the repo`)[0];
}

function manifestProblem(
	root: string,
	commit: string,
	manifest: string,
	changed: readonly string[],
	held: readonly string[],
): string | undefined {
	const exists = (path: string) =>
		lstatOrUndefined(join(root, path)) !== undefined;
	if (exists(manifest)) return `${manifest} exists`;
	const own = [...new Set([LEGACY_PROOF_MANIFEST, ...changed])].find(
		(path) => isManifestPath(path) && exists(path) && !held.includes(path),
	);
	if (own !== undefined)
		return `the base does not hold ${own}. Delete it, or finish it`;
	const edited = held.find((path) => {
		const tree = readRepoFile(root, path);
		const base = readCommittedFile(root, commit, path);
		return (
			changed.includes(path) ||
			tree.kind !== "text" ||
			base.kind !== "text" ||
			tree.text !== base.text
		);
	});
	return edited === undefined
		? undefined
		: `${edited} differs from the base. Restore it, or delete it`;
}

function registryOf(root: string): Result<ModelRegistry | undefined, string> {
	const read = readRepoFile(root, REGISTRY_PATH);
	if (read.kind === "problem")
		return read.problem === "missing"
			? ok(undefined)
			: err(`${REGISTRY_PATH} cannot be read`);
	const parsed = parseRegistry(read.text);
	return parsed.ok ? parsed : err(`${REGISTRY_PATH}: ${parsed.error}`);
}

type EarlierNames = { readonly glossary: string; readonly matrix: string };

function earlierNames(
	root: string,
	commit: string,
	manifests: readonly string[],
): EarlierNames {
	const domains = manifests.flatMap((path) => {
		const read = readCommittedFile(root, commit, path);
		return read.kind === "text"
			? [readChangeProof(read.text).proof.domain]
			: [];
	});
	const present = (paths: readonly string[]): string =>
		paths.find(
			(path) => isRepoPath(path) && readRepoFile(root, path).kind === "text",
		) ?? "";
	return {
		glossary: present(domains.map((domain) => domain.glossary)),
		matrix: present(domains.map((domain) => domain.controls.matrix)),
	};
}

type ModelChoice = {
	readonly model: SkeletonModel | undefined;
	readonly line: string;
};

function chooseModel(
	registry: ModelRegistry | undefined,
	paths: readonly string[],
	asked: string | undefined,
): Result<ModelChoice, string> {
	if (asked !== undefined) {
		const model = registry?.models.find((entry) => entry.name === asked);
		return model === undefined
			? err(`${REGISTRY_PATH} has no model ${asked}`)
			: ok({ model, line: asked });
	}
	if (registry === undefined)
		return ok({
			model: undefined,
			line: `none. The repo has no ${REGISTRY_PATH}`,
		});
	const names = selectedModels(registry, paths);
	const [name, ...others] = names;
	if (name !== undefined && others.length === 0)
		return ok({
			model: registry.models.find((entry) => entry.name === name),
			line: name,
		});
	const offered =
		names.length > 0 ? names : registry.models.map((entry) => entry.name);
	return ok({
		model: undefined,
		line: `none. Pass --model with one of ${offered.join(", ")}`,
	});
}

function criteriaLines(
	root: string,
	matrixPath: string,
	paths: readonly string[],
): readonly string[] {
	const read = readRepoFile(root, matrixPath);
	const matrix = read.kind === "text" ? parseMatrix(read.text) : undefined;
	if (!matrix?.ok) return [];
	return paths.flatMap((path) => {
		const file = readRepoFile(root, path);
		const criteria =
			file.kind === "text"
				? candidateCriteria(matrix.value, path, file.text)
				: [];
		return criteria.length === 0
			? []
			: [`criteria: ${path}: ${criteria.join(", ")}`];
	});
}

function run(args: readonly string[], io: Io): number {
	const parsed = options(args);
	if (!parsed.ok) return usageError(io, `${NAME}: ${parsed.error}`);
	const { change, manifest, plan } = parsed.value;
	const refuse = (message: string): number => {
		io.err(`${NAME}: ${message}\n`);
		return 1;
	};
	const top = repoRoot(io.cwd);
	if (top === undefined)
		return usageError(io, `${NAME}: not inside a git repository`);
	const root = realpathSync(top);
	if (
		plan !== undefined &&
		(!isRepoPath(plan) ||
			!plan.endsWith(".md") ||
			readRepoFile(root, plan).kind !== "text")
	)
		return usageError(
			io,
			`${NAME}: --plan needs a Markdown file of the repo, not ${plan}`,
		);
	const base = mergeBase(root, parsed.value.base);
	if (!base.ok) return refuse(base.error);
	const { commit } = base.value;
	const changed = changedPaths(root, commit);
	if (!changed.ok) return refuse(changed.error);
	const atBase = manifestsAt(root, commit);
	if (!atBase.ok) return refuse(atBase.error);
	const held = manifestsHeldAt(root, { manifest: commit, diff: commit });
	if (!held.ok) return refuse(held.error);
	const changedNames = changed.value.map((entry) => entry.path);
	const problem =
		folderProblem(root) ??
		manifestProblem(root, commit, manifest, changedNames, held.value.paths);
	if (problem !== undefined) return refuse(problem);
	const registry = registryOf(root);
	if (!registry.ok) return refuse(registry.error);
	const choice = chooseModel(registry.value, changedNames, parsed.value.model);
	if (!choice.ok) return usageError(io, `${NAME}: ${choice.error}`);

	const names = earlierNames(root, commit, atBase.value);
	const skeleton = proofSkeleton({
		change,
		base: commit,
		paths: [
			...new Set([...changedNames, ...held.value.paths, manifest]),
		].sort(),
		groups: registry.value?.contractOnly ?? [],
		...names,
		plan,
		model: choice.value.model,
		indent: readFacts(root).indent,
	});
	const criteria = criteriaLines(root, names.matrix, changedNames);

	try {
		mkdirSync(join(root, PROOF_MANIFEST_FOLDER), { recursive: true });
		writeFileSync(join(root, manifest), skeleton.text, { flag: "wx" });
	} catch (error) {
		return refuse(`could not write ${manifest}: ${messageOf(error)}`);
	}
	try {
		for (const path of held.value.paths)
			rmSync(join(root, path), { force: true });
	} catch (error) {
		return refuse(
			`wrote ${manifest}, but could not delete each manifest of the base: ${messageOf(error)}`,
		);
	}
	io.out(
		[
			`wrote: ${manifest}`,
			...held.value.paths.map((path) => `deleted: ${path}`),
			`model: ${choice.value.line}`,
			`effects: ${EFFECTS.join(", ")}`,
			...criteria,
			...groupedMessages(skeleton.empty).map((message) => `fill: ${message}`),
			"",
		].join("\n"),
	);
	return 0;
}

export const command: Command = {
	name: "proof",
	summary: `Writes the manifest skeleton ${PROOF_MANIFEST_FOLDER}<change>.json of one change, and deletes each unedited manifest that its base holds. The base is the merge base of --base, else of origin/HEAD, and HEAD. The skeleton holds the base, one scope row for each changed path, and the glossary and matrix paths of the earlier manifest. It also holds the registry model that the changed paths select, or the one that --model names. --plan cites the domain block of a plan in place of the category record. Each field that needs judgment stays empty and prints as a fill line, so astack check proof still stops. It also prints the allowed effect names and the candidate criteria of each changed spec or test. It writes nothing when the manifest exists, when the change holds another manifest, or when a manifest of the base has an edit. Exits 0 when written, 1 for a refusal or a failed write, and 2 for wrong arguments.`,
	usage: USAGE,
	run,
};
