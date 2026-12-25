import { err, ok, type Result } from "../result.ts";

export type CoCodeMerge = {
	readonly number: number;
	readonly repo: string;
	readonly head: string;
	readonly stack: boolean;
};

const KEYS = new Set([
	"expectedHeadSha",
	"method",
	"number",
	"repository",
	"stack",
]);
const METHODS: readonly unknown[] = [undefined, "merge", "squash", "rebase"];
const SLUG = /^[A-Za-z0-9][\w.-]*\/[A-Za-z0-9_.][\w.-]*$/;
const FULL_SHA = /^[0-9a-f]{40}$/;

export function coCodeMergeCall(input: unknown): Result<CoCodeMerge, string> {
	if (typeof input !== "object" || input === null || Array.isArray(input))
		return err("The merge tool call has no input object.");
	const unknownKeys = Object.keys(input).filter((key) => !KEYS.has(key));
	if (unknownKeys.length > 0)
		return err(
			`Leave ${unknownKeys.sort().join(", ")} out of the merge tool call. astack examines one merge of one PR on this machine, with no automatic merge.`,
		);
	const number: unknown = Reflect.get(input, "number");
	const repo: unknown = Reflect.get(input, "repository");
	const head: unknown = Reflect.get(input, "expectedHeadSha");
	const stack: unknown = Reflect.get(input, "stack") ?? false;
	if (typeof number !== "number" || !Number.isSafeInteger(number) || number < 1)
		return err("Give the PR number in number.");
	if (typeof repo !== "string" || !SLUG.test(repo))
		return err("Give the repo in repository as owner/name.");
	if (typeof head !== "string" || !FULL_SHA.test(head))
		return err("Give the full 40-character PR head in expectedHeadSha.");
	if (!METHODS.includes(Reflect.get(input, "method")))
		return err("Give merge, squash or rebase in method.");
	if (typeof stack !== "boolean") return err("Give true or false in stack.");
	return ok({ number, repo, head, stack });
}
