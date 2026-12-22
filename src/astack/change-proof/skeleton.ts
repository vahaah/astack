import { globMatches } from "../glob.ts";
import { formatJson, type Json } from "../json-format.ts";
import type { Matrix } from "../spec-drift.ts";
import {
	type ModelContract,
	type NegativeControl,
	PLAN_ANCHOR,
	readChangeProof,
} from "./contract.ts";
import { type ModelRegistry, pathRung } from "./rung.ts";

export type SkeletonModel = {
	readonly model: ModelContract;
	readonly negative: NegativeControl;
};

export type SkeletonFacts = {
	readonly change: string;
	readonly base: string;
	readonly paths: readonly string[];
	readonly groups: readonly string[];
	readonly glossary: string;
	readonly matrix: string;
	readonly plan: string | undefined;
	readonly model: SkeletonModel | undefined;
	readonly indent: string;
};

export type Skeleton = {
	readonly text: string;
	readonly empty: readonly string[];
};

const FOLDER_GLOB = /^[^*?]+\/\*\*$/;

const EMPTY_CATEGORY: Json = {
	carrier: { kind: "" },
	objects: [],
	arrows: [],
	composites: [],
	equality: "",
	laws: [],
	typedWitness: "",
};

const EMPTY_MODEL: Json = {
	module: "",
	config: "",
	dependencies: [],
	bounds: [],
	fairness: [],
	invariants: [],
	properties: [],
};

const EMPTY_NEGATIVE: Json = {
	file: "",
	action: "",
	original: "",
	replacement: "",
	defect: "",
	expect: { kind: "", name: "" },
};

function scopePaths(
	paths: readonly string[],
	groups: readonly string[],
): readonly string[] {
	const folders = groups.filter(
		(group) =>
			FOLDER_GLOB.test(group) &&
			paths.filter((path) => globMatches(group, path)).length > 1,
	);
	return [
		...new Set(
			paths.map(
				(path) => folders.find((folder) => globMatches(folder, path)) ?? path,
			),
		),
	];
}

export function proofSkeleton(facts: SkeletonFacts): Skeleton {
	const { plan, model } = facts;
	const manifest: Json = {
		version: 1,
		change: facts.change,
		base: facts.base,
		scope: scopePaths(facts.paths, facts.groups).map((path) => ({
			path,
			obligation: "",
		})),
		domain: {
			context: "",
			glossary: facts.glossary,
			...(plan === undefined ? {} : { plan: `${plan}${PLAN_ANCHOR}` }),
			aggregate: { path: "", symbol: "" },
			terms: [],
			invariants: [],
			adrs: [],
			controls: { matrix: facts.matrix, criteria: [] },
		},
		...(plan === undefined ? { category: EMPTY_CATEGORY } : {}),
		abstraction: {
			hides: "",
			callersKnow: [],
			deletionTest: "",
			alternatives: [],
			relation: [],
			omitted: [],
		},
		model: model === undefined ? EMPTY_MODEL : model.model,
		negative:
			model === undefined ? EMPTY_NEGATIVE : { ...model.negative, defect: "" },
		limits: [],
	};
	const text = formatJson(manifest, facts.indent);
	return {
		text,
		empty: readChangeProof(text).stops.map((stop) => stop.message),
	};
}

export function selectedModels(
	registry: ModelRegistry,
	paths: readonly string[],
): readonly string[] {
	const names = new Set(
		paths.flatMap((path) => {
			const found = pathRung(registry, path);
			return found.kind === "rung" ? found.models : [];
		}),
	);
	return registry.models
		.map((entry) => entry.name)
		.filter((name) => names.has(name));
}

function markers(text: string, kind: "criterion" | "control"): Set<string> {
	return new Set(
		[...text.matchAll(new RegExp(`\\[${kind}:([A-Za-z][\\w.-]*)\\]`, "g"))].map(
			(match) => match[1] ?? "",
		),
	);
}

export function candidateCriteria(
	matrix: Matrix,
	path: string,
	text: string,
): readonly string[] {
	if (matrix.specs.includes(path)) return [...markers(text, "criterion")];
	if (!matrix.tests.includes(path)) return [];
	const controls = markers(text, "control");
	return matrix.links
		.filter((link) => link.controls.some((control) => controls.has(control)))
		.map((link) => link.criterion);
}
