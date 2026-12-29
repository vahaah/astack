import {
	CRITERION,
	type Fields,
	readDocument,
	SYMBOL,
} from "../change-proof/contract.ts";
import type { Result } from "../result.ts";
import { isRunner, type LawTest, type Runner, runnerFor } from "./runners.ts";
import {
	isStructure,
	lawsOf,
	operationsOf,
	STRUCTURE_NAMES,
	type StructureName,
} from "./structures.ts";

export const LAWS_PATH = ".astack/laws.json";

export type Break = {
	readonly file: string;
	readonly from: string;
	readonly to: string;
};

export type LeanProof = { readonly file: string; readonly theorem: string };

export type LawRow = {
	readonly law: string;
	readonly lean: LeanProof | undefined;
	readonly test: LawTest;
	readonly broken: Break;
};

export type Operation = { readonly math: string; readonly code: string };

export type Instance = {
	readonly name: string;
	readonly structure: StructureName;
	readonly module: string;
	readonly operations: readonly Operation[];
	readonly rows: readonly LawRow[];
};

export type Exemption = { readonly name: string; readonly reason: string };

export type Laws = {
	readonly instances: readonly Instance[];
	readonly exempt: readonly Exemption[];
};

const CODE_SYMBOL = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;

function readRunner(row: Fields, file: string): Runner {
	const named = row.value("runner");
	const runner = isRunner(named)
		? named
		: named === undefined
			? runnerFor(file)
			: undefined;
	if (runner === undefined)
		row.fail(
			"runner",
			"must name bun, vitest, pytest, cargo, go or swift for this test file",
		);
	return runner ?? "bun";
}

function readRow(row: Fields, law: string, module: string): LawRow {
	const file = row.path("test");
	const broken = row.object("break", ["file", "from", "to"], (fields) => ({
		file: fields.value("file") === undefined ? module : fields.path("file"),
		from: fields.text("from"),
		to: fields.string("to"),
	}));
	if (broken.from === broken.to)
		row.fail("break", "must change the text that it names");
	if (broken.file === file && file !== "")
		row.fail(
			"break",
			"must change the code, so its file must not be the test file",
		);
	return {
		law,
		lean:
			row.value("lean") === undefined
				? undefined
				: row.object("lean", ["file", "theorem"], (fields) => ({
						file: fields.path("file", ".lean"),
						theorem: fields.text("theorem", CODE_SYMBOL, "a Lean name"),
					})),
		test: { runner: readRunner(row, file), file, name: row.text("name") },
		broken,
	};
}

function readOperations(
	instance: Fields,
	structure: string,
): readonly Operation[] {
	const names = operationsOf(structure);
	return instance.object("operations", names, (fields) =>
		names.map((math) => ({
			math,
			code: fields.text(math, CODE_SYMBOL, "a symbol of the module"),
		})),
	);
}

function readRows(
	instance: Fields,
	structure: string,
	module: string,
): readonly LawRow[] {
	const laws = lawsOf(structure);
	return instance.object("laws", laws, (fields) => {
		const rows = laws.map((law) =>
			readRow(
				fields.child(fields.value(law), fields.at(law), [
					"test",
					"name",
					"runner",
					"break",
					"lean",
				]),
				law,
				module,
			),
		);
		for (const [at, { law, test }] of rows.entries()) {
			const other = rows
				.slice(0, at)
				.find(
					(row) => row.test.file === test.file && row.test.name === test.name,
				);
			if (other !== undefined && test.name !== "")
				fields.fail(
					law,
					`needs its own test, and ${other.law} has the same one`,
				);
		}
		return rows;
	});
}

function readInstance(instance: Fields): Instance {
	const [first = "Monoid", ...rest] = STRUCTURE_NAMES;
	const structure = instance.oneOf("structure", [first, ...rest]);
	const module = instance.path("module");
	const name = instance.text("name", SYMBOL, "an identifier");
	if (name !== "" && !name.endsWith(structure))
		instance.fail(
			"name",
			`must end in ${structure}, such as Usage${structure} for UsageMonoid`,
		);
	const declared = instance.value("structure");
	const known = typeof declared === "string" && isStructure(declared);
	return {
		name,
		structure,
		module,
		operations: known ? readOperations(instance, structure) : [],
		rows: known ? readRows(instance, structure, module) : [],
	};
}

export function parseLaws(text: string): Result<Laws, string> {
	return readDocument(
		text,
		LAWS_PATH,
		["version", "instances", "exempt"],
		(fields) => {
			if (fields.value("version") !== 1) fields.fail("version", "must be 1");
			const instances = fields.objects(
				"instances",
				0,
				["name", "structure", "module", "operations", "laws"],
				readInstance,
			);
			for (const [index, { name }] of instances.entries())
				if (instances.findIndex((other) => other.name === name) < index)
					fields.fail("instances", `holds the name ${name} twice`);
			return {
				instances,
				exempt: fields.objects("exempt", 0, ["name", "reason"], (row) => ({
					name: row.text("name", CRITERION, "an identifier"),
					reason: row.text("reason"),
				})),
			};
		},
	);
}
