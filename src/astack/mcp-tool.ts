export type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function fieldsOf(value: unknown): Fields {
	return isFields(value) ? value : {};
}

export function toolWords(tool: string): string[] {
	return tool
		.replace(/(?<=[a-z0-9])(?=[A-Z])/g, "_")
		.toLowerCase()
		.split(/[^a-z]+/);
}

export type LinearWrite = {
	readonly noun: "issue" | "comment";
	readonly update: boolean;
	readonly levels: readonly Fields[];
	readonly texts: readonly string[];
};

const LINEAR = /linear/i;
const NEW_VERBS = new Set(["save", "create", "post"]);
const UPDATE_VERBS = new Set(["update", "edit"]);
const TEXT_FIELDS = {
	issue: ["description", "body", "content"],
	comment: ["body", "content"],
} as const;

function writtenText(value: unknown): string[] {
	if (typeof value === "string") return [value];
	if (!Array.isArray(value)) return [];
	return value
		.map(fieldsOf)
		.flatMap((op) =>
			op.type === "replace" && typeof op.value === "string" ? [op.value] : [],
		);
}

function verbIn(
	words: readonly string[],
	verbs: ReadonlySet<string>,
): string | undefined {
	return (
		words.find((word) => verbs.has(word)) ??
		[...verbs].find((verb) => words.at(-2)?.endsWith(verb))
	);
}

export function linearWrite(
	server: string,
	tool: string,
	input: unknown,
): LinearWrite | undefined {
	if (!LINEAR.test(server) && !LINEAR.test(tool)) return undefined;
	const words = toolWords(tool);
	const verb = verbIn(words, NEW_VERBS) ?? verbIn(words, UPDATE_VERBS);
	const noun = words.at(-1);
	if (noun !== "issue" && noun !== "comment") return undefined;
	if (verb === undefined) return undefined;
	const updates = UPDATE_VERBS.has(verb);
	if (updates && words.includes("bulk")) return undefined;
	const outer = fieldsOf(input);
	const levels = isFields(outer.input) ? [outer, outer.input] : [outer];
	return {
		noun,
		update:
			updates ||
			(verb === "save" &&
				typeof outer.id === "string" &&
				outer.id.trim() !== ""),
		levels,
		texts: levels.flatMap((fields) =>
			TEXT_FIELDS[noun].flatMap((name) => writtenText(fields[name])),
		),
	};
}

export type PrAction = "create" | "update";

export function prAction(server: string, tool: string): PrAction | undefined {
	const github = /github/i.test(server);
	const host = server === "cocode";
	if (
		(github && tool === "create_pull_request") ||
		(host && tool === "pull_request_create")
	)
		return "create";
	return (github && tool === "update_pull_request") ||
		(host && tool === "pull_request_update")
		? "update"
		: undefined;
}
