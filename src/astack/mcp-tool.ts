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
	readonly fields: Fields;
	readonly body: string | undefined;
};

const LINEAR = /linear/i;
const NEW_VERBS = new Set(["save", "create", "post"]);
const UPDATE_VERBS = new Set(["update", "edit"]);

function writtenText(value: unknown): string | undefined {
	if (typeof value === "string") return value;
	if (!Array.isArray(value)) return undefined;
	const replaced = value
		.map(fieldsOf)
		.flatMap((op) =>
			op.type === "replace" && typeof op.value === "string" ? [op.value] : [],
		);
	return replaced.length > 0 ? replaced.join("\n\n") : undefined;
}

export function linearWrite(
	server: string,
	tool: string,
	input: unknown,
): LinearWrite | undefined {
	if (!LINEAR.test(server) && !LINEAR.test(tool)) return undefined;
	const words = toolWords(tool).filter((word) => word !== "linear");
	const verb = words[0] ?? "";
	const noun = words.at(-1);
	if (noun !== "issue" && noun !== "comment") return undefined;
	const updates = UPDATE_VERBS.has(verb);
	if (!updates && !NEW_VERBS.has(verb)) return undefined;
	const outer = fieldsOf(input);
	const fields = isFields(outer.input) ? outer.input : outer;
	return {
		noun,
		update: updates || (typeof fields.id === "string" && fields.id !== ""),
		fields,
		body:
			writtenText(fields.description) ??
			writtenText(fields.body) ??
			writtenText(fields.content),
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
