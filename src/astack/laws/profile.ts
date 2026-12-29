import { err, ok, type Result } from "../result.ts";

export type Enforce = "advise" | "block";

export function parseEnforce(section: unknown): Result<Enforce, string> {
	if (section === undefined) return ok("advise");
	const value: unknown =
		typeof section === "object" && section !== null
			? Reflect.get(section, "enforce")
			: section;
	return value === "advise" || value === "block"
		? ok(value)
		: err('laws.enforce must be "advise" or "block"');
}
