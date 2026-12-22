import { realpathSync } from "node:fs";
import { relative, resolve } from "node:path";
import {
	type AdmissionFacts,
	admitChangeProof,
	type ChangedPath,
	checkReferences,
	type FileRead,
	type IntegrationHistory,
	type ModelEvidence,
	matrixSourcePaths,
	modelPaths,
	modelRuns,
	type PlanEvidence,
	type PlanRecord,
	type ProofBase,
	type ProofInput,
	planModelFiles,
	type RepoView,
	referencedPaths,
	referenceStops,
	type Snapshot,
} from "../../../change-proof/admission.ts";
import {
	changedPaths,
	type DiffTarget,
	historyGit,
	mergeBase,
	proofBase,
	readCommittedFile,
	readIntegrationHistory,
	readRepoFile,
	resolveCommit,
	snapshot,
} from "../../../change-proof/candidate.ts";
import {
	type ChangeProof,
	type Composition,
	groupedMessages,
	inReportOrder,
	isRepoPath,
	LEGACY_PROOF_MANIFEST,
	PROOF_MANIFEST_FOLDER,
	type ProofReading,
	type Rejection,
	readChangeProof,
	rejection,
	STAGE_SECTIONS,
	type Stage,
} from "../../../change-proof/contract.ts";
import {
	chooseManifest,
	type ManifestChoice,
	manifestCandidates,
	manifestsHeldAt,
	staleManifests,
} from "../../../change-proof/manifest.ts";
import { parseRegistry } from "../../../change-proof/registry.ts";
import {
	deriveLadder,
	type Ladder,
	type LadderRun,
	type LawClaim,
	type ModelRegistry,
	modelFiles,
	REGISTRY_PATH,
	type Rung,
	type RungCause,
} from "../../../change-proof/rung.ts";
import {
	type Checker,
	DEADLINE_CAP_MS,
	deadlineMs,
	javaRuntime,
	type ModelRun,
	pinnedJar,
	runModel,
	TLC_PIN,
} from "../../../change-proof/runner.ts";
import type { ModelFile, ModelPlan } from "../../../change-proof/tla.ts";
import {
	type Counts,
	judgeNegative,
	judgePositive,
	type RunEnd,
	type RunLabel,
	type Violation,
} from "../../../change-proof/tlc.ts";
import {
	type CardFile,
	capRefText,
	parseCard,
} from "../../../domain/notation.ts";
import { effectReport, findingLine } from "../../../domain/report.ts";
import { allCaps, lawClaims } from "../../../domain/rules.ts";
import {
	type Reading,
	type StepLinks,
	witnessSource,
} from "../../../domain/witness.ts";
import { stepLinks, typeCheck } from "../../../domain/witness-run.ts";
import { repoRoot } from "../../../git.ts";
import { readPlanBlock } from "../../../plan/domain.ts";
import { GLOSSARY_MAPS } from "../../../plan/files.ts";
import { loadProfile, PROFILE_PATH, proofFloor } from "../../../profile.ts";
import { err, ok, type Result } from "../../../result.ts";
import type { Command } from "../../command.ts";
import { type Io, usageError } from "../../io.ts";

const NAME = "astack check proof";

type ManifestInput = { readonly path: string; readonly text: string };

type Options = {
	readonly manifest: string | undefined;
	readonly base: string | undefined;
	readonly summary: boolean;
};

function options(args: readonly string[]): Result<Options, string> {
	let manifest: string | undefined;
	let base: string | undefined;
	let summary = false;
	for (let at = 0; at < args.length; at++) {
		const arg = args[at] ?? "";
		if (arg === "--summary") summary = true;
		else if (arg === "--base") {
			const value = args[at + 1];
			if (value === undefined || value.startsWith("-") || value === "")
				return err("--base needs a ref");
			if (base !== undefined) return err("give --base once");
			base = value;
			at++;
		} else if (arg.startsWith("-")) return err(`unknown argument ${arg}`);
		else if (manifest !== undefined)
			return err("give at most one manifest path");
		else manifest = arg;
	}
	return ok({ manifest, base, summary });
}

const LINE_BREAKING = /[\p{Cc}\u2028\u2029]/gu;

function oneLine(text: string): string {
	return text.replace(
		LINE_BREAKING,
		(char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
	);
}

function stopAll(io: Io, stops: readonly Rejection[]): number {
	for (const stage of new Set(stops.map((entry) => entry.stage)))
		for (const message of groupedMessages(
			stops
				.filter((entry) => entry.stage === stage)
				.map((entry) => entry.message),
		))
			io.out(`stop: proof ${stage}: ${oneLine(message)}\n`);
	const sections = new Set(stops.map(({ stage }) => STAGE_SECTIONS[stage]));
	for (const section of sections)
		io.err(
			`rule: read the section "${section}" of the file that "astack skill-path astack:pr-review-hardening references/proof-contract.md" prints\n`,
		);
	return stops[0]?.stage === "schema" ? 2 : 1;
}

function stop(io: Io, rejection: Rejection): number {
	return stopAll(io, [rejection]);
}

function stopAt(io: Io, stage: Stage, message: string): number {
	return stop(io, { stage, message });
}

function categoryLine(composition: Composition): string {
	if (composition.kind === "plan")
		return `Category: the domain block of ${composition.plan}`;
	const { category } = composition;
	const laws = (status: "witnessed" | "not_applicable"): string =>
		category.laws
			.flatMap((law) => {
				if (law.status !== status) return [];
				if (law.status === "not_applicable")
					return [`${law.law} (${law.reason})`];
				return [
					`${law.law} by ${law.witness.kind}:${law.witness.kind === "model" ? law.witness.name : law.witness.id}`,
				];
			})
			.join(", ") || "none";
	const steps = new Map(
		category.arrows.map((arrow) => [
			arrow.name,
			arrow.effects.length
				? `${arrow.name} [${arrow.effects.join(", ")}]`
				: arrow.name,
		]),
	);
	return `Category: carrier ${category.carrier.kind}; arrows ${category.arrows.map((arrow) => `${arrow.name}: ${arrow.from} -> ${arrow.to} [${arrow.effects.join(", ") || "pure"}]`).join(", ")}; composites ${category.composites.map((composite) => composite.arrows.map((name) => steps.get(name)).join(` ${composite.op} `)).join(", ") || "none"}; equality ${category.equality}; witnessed ${laws("witnessed")}; not applicable ${laws("not_applicable")}`;
}

function planInTree(root: string, path: string): FileRead | undefined {
	const file = isRepoPath(path) ? readRepoFile(root, path) : undefined;
	return file?.kind === "text" ? file : undefined;
}

function planSource(root: string, proof: ChangeProof, path: string): FileRead {
	return planInTree(root, path) ?? readCommittedFile(root, proof.base, path);
}

function flowLines(root: string, proof: ChangeProof): readonly string[] {
	const { composition } = proof;
	if (composition.kind !== "plan") return [];
	const file = planSource(root, proof, composition.plan);
	if (file.kind !== "text") return ["Flows: plan unavailable"];
	const parsed = readPlanBlock(composition.plan, file.text);
	if (!parsed.ok) return [`Flows: ${oneLine(parsed.error)}`];
	const { steps, flows } = parsed.value.block;
	const stepLines = new Map(
		steps.map(({ name, output }) => [
			name,
			`${name} [${output.kind === "pure" ? "pure" : output.row.map(capRefText).join(", ") || "no capabilities"}]`,
		]),
	);
	return [
		...flows.map(
			(flow) =>
				`Flow ${flow.name}: ${flow.steps.map((name) => stepLines.get(name)).join(" >=> ")}; errors ${flow.errs.join(", ") || "none"}`,
		),
		...steps
			.filter((step) => !flows.some((flow) => flow.steps.includes(step.name)))
			.map(
				(step) =>
					`Step: ${stepLines.get(step.name)}; errors ${step.output.kind === "eff" ? step.output.errs.join(", ") || "none" : "none"}`,
			),
	];
}

function summaryLines(root: string, proof: ChangeProof): readonly string[] {
	const { domain, abstraction, model, negative } = proof;
	return [
		`Change: ${proof.change} from base ${proof.base}`,
		`Domain: ${domain.context}; aggregate ${domain.aggregate.symbol} in ${domain.aggregate.path}; terms ${domain.terms.join(", ")}; invariants ${domain.invariants.map((row) => `${row.name} -> ${row.modelRef}`).join(", ")}`,
		categoryLine(proof.composition),
		...flowLines(root, proof),
		`Abstraction: hides ${abstraction.hides}; callers know ${abstraction.callersKnow.join(", ")}; deletion test ${abstraction.deletionTest}`,
		`ADR: ${domain.adrs.map((adr) => `${adr.file} ${adr.decision}`).join(", ")}`,
		`Formal: ${model.module} with ${model.config}; invariants ${model.invariants.join(", ")}; properties ${model.properties.join(", ") || "none"}; ${[negative, ...proof.additionalNegatives].map((control) => `negative ${control.action} expects ${control.expect.kind} ${control.expect.name}: ${control.defect}`).join("; ")}`,
		`Limits: ${proof.limits.join(", ")}`,
		"status: UNVERIFIED. This summary ran no check and no model, so it is not a proof.",
	];
}

type PlanRead = {
	readonly read: Result<PlanRecord, Rejection>;
	readonly inputs: readonly string[];
	readonly links: StepLinks | undefined;
	readonly reading: Reading;
};

function planRecord(root: string, proof: ChangeProof): PlanRead | undefined {
	const { composition } = proof;
	if (composition.kind !== "plan") return undefined;
	const { paths: cardPaths, files } = cardFiles(root, proof);
	const reading = loadProfile(root).domain.carrier;
	const text = planSource(root, proof, composition.plan);
	const inputs = [composition.plan, ...cardPaths];
	const none = (read: Result<PlanRecord, Rejection>): PlanRead => ({
		read,
		inputs,
		links: undefined,
		reading,
	});
	if (text.kind !== "text")
		return none(
			rejection(
				"category",
				`the plan record ${composition.plan} is missing at HEAD and at the manifest base ${proof.base}`,
			),
		);
	const card = parseCard(files);
	if (!card.ok)
		return none(
			rejection(
				"domain",
				card.error.map((problem) => problem.message).join("; "),
			),
		);
	if (card.value.kind === "none")
		return none(
			rejection(
				"domain",
				`a plan record needs a contexts card, the domain fence under ## Contexts of ${cardPaths.join(", ")}`,
			),
		);
	const block = readPlanBlock(composition.plan, text.text);
	if (!block.ok) return none(rejection("category", block.error));
	const ports = new Map(
		allCaps(block.value.block, card.value).map((cap) => [cap.name, cap.port]),
	);
	const links = stepLinks(
		root,
		block.value.block,
		block.value.cells.map((cell) => cell.cell),
		ports,
	);
	if (!links.ok) return none(rejection("category", links.error));
	return {
		read: ok({ ...block.value, card: card.value }),
		inputs: [
			...inputs,
			...[...links.value.steps.values()].map((link) => link.module),
			...block.value.block.aggs.map((agg) => agg.module),
			...(reading === "effect" ? [...ports.values()] : []),
		],
		links: links.value,
		reading,
	};
}

function cardFiles(
	root: string,
	proof: ChangeProof,
): { readonly paths: readonly string[]; readonly files: CardFile[] } {
	const paths = [...new Set([...GLOSSARY_MAPS, proof.domain.glossary])];
	return {
		paths,
		files: paths.flatMap((path) => {
			const read = readRepoFile(root, path);
			return read.kind === "text" ? [{ path, text: read.text }] : [];
		}),
	};
}

function effectLines(
	root: string,
	proof: ChangeProof,
	record: PlanRead | undefined,
	diffBase: string,
): readonly string[] {
	const card = parseCard(cardFiles(root, proof).files);
	if (!card.ok || card.value.kind === "none") return [];
	const { composition } = proof;
	const plan =
		record?.read.ok && composition.kind === "plan"
			? { ...record.read.value, path: composition.plan }
			: undefined;
	const report = effectReport({
		root,
		codeRoots: loadProfile(root).domain.codeRoots,
		card: card.value,
		plan,
		base: plan === undefined ? undefined : diffBase,
		totality: false,
	});
	return report.ok
		? report.value.findings.map(findingLine)
		: [
				`advice: effects: astack check effects cannot read the modules: ${report.error.message}`,
			];
}

async function planEvidence(
	record: PlanRead,
	registry: Result<ModelRegistry | undefined, string>,
): Promise<PlanEvidence> {
	const { read, links } = record;
	const tree = registry.ok ? registry.value : undefined;
	if (!read.ok || links === undefined)
		return { record: read, registry: tree, witness: undefined };
	const witness = await typeCheck(
		witnessSource(read.value.block, links, record.reading),
	);
	return { record: read, registry: tree, witness };
}

function readManifest(
	root: string,
	path: string,
): Result<ManifestInput, Rejection> {
	const shown = path || root;
	const read = readRepoFile(root, path);
	if (read.kind === "text") return ok({ path, text: read.text });
	return err({
		stage: read.problem === "missing" ? "schema" : "domain",
		message:
			read.problem === "missing"
				? `${shown} is missing`
				: `${shown} cannot be read inside the repository`,
	});
}

function repoView(
	root: string,
	proof: ChangeProof,
	base: ProofBase,
	changed: RepoView["changed"],
	ratifications: ReadonlyMap<string, Result<IntegrationHistory, string>>,
): RepoView {
	const files = new Map<string, FileRead>();
	for (const path of referencedPaths(proof))
		files.set(path, readRepoFile(root, path));
	const matrix = files.get(proof.domain.controls.matrix);
	if (matrix?.kind === "text")
		for (const path of matrixSourcePaths(matrix.text))
			files.set(path, readRepoFile(root, path));
	const modelFiles = new Map(
		modelPaths(proof).map((path) => [path, readRepoFile(root, path)]),
	);
	return { base, files, modelFiles, changed, ratifications };
}

function ratificationHistories(
	root: string,
	proof: ChangeProof,
	base: ProofBase,
): ReadonlyMap<string, Result<IntegrationHistory, string>> {
	const histories = new Map<string, Result<IntegrationHistory, string>>();
	for (const adr of proof.domain.adrs) {
		const ratification = adr.ratification;
		if (ratification === undefined || histories.has(ratification.integratedAt))
			continue;
		const paths = [
			...new Set(
				proof.domain.adrs.flatMap((reference) =>
					reference.ratification?.integratedAt === ratification.integratedAt
						? [reference.file, reference.ratification.process.file]
						: [],
				),
			),
		].sort();
		histories.set(
			ratification.integratedAt,
			readIntegrationHistory(root, base, ratification.integratedAt, paths),
		);
	}
	return histories;
}

function historyState(
	histories: ReadonlyMap<string, Result<IntegrationHistory, string>>,
): string {
	if (histories.size === 0) return "";
	return JSON.stringify(
		[...histories].map(([commit, read]) => [
			commit,
			read.ok
				? {
						base: read.value.base,
						mergeBase: read.value.mergeBase,
						integratedAt: read.value.integratedAt,
						files: [...read.value.files],
						baseFiles: [...read.value.baseFiles],
						mergeBaseFiles: [...read.value.mergeBaseFiles],
					}
				: { error: read.error },
		]),
	);
}

function countsLine(label: RunLabel, counts: Counts): string {
	return `${label}: ${counts.distinct} distinct states, ${counts.generated} generated, ${counts.queued} left on queue\n`;
}

type StartedRun = {
	readonly label: RunLabel;
	readonly run: Promise<ModelRun>;
};

function leftRoot(label: RunLabel, run: ModelRun): string | undefined {
	return run.cleanup.ok
		? undefined
		: `the ${label} run left its temp root: ${run.cleanup.error}`;
}

async function ended(started: StartedRun): Promise<Result<RunEnd, string>> {
	const run = await started.run;
	const leak = leftRoot(started.label, run);
	return leak === undefined ? ok(run.end) : err(leak);
}

async function stopRuns(
	io: Io,
	cancel: AbortController,
	runs: readonly StartedRun[],
	stage: Stage,
	message: string,
): Promise<number> {
	cancel.abort();
	const leaks = await Promise.all(
		runs.map(async (started) => leftRoot(started.label, await started.run)),
	);
	const lines = new Set([
		message,
		...leaks.filter((leak) => leak !== undefined),
	]);
	return stopAt(io, stage, [...lines].join("; "));
}

function registryAt(
	read: FileRead,
	where: string,
): Result<ModelRegistry | undefined, string> {
	if (read.kind === "problem")
		return read.problem === "missing"
			? ok(undefined)
			: err(`${REGISTRY_PATH} ${where} cannot be read`);
	const parsed = parseRegistry(read.text);
	return parsed.ok ? parsed : err(`${REGISTRY_PATH} ${where}: ${parsed.error}`);
}

function floorAt(read: FileRead, where: string): Result<Rung, string> {
	if (read.kind === "problem")
		return read.problem === "missing"
			? ok("R0")
			: err(`${PROFILE_PATH} ${where} cannot be read`);
	let parsed: unknown;
	try {
		parsed = JSON.parse(read.text);
	} catch {
		return err(`${PROFILE_PATH} ${where} is not valid JSON`);
	}
	const floor = proofFloor(parsed);
	return floor.ok ? floor : err(`${PROFILE_PATH} ${where}: ${floor.error}`);
}

const AT_BASE = "at the diff base";
const IN_TREE = "in the tree";

const LADDER_FILES = [REGISTRY_PATH, PROFILE_PATH] as const;
type LadderReads = Readonly<Record<(typeof LADDER_FILES)[number], FileRead>>;

function ladderReads(root: string): LadderReads {
	return {
		[REGISTRY_PATH]: readRepoFile(root, REGISTRY_PATH),
		[PROFILE_PATH]: readRepoFile(root, PROFILE_PATH),
	};
}

function sameRead(read: FileRead, again: FileRead): boolean {
	if (read.kind === "text")
		return again.kind === "text" && read.text === again.text;
	return again.kind === "problem" && read.problem === again.problem;
}

function readLadder(
	root: string,
	diffBase: string,
	changed: readonly ChangedPath[],
	proof: ChangeProof,
	reads: LadderReads,
	laws: readonly LawClaim[],
): Result<Ladder, string> {
	const tree = registryAt(reads[REGISTRY_PATH], IN_TREE);
	if (!tree.ok) return tree;
	const base = registryAt(
		readCommittedFile(root, diffBase, REGISTRY_PATH),
		AT_BASE,
	);
	if (!base.ok) return base;
	if (tree.value === undefined && base.value === undefined)
		return ok({ kind: "legacy" });
	const baseFloor = floorAt(
		readCommittedFile(root, diffBase, PROFILE_PATH),
		AT_BASE,
	);
	if (!baseFloor.ok) return baseFloor;
	const treeFloor = floorAt(reads[PROFILE_PATH], IN_TREE);
	if (!treeFloor.ok) return treeFloor;
	return deriveLadder({
		changed,
		registry: { base: base.value, tree: tree.value },
		floor: { base: baseFloor.value, tree: treeFloor.value },
		manifest: proof,
		laws,
		inTree: (path) => readRepoFile(root, path).kind === "text",
	});
}

function rungLine(ladder: Extract<Ladder, { kind: "ladder" }>): string {
	const { rung, cause } = ladder;
	return `rung: ${rung} by ${rungCause(rung, cause)}\n`;
}

function rungCause(rung: Rung, cause: RungCause): string {
	switch (cause.kind) {
		case "path":
			return `the changed path ${oneLine(cause.path)}`;
		case "law":
			return `the law ${oneLine(cause.id)} of the plan block`;
		case "floor":
			return `proof.minRung ${rung} of ${PROFILE_PATH} ${cause.side === "base" ? AT_BASE : IN_TREE}`;
		default: {
			const unreachable: never = cause;
			return unreachable;
		}
	}
}

function planRun(root: string, run: LadderRun): Result<ModelPlan, string> {
	const files = new Map(
		modelFiles(run.model).map((path) => [path, readRepoFile(root, path)]),
	);
	const plan = planModelFiles(run.model, run.negative, files);
	return plan.ok ? plan : err(`model ${run.name}: ${plan.error}`);
}

async function runTriple(
	io: Io,
	checker: Checker,
	plan: ModelPlan,
	run: LadderRun,
	timeoutMs: number,
): Promise<Result<ModelEvidence, number>> {
	const { properties } = plan.config;
	const cancel = new AbortController();
	const start = (label: RunLabel, files: readonly ModelFile[]): StartedRun => ({
		label,
		run: runModel(
			io.env,
			checker,
			files,
			plan.moduleFile,
			plan.configFile,
			timeoutMs,
			cancel.signal,
		),
	});
	const first = plan.mutations[0];
	if (!first)
		return err(
			stopAt(io, "model", `model ${run.name} has no negative control`),
		);
	const positiveRun = start("positive", plan.positive);
	const negativeRun = start("negative", first.files);
	const restoredRun = start("restored", plan.positive);
	const runs = [positiveRun, negativeRun, restoredRun];
	const halt = async (stage: Stage, message: string) =>
		err(await stopRuns(io, cancel, runs, stage, message));

	const positiveEnd = await ended(positiveRun);
	const positive = positiveEnd.ok
		? judgePositive("positive", positiveEnd.value, properties)
		: positiveEnd;
	if (!positive.ok) return halt("model", positive.error);
	io.out(countsLine("positive", positive.value));

	const negatives: Violation[] = [];
	for (const [index, { control, files }] of plan.mutations.entries()) {
		const current = index === 0 ? negativeRun : start("negative", files);
		const end = await ended(current);
		const negative = end.ok ? judgeNegative(end.value, control.expect) : end;
		if (!negative.ok) return halt("countermodel", negative.error);
		negatives.push(negative.value);
		io.out(
			`negative: ${control.action} violates ${negative.value.name} with a counterexample of ${negative.value.states} states: ${negative.value.trace}\n`,
		);
	}
	const restoredEnd = await ended(restoredRun);
	const restored = restoredEnd.ok
		? judgePositive("restored", restoredEnd.value, properties)
		: restoredEnd;
	if (!restored.ok) return halt("model", restored.error);
	io.out(countsLine("restored", restored.value));
	return ok({ positive, negatives, restored });
}

function warnOldBase(io: Io, root: string, manifestBase: string): void {
	const current = mergeBase(root, "refs/remotes/origin/HEAD");
	if (
		current.ok &&
		current.value.commit !== manifestBase &&
		current.value.commit !== resolveCommit(root, "HEAD", historyGit) &&
		historyGit(root, [
			"merge-base",
			"--is-ancestor",
			manifestBase,
			current.value.commit,
		]).ok
	)
		io.err(
			`warning: manifest base ${manifestBase} is older than the merge base ${current.value.commit} of origin/HEAD and HEAD. Run astack check proof --base origin/HEAD for the default branch.\n`,
		);
}

function heldStops(
	root: string,
	base: ProofBase,
	choice: ManifestChoice,
): readonly Rejection[] {
	const held = manifestsHeldAt(root, base);
	const kept = held.ok ? staleManifests(choice, held.value) : held;
	return stopsOf("stale", kept);
}

function stopsOf(
	stage: Stage,
	read: Result<unknown, string> | undefined,
): readonly Rejection[] {
	return read === undefined || read.ok ? [] : [{ stage, message: read.error }];
}

function readableRecord(
	root: string,
	{ proof, broken }: ProofReading,
	baseRead: boolean,
): PlanRead | undefined {
	const { composition } = proof;
	if (
		composition.kind !== "plan" ||
		broken.has("domain") ||
		broken.has("category") ||
		(!baseRead && planInTree(root, composition.plan) === undefined)
	)
		return undefined;
	return planRecord(root, proof);
}

async function prove(
	io: Io,
	root: string,
	reading: ProofReading,
	target: DiffTarget,
	manifest: ManifestInput,
	choice: ManifestChoice,
): Promise<number> {
	const { proof, broken } = reading;
	const base = broken.has("base")
		? undefined
		: proofBase(root, proof.base, target);
	const resolved = base?.ok ? base.value : undefined;
	if (resolved !== undefined && target.kind === "manifest-base")
		warnOldBase(io, root, proof.base);
	const diffBase =
		target.kind === "merge-base" ? target.commit : resolved?.diff;
	const changed =
		diffBase === undefined ? undefined : changedPaths(root, diffBase);
	const changedNow = changed?.ok ? changed.value : [];
	const reads = ladderReads(root);
	const record = readableRecord(root, reading, resolved !== undefined);
	const ladder =
		diffBase === undefined || !changed?.ok || broken.has("model")
			? undefined
			: readLadder(
					root,
					diffBase,
					changed.value,
					proof,
					reads,
					record?.read.ok
						? lawClaims(record.read.value.block, record.read.value.card)
						: [],
				);
	const runs = ladder?.ok ? modelRuns(proof, ladder.value) : [];
	const matrix = readRepoFile(root, proof.domain.controls.matrix);
	const inputs = [
		manifest.path,
		...referencedPaths(proof),
		...(record?.inputs ?? []),
		...modelPaths(proof),
		...(matrix.kind === "text" ? matrixSourcePaths(matrix.text) : []),
		...(ladder?.ok && ladder.value.kind === "legacy"
			? []
			: [
					REGISTRY_PATH,
					PROFILE_PATH,
					...runs.flatMap((run) => modelFiles(run.model)),
				]),
	];
	const histories: ReadonlyMap<
		string,
		Result<IntegrationHistory, string>
	> = resolved === undefined || broken.has("domain")
		? new Map()
		: ratificationHistories(root, proof, resolved);
	const before =
		resolved === undefined || !changed?.ok || broken.size > 0
			? undefined
			: snapshot(
					root,
					resolved.diff,
					changed.value,
					inputs,
					historyState(histories),
				);
	const plan =
		record === undefined
			? undefined
			: await planEvidence(record, registryAt(reads[REGISTRY_PATH], IN_TREE));
	const view = {
		...repoView(
			root,
			proof,
			resolved ?? { manifest: proof.base, diff: diffBase ?? proof.base },
			changedNow,
			histories,
		),
		...(plan === undefined ? {} : { plan }),
	};
	const unread = new Set<ProofInput>([
		...broken,
		...(resolved === undefined ? (["manifest-base"] as const) : []),
		...(changed?.ok ? [] : (["diff"] as const)),
		...(record === undefined ? (["plan-record"] as const) : []),
	]);
	const selected = runs
		.slice(1)
		.map((run) => ({ run, plan: planRun(root, run) }));
	const stops = inReportOrder([
		...reading.stops,
		...stopsOf("stale", base),
		...(resolved === undefined ? [] : heldStops(root, resolved, choice)),
		...stopsOf("controls", changed),
		...stopsOf("stale", before),
		...referenceStops(proof, view, unread),
		...stopsOf("rung", ladder),
		...selected.flatMap(({ plan }) => stopsOf("model", plan)),
	]);
	if (stops.length > 0) return stopAll(io, stops);
	const references = checkReferences(proof, view);
	if (!references.ok) return stop(io, references.error);
	if (resolved === undefined || !before?.ok || !ladder?.ok)
		return stopAt(io, "stale", "the candidate was not read in full");
	if (record !== undefined && plan?.witness?.ok && plan.record.ok)
		io.out(
			`witness: the ${record.reading} reading passes ${plan.witness.value.kind === "pass" ? plan.witness.value.checks : 0} checks on ${plan.record.value.block.steps.length} linked steps\n`,
		);
	for (const line of effectLines(root, proof, record, resolved.diff))
		io.out(`${oneLine(line)}\n`);
	if (ladder.value.kind === "ladder") io.out(rungLine(ladder.value));
	const [manifestRun] = runs;
	const planned: readonly {
		readonly run: LadderRun;
		readonly plan: ModelPlan;
	}[] = [
		...(manifestRun === undefined
			? []
			: [{ run: manifestRun, plan: references.value }]),
		...selected.flatMap(({ run, plan }) =>
			plan.ok ? [{ run, plan: plan.value }] : [],
		),
	];
	const timeoutMs = deadlineMs(io.env);
	if (!timeoutMs.ok) return usageError(io, `${NAME}: ${timeoutMs.error}`);
	let checker: Checker | undefined;
	const evidence: ModelEvidence[] = [];
	if (planned.length > 0) {
		const jar = await pinnedJar(io.env, root);
		if (!jar.ok) return stopAt(io, "model", jar.error);
		const java = javaRuntime(io.env);
		if (!java.ok) return stopAt(io, "model", java.error);
		checker = {
			jar: jar.value,
			java: java.value.java,
			javaVersion: java.value.version,
		};
		for (const { run, plan } of planned) {
			if (ladder.value.kind === "ladder")
				io.out(`model: ${oneLine(run.name)} ${oneLine(run.model.module)}\n`);
			const triple = await runTriple(io, checker, plan, run, timeoutMs.value);
			if (!triple.ok) return triple.error;
			evidence.push(triple.value);
		}
	}

	const changedAfter = changedPaths(root, resolved.diff);
	if (!changedAfter.ok) return stopAt(io, "stale", changedAfter.error);
	const after: Result<Snapshot, string> = snapshot(
		root,
		resolved.diff,
		changedAfter.value,
		inputs,
		historyState(ratificationHistories(root, proof, resolved)),
	);
	if (!after.ok) return stopAt(io, "stale", after.error);
	const currentManifest = readRepoFile(root, manifest.path);
	if (currentManifest.kind !== "text" || currentManifest.text !== manifest.text)
		return stopAt(io, "stale", "the manifest changed during the proof");
	const current = ladderReads(root);
	const moved = LADDER_FILES.filter(
		(path) => !sameRead(reads[path], current[path]),
	);
	if (moved.length > 0)
		return stopAt(
			io,
			"stale",
			`the candidate inputs changed during the proof: ${moved.join(", ")}`,
		);
	const facts: AdmissionFacts = {
		view,
		ladder,
		before: before.value,
		after: after.value,
		evidence,
	};
	const admitted = admitChangeProof(proof, facts);
	if (!admitted.ok) return stop(io, admitted.error);
	const proved = admitted.value;
	const tool =
		checker === undefined
			? ""
			: `, tla2tools ${TLC_PIN.version} sha256:${TLC_PIN.sha256} on Java ${checker.javaVersion}`;
	io.out(
		`receipt: change ${proved.change} base ${proved.base} diff base ${proved.diffBase} head ${proved.head} digest ${proved.digest} over ${proved.files} files${tool}\n`,
	);
	io.out(`ok: proof ${proved.change} admitted at ${proved.head}\n`);
	return 0;
}

async function run(args: readonly string[], io: Io): Promise<number> {
	const parsed = options(args);
	if (!parsed.ok) return usageError(io, `${NAME}: ${parsed.error}`);
	const top = repoRoot(io.cwd);
	if (top === undefined)
		return usageError(io, `${NAME}: not inside a git repository`);
	const root = realpathSync(top);
	const ref = parsed.value.base;
	const target: Result<DiffTarget, string> =
		ref === undefined ? ok({ kind: "manifest-base" }) : mergeBase(root, ref);
	if (!target.ok) return stopAt(io, "stale", target.error);
	const arg = parsed.value.manifest;
	const view = manifestCandidates(
		root,
		target.value,
		arg === undefined ? undefined : relative(root, resolve(io.cwd, arg)),
	);
	const choice = view.ok ? chooseManifest(view.value) : view;
	if (!choice.ok) {
		stopAt(io, "schema", choice.error);
		return 1;
	}
	if (choice.value.route === "found")
		io.out(`manifest: ${oneLine(choice.value.path)}\n`);
	const text = readManifest(root, choice.value.path);
	if (!text.ok) {
		stop(io, text.error);
		return 1;
	}
	const reading = readChangeProof(text.value.text);
	if (parsed.value.summary) {
		if (reading.stops.length > 0) return stopAll(io, reading.stops);
		io.out(`${summaryLines(root, reading.proof).join("\n")}\n`);
		return 0;
	}
	return prove(io, root, reading, target.value, text.value, choice.value);
}

export const command: Command<Promise<number>> = {
	name: "proof",
	summary: `Admits one ChangeProof manifest. With no path, it reads the one manifest directly under ${PROOF_MANIFEST_FOLDER}, and with --base only one that the diff from the merge base adds. It prints that path first, and it stops on two or none. A tree with no manifest there reads ${LEGACY_PROOF_MANIFEST}. A change with a manifest under ${PROOF_MANIFEST_FOLDER} deletes each manifest that its manifest base holds, and ${LEGACY_PROOF_MANIFEST}. It parses the strict version 1 JSON, resolves its glossary, aggregate, accepted ADR decisions, spec-drift matrix, composition links and model closure, and checks that the scope rows cover every changed, staged, removed and untracked path since the diff base. A scope row that names a manifest path is never idle. It prints every stop that it can find before the first model run. Then it reads formal/models.json and the proof.minRung floor of ${PROFILE_PATH} at the diff base and in the tree, and prints the proof rung and its cause. Below R4 it starts no Java process. At R4 it runs the manifest model first and then each other selected model, one after another. For each model it starts the pinned tla2tools.jar ${TLC_PIN.version} in separate temporary copies for the positive model, the first mutation and the unchanged model again. The manifest accepts one negative object or a nonempty array. It judges each mutation in order before the restored run, and a stop kills the runs that are still live and starts no later model. A repo with no registry runs only the manifest model and prints no rung line. A manifest with domain.plan and no category reads the domain block of that plan at HEAD, else at the manifest base. It needs domain.context in the contexts card, applies the block rules of check-plan, runs the tsc witness on the linked steps and checks the links of each law. The laws of the block raise the rung, and a tla law selects its model. It hashes the candidate inputs before and after and never reads a stored receipt. With no --base, the diff base is the manifest base, which must be an ancestor of HEAD. With --base <ref>, the diff base is the merge base of the ref and HEAD, and the manifest base must be an ancestor of it. Git reads of the bases and the diff ignore replace objects and grafts. --summary prints the intent as UNVERIFIED and runs nothing. ASTACK_TLC_JAR names a pinned jar outside the repository, and ASTACK_PROOF_TIMEOUT_MS can lower the ${DEADLINE_CAP_MS / 1000} second deadline of each run. Exits 0 when admitted, 1 for missing or invalid evidence or a tool failure, and 2 for wrong arguments or a schema failure.`,
	usage: "check proof [manifest.json] [--base <ref>] [--summary]",
	run,
};
