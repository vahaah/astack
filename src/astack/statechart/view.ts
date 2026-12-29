import { type Fields, readDocument } from "../change-proof/contract.ts";
import type { Result } from "../result.ts";

export type Words = Readonly<Record<string, string>>;

export type View = {
	readonly by: readonly string[];
	readonly states: Words;
	readonly actions: Words;
	readonly hide: readonly string[];
};

function words(fields: Fields, key: string): Words {
	const value = fields.value(key);
	if (value === undefined) return {};
	const entries =
		typeof value === "object" && value !== null && !Array.isArray(value)
			? Object.entries(value)
			: undefined;
	if (entries === undefined) {
		fields.fail(key, "must be an object of texts");
		return {};
	}
	return Object.fromEntries(
		entries.map(([name, text]: [string, unknown]) => {
			if (typeof text === "string" && text.trim() !== "") return [name, text];
			fields.fail(key, `must give a text for ${name}`);
			return [name, name];
		}),
	);
}

export function parseView(text: string, path: string): Result<View, string> {
	return readDocument(
		text,
		path,
		["by", "states", "actions", "hide"],
		(fields) => ({
			by: fields.texts("by", 1),
			states: words(fields, "states"),
			actions: words(fields, "actions"),
			hide: fields.value("hide") === undefined ? [] : fields.texts("hide", 0),
		}),
	);
}
