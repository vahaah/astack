import { err, ok, type Result } from "../result.ts";

export const LEGACY_PROOF_MANIFEST = ".astack/proof.json";
export const PROOF_MANIFEST_FOLDER = ".astack/proof/";

export function isFolderManifest(path: string): boolean {
	if (!path.startsWith(PROOF_MANIFEST_FOLDER)) return false;
	const name = path.slice(PROOF_MANIFEST_FOLDER.length);
	return (
		name.length > ".json".length &&
		name.endsWith(".json") &&
		!name.includes("/")
	);
}

export function isManifestPath(path: string): boolean {
	return path === LEGACY_PROOF_MANIFEST || isFolderManifest(path);
}

export const STAGES = [
	"schema",
	"domain",
	"category",
	"controls",
	"rung",
	"model",
	"countermodel",
	"stale",
] as const;

export type Stage = (typeof STAGES)[number];

export const STAGE_SECTIONS: Readonly<Record<Stage, string>> = {
	schema: "Required records",
	domain: "Domain and decisions",
	category: "Category and abstraction",
	controls: "Required records",
	rung: "Rungs and models",
	model: "TLC execution",
	countermodel: "TLC execution",
	stale: "Base",
};

export type Rejection = { readonly stage: Stage; readonly message: string };

const REPORT_ORDER: Readonly<Record<Stage, number>> = {
	schema: 0,
	stale: 1,
	domain: 2,
	category: 3,
	controls: 4,
	rung: 5,
	model: 6,
	countermodel: 7,
};

export function inReportOrder(
	stops: readonly Rejection[],
): readonly Rejection[] {
	const first = new Map<string, Rejection>();
	for (const stop of [...stops].sort(
		(a, b) => REPORT_ORDER[a.stage] - REPORT_ORDER[b.stage],
	))
		if (!first.has(stop.message)) first.set(stop.message, stop);
	return [...first.values()];
}

function indexText(indexes: readonly number[]): string {
	const held = new Set(indexes);
	const sorted = [...held].sort((a, b) => a - b);
	const ends = sorted.filter((index) => !held.has(index + 1));
	return sorted
		.filter((index) => !held.has(index - 1))
		.map((from, at) => (from === ends[at] ? `${from}` : `${from}-${ends[at]}`))
		.join(", ");
}

const ROW_INDEX = /\[(\d+)\]/;
const ROW_MARK = "[\u0000]";

export function groupedMessages(
	messages: readonly string[],
): readonly string[] {
	const groups = new Map<string, readonly number[]>();
	for (const message of messages) {
		const index = ROW_INDEX.exec(message)?.[1];
		const key =
			index === undefined ? message : message.replace(ROW_INDEX, ROW_MARK);
		groups.set(key, [
			...(groups.get(key) ?? []),
			...(index === undefined ? [] : [Number(index)]),
		]);
	}
	return [...groups].map(([key, indexes]) =>
		indexes.length === 0
			? key
			: key.replace(ROW_MARK, `[${indexText(indexes)}]`),
	);
}

export function rejection(
	stage: Stage,
	message: string,
): Result<never, Rejection> {
	return err({ stage, message });
}

export const EFFECTS = [
	"fs-read",
	"fs-write",
	"spawn",
	"network",
	"clock",
	"env",
	"random",
] as const;
export type Effect = (typeof EFFECTS)[number];

export const LAWS = [
	"id-left",
	"id-right",
	"assoc",
	"functor-id",
	"functor-comp",
	"monad-left",
	"monad-right",
	"monad-assoc",
	"monoid-id",
	"monoid-assoc",
] as const;
export type Law = (typeof LAWS)[number];

const CATEGORY_LAWS: readonly Law[] = ["id-left", "id-right", "assoc"];
const MONAD_LAWS: readonly Law[] = ["monad-left", "monad-right", "monad-assoc"];
const PAIRED_LAWS: readonly (readonly [string, readonly Law[]])[] = [
	["functor", ["functor-id", "functor-comp"]],
	["monoid", ["monoid-id", "monoid-assoc"]],
];

export type FileLink = { readonly path: string; readonly symbol: string };

export type ScopeRow = {
	readonly path: string;
	readonly obligation: string;
};

export const GOVERNING_METADATA = ["landed-header-value"] as const;

export type AdrRatification = {
	readonly kind: "integrated-proposal";
	readonly process: {
		readonly file: string;
		readonly decision: string;
	};
	readonly integratedAt: string;
	readonly proofRecord: string;
	readonly governingMetadata?: (typeof GOVERNING_METADATA)[number];
};

export type AdrReference = {
	readonly file: string;
	readonly decision: string;
	readonly ratification?: AdrRatification;
};

export type DomainContract = {
	readonly context: string;
	readonly glossary: string;
	readonly aggregate: FileLink;
	readonly terms: readonly string[];
	readonly invariants: readonly {
		readonly name: string;
		readonly modelRef: string;
	}[];
	readonly adrs: readonly AdrReference[];
	readonly controls: {
		readonly matrix: string;
		readonly criteria: readonly string[];
	};
};

export type Carrier =
	| { readonly kind: "pure" }
	| { readonly kind: "result"; readonly error: string }
	| {
			readonly kind: "promise-result";
			readonly error: string;
			readonly observation: string;
			readonly rejection: string;
	  }
	| { readonly kind: "artifact"; readonly contract: string };

export type Arrow = {
	readonly name: string;
	readonly from: string;
	readonly to: string;
	readonly link: FileLink;
	readonly effects: readonly Effect[];
};

export type CompositionOp = "o" | ">=>";

export type Witness =
	| { readonly kind: "model"; readonly name: string }
	| { readonly kind: "control"; readonly id: string };

export type LawEntry =
	| {
			readonly law: Law;
			readonly status: "witnessed";
			readonly witness: Witness;
	  }
	| {
			readonly law: Law;
			readonly status: "not_applicable";
			readonly reason: string;
	  };

export type CompositionRecord = {
	readonly carrier: Carrier;
	readonly objects: readonly {
		readonly name: string;
		readonly link: FileLink;
	}[];
	readonly arrows: readonly Arrow[];
	readonly composites: readonly {
		readonly arrows: readonly string[];
		readonly op: CompositionOp;
	}[];
	readonly equality: string;
	readonly laws: readonly LawEntry[];
	readonly typedWitness: string;
};

export type AbstractionRelation = {
	readonly hides: string;
	readonly callersKnow: readonly string[];
	readonly deletionTest: string;
	readonly alternatives: readonly {
		readonly name: string;
		readonly rejectedBecause: string;
	}[];
	readonly relation: readonly {
		readonly concrete: FileLink;
		readonly modelAction: string;
	}[];
	readonly omitted: readonly string[];
};

export type ModelContract = {
	readonly module: string;
	readonly config: string;
	readonly dependencies: readonly string[];
	readonly bounds: readonly string[];
	readonly fairness: readonly string[];
	readonly invariants: readonly string[];
	readonly properties: readonly string[];
};

export type Expectation = {
	readonly kind: "invariant" | "temporal";
	readonly name: string;
};

export type NegativeControl = {
	readonly file: string;
	readonly action: string;
	readonly original: string;
	readonly replacement: string;
	readonly defect: string;
	readonly expect: Expectation;
};

export const PLAN_ANCHOR = "#domain-and-effects";

export type Composition =
	| { readonly kind: "category"; readonly category: CompositionRecord }
	| { readonly kind: "plan"; readonly plan: string };

export type ChangeProof = {
	readonly version: 1;
	readonly change: string;
	readonly base: string;
	readonly scope: readonly ScopeRow[];
	readonly domain: DomainContract;
	readonly composition: Composition;
	readonly abstraction: AbstractionRelation;
	readonly model: ModelContract;
	readonly negative: NegativeControl;
	readonly additionalNegatives: readonly NegativeControl[];
	readonly limits: readonly string[];
};

const FULL_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const PLAN_REF = /^[^#]+\.md(?:#domain-and-effects)?$/;
const DOMAIN_KEYS = [
	"context",
	"glossary",
	"plan",
	"aggregate",
	"terms",
	"invariants",
	"adrs",
	"controls",
] as const;
export const SYMBOL = /^[A-Za-z_$][\w$]*$/;
export const TLA_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const CRITERION = /^[A-Za-z][A-Za-z0-9._-]*$/;
const DECISION = /^(?:\d{4}\.)?D[1-9]\d*$/;

type Raw = Readonly<Record<string, unknown>>;

function isRaw(value: unknown): value is Raw {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

const LINE_BREAKING_PATH = /[\p{Cc}\u2028\u2029]/u;

export function isRepoPath(path: string): boolean {
	return (
		!path.startsWith("/") &&
		!/^[A-Za-z]:/.test(path) &&
		!path.includes("\\") &&
		!LINE_BREAKING_PATH.test(path) &&
		path
			.split("/")
			.every(
				(part) =>
					part !== "" && part !== "." && part !== ".." && part !== ".git",
			)
	);
}

type Problem = { readonly where: string; readonly message: string };
type Sink = Problem[];

export type Fields = {
	at(key: string): string;
	fail(key: string, message: string): void;
	value(key: string): unknown;
	text(key: string, pattern?: RegExp, shape?: string): string;
	string(key: string): string;
	path(key: string, extension?: string): string;
	report(where: string, message: string): void;
	oneOf<T extends string>(key: string, values: readonly [T, ...T[]]): T;
	items<T>(
		key: string,
		min: number,
		read: (value: unknown, where: string) => T,
	): readonly T[];
	texts(
		key: string,
		min: number,
		pattern?: RegExp,
		shape?: string,
	): readonly string[];
	paths(key: string, min: number, extension: string): readonly string[];
	object<T>(
		key: string,
		keys: readonly string[],
		read: (fields: Fields) => T,
	): T;
	objects<T>(
		key: string,
		min: number,
		keys: readonly string[],
		read: (fields: Fields) => T,
	): readonly T[];
	child(value: unknown, where: string, keys: readonly string[]): Fields;
};

function openFields(
	parent: Sink,
	value: unknown,
	where: string,
	keys: readonly string[],
	root = false,
): Fields {
	const isObject = isRaw(value);
	const raw: Raw = isObject ? value : {};
	const sink: Sink = isObject ? parent : [];
	if (!isObject) parent.push({ where, message: `${where} must be an object` });
	for (const key of Object.keys(raw))
		if (!keys.includes(key))
			sink.push({
				where: root ? key : where,
				message: `${where} has the unknown key ${JSON.stringify(key)}`,
			});
	const fields: Fields = {
		at(key: string): string {
			return root ? key : `${where}.${key}`;
		},

		fail(key: string, message: string): void {
			fields.report(fields.at(key), message);
		},

		value(key: string): unknown {
			return raw[key];
		},

		text(key: string, pattern?: RegExp, shape = "nonblank text"): string {
			const value = raw[key];
			if (
				typeof value !== "string" ||
				value.trim() === "" ||
				(pattern !== undefined && !pattern.test(value))
			) {
				fields.fail(key, `must be ${shape}`);
				return "";
			}
			return value;
		},

		string(key: string): string {
			const value = raw[key];
			if (typeof value === "string") return value;
			fields.fail(key, "must be a string");
			return "";
		},

		path(key: string, extension?: string): string {
			const value = fields.text(key);
			if (
				value !== "" &&
				(!isRepoPath(value) ||
					(extension !== undefined && !value.endsWith(extension)))
			)
				fields.fail(
					key,
					`must be a repository path${extension === undefined ? "" : ` ending in ${extension}`}, outside .git`,
				);
			return value;
		},

		report(where: string, message: string): void {
			sink.push({ where, message: `${where} ${message}` });
		},

		oneOf<T extends string>(key: string, values: readonly [T, ...T[]]): T {
			const value = raw[key];
			const found = values.find((candidate) => candidate === value);
			if (found === undefined)
				fields.fail(key, `must be one of ${values.join(", ")}`);
			return found ?? values[0];
		},

		items<T>(
			key: string,
			min: number,
			read: (value: unknown, where: string) => T,
		): readonly T[] {
			const value = raw[key];
			if (!Array.isArray(value) || value.length < min) {
				fields.fail(
					key,
					min === 0
						? "must be an array"
						: `must be an array with at least ${min} ${min === 1 ? "entry" : "entries"}`,
				);
				return [];
			}
			return value.map((item, index) =>
				read(item, `${fields.at(key)}[${index}]`),
			);
		},

		texts(
			key: string,
			min: number,
			pattern?: RegExp,
			shape = "nonblank text",
		): readonly string[] {
			return fields.items(key, min, (item, where) => {
				if (
					typeof item !== "string" ||
					item.trim() === "" ||
					(pattern !== undefined && !pattern.test(item))
				) {
					fields.report(where, `must be ${shape}`);
					return "";
				}
				return item;
			});
		},

		paths(key: string, min: number, extension: string): readonly string[] {
			return fields.texts(key, min).map((path, index) => {
				if (path !== "" && (!isRepoPath(path) || !path.endsWith(extension)))
					fields.report(
						`${fields.at(key)}[${index}]`,
						`must be a repository path ending in ${extension}, outside .git`,
					);
				return path;
			});
		},

		object<T>(
			key: string,
			keys: readonly string[],
			read: (fields: Fields) => T,
		): T {
			return read(openFields(sink, raw[key], fields.at(key), keys));
		},

		objects<T>(
			key: string,
			min: number,
			keys: readonly string[],
			read: (fields: Fields) => T,
		): readonly T[] {
			return fields.items(key, min, (item, where) =>
				read(openFields(sink, item, where, keys)),
			);
		},

		child(value: unknown, where: string, keys: readonly string[]): Fields {
			return openFields(sink, value, where, keys);
		},
	};
	return fields;
}

const readLink = (fields: Fields): FileLink => ({
	path: fields.path("path"),
	symbol: fields.text("symbol", SYMBOL, "an identifier"),
});

function readCarrier(fields: Fields): Carrier {
	const raw = fields.value("carrier");
	const kind = isRaw(raw) ? raw.kind : undefined;
	const where = "category.carrier";
	switch (kind) {
		case "pure":
			fields.child(raw, where, ["kind"]);
			return { kind };
		case "result": {
			const carrier = fields.child(raw, where, ["kind", "error"]);
			return { kind, error: carrier.text("error") };
		}
		case "promise-result": {
			const carrier = fields.child(raw, where, [
				"kind",
				"error",
				"observation",
				"rejection",
			]);
			return {
				kind,
				error: carrier.text("error"),
				observation: carrier.text("observation"),
				rejection: carrier.text("rejection"),
			};
		}
		case "artifact": {
			const carrier = fields.child(raw, where, ["kind", "contract"]);
			return { kind, contract: carrier.text("contract") };
		}
		default:
			fields.fail(
				"carrier",
				'must be an object whose kind is "pure", "result", "promise-result" or "artifact"',
			);
			return { kind: "pure" };
	}
}

function readWitness(fields: Fields): Witness {
	const value = fields.text(
		"witness",
		/^(?:model:[A-Za-z_][A-Za-z0-9_]*|control:[A-Za-z][A-Za-z0-9._-]*)$/,
		"model:<name> or control:<ID>",
	);
	const [kind, name = ""] = value.split(/:(.*)/s);
	return kind === "control"
		? { kind: "control", id: name }
		: { kind: "model", name };
}

function readLaw(fields: Fields, value: unknown, where: string): LawEntry {
	const status = isRaw(value) ? value.status : undefined;
	if (status === "not_applicable") {
		const entry = fields.child(value, where, ["law", "status", "reason"]);
		return {
			law: entry.oneOf("law", LAWS),
			status,
			reason: entry.text("reason"),
		};
	}
	const entry = fields.child(value, where, ["law", "status", "witness"]);
	if (status !== "witnessed")
		entry.fail("status", 'must be "witnessed" or "not_applicable"');
	return {
		law: entry.oneOf("law", LAWS),
		status: "witnessed",
		witness: readWitness(entry),
	};
}

function readExpectation(fields: Fields): Expectation {
	return {
		kind: fields.oneOf("kind", ["invariant", "temporal"] as const),
		name: fields.text("name", TLA_NAME, "a TLA+ name"),
	};
}

export const MODEL_KEYS = [
	"module",
	"config",
	"dependencies",
	"bounds",
	"fairness",
	"invariants",
	"properties",
] as const;

export function readModel(model: Fields): ModelContract {
	return {
		module: model.path("module", ".tla"),
		config: model.path("config", ".cfg"),
		dependencies: model.paths("dependencies", 0, ".tla"),
		bounds: model.texts("bounds", 1),
		fairness: model.texts("fairness", 0),
		invariants: model.texts("invariants", 1, TLA_NAME, "a TLA+ name"),
		properties: model.texts("properties", 0, TLA_NAME, "a TLA+ name"),
	};
}

export const NEGATIVE_KEYS = [
	"file",
	"action",
	"original",
	"replacement",
	"defect",
	"expect",
] as const;

export function readNegative(negative: Fields): NegativeControl {
	return {
		file: negative.path("file", ".tla"),
		action: negative.text("action", TLA_NAME, "a TLA+ name"),
		original: negative.text("original"),
		replacement: negative.string("replacement"),
		defect: negative.text("defect"),
		expect: negative.object("expect", ["kind", "name"], readExpectation),
	};
}

function readCategory(fields: Fields): CompositionRecord {
	return fields.object(
		"category",
		[
			"carrier",
			"objects",
			"arrows",
			"composites",
			"equality",
			"laws",
			"typedWitness",
		],
		(category) => ({
			carrier: readCarrier(category),
			objects: category.objects("objects", 1, ["name", "link"], (row) => ({
				name: row.text("name"),
				link: row.object("link", ["path", "symbol"], readLink),
			})),
			arrows: category.objects(
				"arrows",
				1,
				["name", "from", "to", "link", "effects"],
				(row) => ({
					name: row.text("name"),
					from: row.text("from"),
					to: row.text("to"),
					link: row.object("link", ["path", "symbol"], readLink),
					effects: row.items("effects", 0, (value, where) => {
						const found = EFFECTS.find((effect) => effect === value);
						if (found === undefined)
							row.report(where, `must be one of ${EFFECTS.join(", ")}`);
						return found ?? "env";
					}),
				}),
			),
			composites: category.objects(
				"composites",
				0,
				["arrows", "op"],
				(row) => ({
					arrows: row.texts("arrows", 2),
					op: row.oneOf("op", ["o", ">=>"] as const),
				}),
			),
			equality: category.text("equality"),
			laws: category.items("laws", 0, (value, where) =>
				readLaw(category, value, where),
			),
			typedWitness: category.path("typedWitness"),
		}),
	);
}

function readComposition(fields: Fields): Composition {
	const plan = fields.child(fields.value("domain"), "domain", DOMAIN_KEYS);
	const cited = plan.value("plan");
	const category = fields.value("category");
	if ((cited === undefined) === (category === undefined)) {
		fields.fail(
			"category",
			cited === undefined
				? "or domain.plan must be present"
				: "must be absent, because domain.plan cites a plan record",
		);
		return { kind: "plan", plan: "" };
	}
	if (cited === undefined)
		return { kind: "category", category: readCategory(fields) };
	const shape = `a repository path to a Markdown plan outside .git, with an optional ${PLAN_ANCHOR}`;
	const path = plan.text("plan", PLAN_REF, shape).replace(PLAN_ANCHOR, "");
	if (path !== "" && !isRepoPath(path)) plan.fail("plan", `must be ${shape}`);
	return { kind: "plan", plan: path };
}

function readControls(
	fields: Fields,
): Pick<ChangeProof, "negative" | "additionalNegatives"> {
	if (!Array.isArray(fields.value("negative")))
		return {
			negative: fields.object("negative", NEGATIVE_KEYS, readNegative),
			additionalNegatives: [],
		};
	const [first, ...additionalNegatives] = fields.objects(
		"negative",
		1,
		NEGATIVE_KEYS,
		readNegative,
	);
	return {
		negative:
			first ?? readNegative(openFields([], {}, "negative", NEGATIVE_KEYS)),
		additionalNegatives,
	};
}

function readProof(fields: Fields): ChangeProof {
	if (fields.value("version") !== 1) fields.fail("version", "must be 1");
	return {
		version: 1,
		change: fields.text("change"),
		base: fields.text("base", FULL_SHA, "a full lowercase commit SHA"),
		scope: fields.objects(
			"scope",
			1,
			["path", "obligation", "modelRefs"],
			(row) => ({
				path: row.path("path"),
				obligation: row.text("obligation", CRITERION, "a criterion ID"),
			}),
		),
		domain: fields.object("domain", DOMAIN_KEYS, (domain) => ({
			context: domain.text("context"),
			glossary: domain.path("glossary"),
			aggregate: domain.object("aggregate", ["path", "symbol"], readLink),
			terms: domain.texts("terms", 1),
			invariants: domain.objects(
				"invariants",
				1,
				["name", "modelRef"],
				(row) => ({
					name: row.text("name"),
					modelRef: row.text("modelRef", TLA_NAME, "a TLA+ name"),
				}),
			),
			adrs: domain.objects(
				"adrs",
				1,
				["file", "decision", "ratification"],
				(row) => {
					const reference = {
						file: row.path("file"),
						decision: row.text(
							"decision",
							DECISION,
							"a decision ID such as D1 or 0047.D1",
						),
					};
					if (row.value("ratification") === undefined) return reference;
					return {
						...reference,
						ratification: row.object(
							"ratification",
							[
								"kind",
								"process",
								"integratedAt",
								"proofRecord",
								"governingMetadata",
							],
							(value) => ({
								kind: value.oneOf("kind", ["integrated-proposal"]),
								process: value.object(
									"process",
									["file", "decision"],
									(process) => ({
										file: process.path("file"),
										decision: process.text(
											"decision",
											DECISION,
											"a decision ID such as D1 or 0047.D1",
										),
									}),
								),
								integratedAt: value.text(
									"integratedAt",
									FULL_SHA,
									"a full lowercase commit SHA",
								),
								proofRecord: value.path("proofRecord"),
								...(value.value("governingMetadata") === undefined
									? {}
									: {
											governingMetadata: value.oneOf(
												"governingMetadata",
												GOVERNING_METADATA,
											),
										}),
							}),
						),
					};
				},
			),
			controls: domain.object(
				"controls",
				["matrix", "criteria"],
				(controls) => ({
					matrix: controls.path("matrix"),
					criteria: controls.texts("criteria", 1, CRITERION, "a criterion ID"),
				}),
			),
		})),
		composition: readComposition(fields),
		abstraction: fields.object(
			"abstraction",
			[
				"hides",
				"callersKnow",
				"deletionTest",
				"alternatives",
				"relation",
				"omitted",
			],
			(abstraction) => ({
				hides: abstraction.text("hides"),
				callersKnow: abstraction.texts("callersKnow", 1),
				deletionTest: abstraction.text("deletionTest"),
				alternatives: abstraction.objects(
					"alternatives",
					1,
					["name", "rejectedBecause"],
					(row) => ({
						name: row.text("name"),
						rejectedBecause: row.text("rejectedBecause"),
					}),
				),
				relation: abstraction.objects(
					"relation",
					1,
					["concrete", "modelAction"],
					(row) => ({
						concrete: row.object("concrete", ["path", "symbol"], readLink),
						modelAction: row.text("modelAction", TLA_NAME, "a TLA+ name"),
					}),
				),
				omitted: abstraction.texts("omitted", 0),
			}),
		),
		model: fields.object("model", MODEL_KEYS, readModel),
		...readControls(fields),
		limits: fields.texts("limits", 1),
	};
}

function duplicate(values: readonly string[]): string | undefined {
	return values.find((value, index) => values.indexOf(value) !== index);
}

function repeated(what: string, values: readonly string[]): readonly string[] {
	const found = duplicate(values);
	return found === undefined
		? []
		: [`${what} holds ${JSON.stringify(found)} twice`];
}

function domainProblems({ domain }: ChangeProof): readonly string[] {
	return [
		...repeated("domain.terms", domain.terms),
		...repeated(
			"domain.invariants",
			domain.invariants.map((row) => row.name),
		),
		...repeated(
			"domain.adrs",
			domain.adrs.map((row) => `${row.file} ${row.decision}`),
		),
		...repeated("domain.controls.criteria", domain.controls.criteria),
	];
}

function invariantProblems(proof: ChangeProof): readonly string[] {
	const { domain, model } = proof;
	const checked = [...model.invariants, ...model.properties];
	return domain.invariants
		.filter((row) => !checked.includes(row.modelRef))
		.map(
			(row) =>
				`domain invariant "${row.name}" names ${row.modelRef}, which the model does not check`,
		);
}

function lawProblems(record: CompositionRecord): readonly string[] {
	const witnessed = (law: Law): boolean =>
		record.laws.some((row) => row.law === law && row.status === "witnessed");
	const { kind } = record.carrier;
	const monadic = kind === "result" || kind === "promise-result";
	return [
		...repeated(
			"category.laws",
			record.laws.map((row) => row.law),
		),
		...(record.composites.length > 0
			? CATEGORY_LAWS.filter((law) => !witnessed(law)).map(
					(law) =>
						`category law ${law} applies to the declared composites, so it needs a witness`,
				)
			: []),
		...(monadic
			? MONAD_LAWS.filter((law) => !witnessed(law)).map(
					(law) => `carrier ${kind} needs a witness for ${law}`,
				)
			: MONAD_LAWS.filter(witnessed).map(
					(law) => `carrier ${kind} cannot claim ${law}`,
				)),
		...PAIRED_LAWS.filter(
			([, pair]) => pair.some(witnessed) && !pair.every(witnessed),
		).map(
			([claim, pair]) =>
				`a ${claim} claim needs witnesses for both ${pair.join(" and ")}`,
		),
	];
}

function compositeProblems(
	composite: CompositionRecord["composites"][number],
	kind: Carrier["kind"],
	arrows: ReadonlyMap<string, Arrow>,
): readonly string[] {
	const expected: CompositionOp =
		kind === "result" || kind === "promise-result" ? ">=>" : "o";
	const order =
		composite.op === "o" ? [...composite.arrows].reverse() : composite.arrows;
	return [
		...(composite.op === expected
			? []
			: [
					`composite ${composite.arrows.join(` ${composite.op} `)} uses ${composite.op}, but carrier ${kind} composes with ${expected}`,
				]),
		...composite.arrows
			.filter((name) => !arrows.has(name))
			.map((name) => `a composite names the unknown arrow ${name}`),
		...order.slice(1).flatMap((name, index) => {
			const first = arrows.get(order[index] ?? "");
			const then = arrows.get(name);
			return first !== undefined && then !== undefined && first.to !== then.from
				? [
						`arrows ${first.name} and ${then.name} do not compose: ${first.name} ends at ${first.to}, ${then.name} starts at ${then.from}`,
					]
				: [];
		}),
	];
}

function effectProblems(
	arrow: Arrow,
	kind: Carrier["kind"],
): readonly string[] {
	const twice = duplicate(arrow.effects);
	return [
		...(twice === undefined
			? []
			: [`arrow ${arrow.name} lists the effect ${twice} twice`]),
		...(kind === "pure" && arrow.effects.length > 0
			? [`arrow ${arrow.name} declares effects, but the carrier is pure`]
			: []),
	];
}

function arrowProblems(record: CompositionRecord): readonly string[] {
	const objects = record.objects.map((object) => object.name);
	const arrows = new Map(record.arrows.map((arrow) => [arrow.name, arrow]));
	const { kind } = record.carrier;
	return [
		...repeated("category.objects", objects),
		...repeated(
			"category.arrows",
			record.arrows.map((arrow) => arrow.name),
		),
		...record.arrows.flatMap((arrow) =>
			[arrow.from, arrow.to]
				.filter((end) => !objects.includes(end))
				.map((end) => `arrow ${arrow.name} names the unknown object ${end}`),
		),
		...record.arrows.flatMap((arrow) => effectProblems(arrow, kind)),
		...record.composites.flatMap((composite) =>
			compositeProblems(composite, kind, arrows),
		),
	];
}

export function modelProblems(
	model: ModelContract,
	negative: NegativeControl,
): readonly string[] {
	const files = [model.module, ...model.dependencies];
	const names = [model.config, ...files].map((path) =>
		path.slice(path.lastIndexOf("/") + 1),
	);
	const { kind, name } = negative.expect;
	const invariant = kind === "invariant";
	return [
		...repeated("model.dependencies", model.dependencies),
		...repeated("the model file names", names),
		...repeated("model.invariants and model.properties", [
			...model.invariants,
			...model.properties,
		]),
		...(files.includes(negative.file)
			? []
			: [
					`negative.file ${negative.file} is not the model module or a declared dependency`,
				]),
		...((invariant ? model.invariants : model.properties).includes(name)
			? []
			: [
					`negative.expect names ${name}, which is not a configured ${invariant ? "invariant" : "property"}`,
				]),
		...(kind === "temporal" && model.properties.length !== 1
			? [
					`a temporal negative needs exactly one configured property, not ${model.properties.length}`,
				]
			: []),
		...(negative.original === negative.replacement
			? ["negative.replacement must differ from negative.original"]
			: []),
	];
}

function obligationProblems(proof: ChangeProof): readonly string[] {
	return proof.scope
		.filter((row) => !proof.domain.controls.criteria.includes(row.obligation))
		.map(
			(row) =>
				`scope row ${row.path} names obligation ${row.obligation}, which domain.controls.criteria does not list`,
		);
}

type Document<T> = {
	readonly value: T;
	readonly problems: readonly Problem[];
};

function openDocument<T>(
	text: string,
	name: string,
	keys: readonly string[],
	read: (fields: Fields) => T,
): Document<T> {
	const problems: Problem[] = [];
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		return {
			value: read(openFields([], {}, name, keys, true)),
			problems: [{ where: name, message: `${name} is not valid JSON` }],
		};
	}
	return {
		value: read(openFields(problems, parsed, name, keys, true)),
		problems,
	};
}

export function readDocument<T>(
	text: string,
	name: string,
	keys: readonly string[],
	read: (fields: Fields) => T,
): Result<T, string> {
	const { value, problems } = openDocument(text, name, keys, read);
	const [problem] = problems;
	return problem === undefined ? ok(value) : err(problem.message);
}

const PROOF_NAME = "the proof";
const PROOF_KEYS = [
	"version",
	"change",
	"base",
	"scope",
	"domain",
	"category",
	"abstraction",
	"model",
	"negative",
	"limits",
] as const;

const SECTIONS = [
	...PROOF_KEYS.filter((key) => key !== "scope"),
	"scope.path",
	"scope.obligation",
] as const;
export type Section = (typeof SECTIONS)[number];

export type ProofReading = {
	readonly proof: ChangeProof;
	readonly stops: readonly Rejection[];
	readonly broken: ReadonlySet<Section>;
};

function isBrokenBy(section: Section, where: string): boolean {
	if (where === PROOF_NAME) return true;
	const place = where.replace(/\[\d+\]/, "");
	return (
		place === section ||
		place.startsWith(`${section}.`) ||
		section.startsWith(`${place}.`)
	);
}

export type StopRow<Input extends string> = {
	readonly stage: Stage;
	readonly reads: readonly Input[];
	readonly check: () => readonly string[];
};

export function rowStops<Input extends string>(
	rows: readonly StopRow<Input>[],
	unread: ReadonlySet<Input>,
): readonly Rejection[] {
	return rows.flatMap(({ stage, reads, check }) =>
		reads.some((input) => unread.has(input))
			? []
			: check().map((message) => ({ stage, message })),
	);
}

export function readChangeProof(text: string): ProofReading {
	const { value: proof, problems } = openDocument(
		text,
		PROOF_NAME,
		PROOF_KEYS,
		readProof,
	);
	const broken = new Set(
		SECTIONS.filter((section) =>
			problems.some(({ where }) => isBrokenBy(section, where)),
		),
	);
	const { composition } = proof;
	const rows: readonly StopRow<Section>[] = [
		{
			stage: "domain",
			reads: ["domain"],
			check: () => domainProblems(proof),
		},
		{
			stage: "domain",
			reads: ["domain", "model"],
			check: () => invariantProblems(proof),
		},
		{
			stage: "category",
			reads: ["category"],
			check: () =>
				composition.kind === "category"
					? [
							...arrowProblems(composition.category),
							...lawProblems(composition.category),
						]
					: [],
		},
		{
			stage: "controls",
			reads: ["scope.path"],
			check: () =>
				repeated(
					"scope paths",
					proof.scope.map((row) => row.path),
				),
		},
		{
			stage: "controls",
			reads: ["scope.path", "scope.obligation", "domain"],
			check: () => obligationProblems(proof),
		},
		{
			stage: "model",
			reads: ["model", "negative"],
			check: () =>
				[proof.negative, ...proof.additionalNegatives].flatMap((control) =>
					modelProblems(proof.model, control),
				),
		},
	];
	return {
		proof,
		broken,
		stops: inReportOrder([
			...problems.map(
				({ message }): Rejection => ({ stage: "schema", message }),
			),
			...rowStops(rows, broken),
		]),
	};
}

export function parseChangeProof(text: string): Result<ChangeProof, Rejection> {
	const { proof, stops } = readChangeProof(text);
	const [stop] = stops;
	return stop === undefined ? ok(proof) : err(stop);
}
