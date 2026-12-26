import { err, ok, type Result } from "./result.ts";

const GROUPS = ["ste", "types", "comments", "workflow"] as const;
export type HookGroup = (typeof GROUPS)[number];
export type HookPolicy = Readonly<Record<HookGroup, boolean>>;
export type HookConfig = Partial<HookPolicy> & {
	readonly profile?: "strict" | "minimal";
};

export function parseHookConfig(
	value: unknown,
): Result<HookConfig | undefined, readonly string[]> {
	if (value === undefined) return ok(undefined);
	if (typeof value !== "object" || value === null || Array.isArray(value))
		return err(["hooks must be an object"]);
	const profile: unknown = Reflect.get(value, "profile");
	const problems = Object.keys(value)
		.filter(
			(key) => key !== "profile" && !GROUPS.some((group) => group === key),
		)
		.map((key) => `hooks.${key} is not a known key`);
	if (profile !== undefined && profile !== "strict" && profile !== "minimal")
		problems.push('hooks.profile must be "strict" or "minimal"');
	const flags: Partial<Record<HookGroup, boolean>> = {};
	for (const key of GROUPS) {
		const flag: unknown = Reflect.get(value, key);
		if (typeof flag === "boolean") flags[key] = flag;
		else if (flag !== undefined)
			problems.push(`hooks.${key} must be true or false`);
	}
	return problems.length > 0
		? err(problems)
		: ok(
				profile === "strict" || profile === "minimal"
					? { profile, ...flags }
					: flags,
			);
}

export function hookPolicy(value: unknown): HookPolicy {
	const parsed = parseHookConfig(value);
	const config = parsed.ok ? parsed.value : undefined;
	const strict = config?.profile === "strict";
	return {
		ste: config?.ste ?? strict,
		types: config?.types ?? strict,
		comments: config?.comments ?? strict,
		workflow: config?.workflow ?? (strict || config?.profile === "minimal"),
	};
}
