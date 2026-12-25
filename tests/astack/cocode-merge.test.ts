import { describe, expect, test } from "bun:test";
import fc from "fast-check";
import { coCodeMergeCall } from "../../src/astack/pr/cocode-merge.ts";

const HEAD = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
const CALL = { number: 12, repository: "o/r", expectedHeadSha: HEAD };

describe("[control:sg-cocode-call] coCodeMergeCall", () => {
	test.each([undefined, "merge", "squash", "rebase"])(
		"a full call with the method %p gives the PR, the repo and the head",
		(method) => {
			const input = method === undefined ? CALL : { ...CALL, method };
			expect(coCodeMergeCall(input)).toEqual({
				ok: true,
				value: { number: 12, repo: "o/r", head: HEAD, stack: false },
			});
		},
	);

	test.each([true, false])("the call keeps stack %p", (stack) => {
		expect(coCodeMergeCall({ ...CALL, stack })).toEqual({
			ok: true,
			value: { number: 12, repo: "o/r", head: HEAD, stack },
		});
	});

	test.each([
		["no object", null, "no input object"],
		["a list", [CALL], "no input object"],
		["a text", JSON.stringify(CALL), "no input object"],
		["auto", { ...CALL, auto: false }, "Leave auto out"],
		["a text stack", { ...CALL, stack: "true" }, "in stack"],
		[
			"another machine",
			{ ...CALL, environmentId: "x" },
			"Leave environmentId out",
		],
		[
			"two keys",
			{ ...CALL, environmentId: "x", auto: true },
			"Leave auto, environmentId out",
		],
		["no number", { ...CALL, number: undefined }, "PR number"],
		["a text number", { ...CALL, number: "12" }, "PR number"],
		["zero", { ...CALL, number: 0 }, "PR number"],
		["a fraction", { ...CALL, number: 1.5 }, "PR number"],
		["no repo", { ...CALL, repository: undefined }, "owner/name"],
		["a link", { ...CALL, repository: "https://github.com/o/r" }, "owner/name"],
		["a flag", { ...CALL, repository: "--admin/x" }, "owner/name"],
		["a line break", { ...CALL, repository: "o/r\n" }, "owner/name"],
		["a short head", { ...CALL, expectedHeadSha: HEAD.slice(0, 7) }, "40"],
		["a branch head", { ...CALL, expectedHeadSha: "main" }, "40"],
		["an unknown method", { ...CALL, method: "fast-forward" }, "in method"],
	])("%s gives an error", (_, input, message) => {
		const call = coCodeMergeCall(input);
		expect(call.ok).toBe(false);
		expect(call.ok ? "" : call.error).toContain(message);
	});

	test("each unknown key gives an error", () => {
		const known = [
			"number",
			"repository",
			"expectedHeadSha",
			"method",
			"stack",
		];
		fc.assert(
			fc.property(
				fc.string({ minLength: 1 }).filter((key) => !known.includes(key)),
				fc.jsonValue(),
				(key, value) => {
					const input = { ...CALL };
					Object.defineProperty(input, key, { value, enumerable: true });
					expect(coCodeMergeCall(input).ok).toBe(false);
				},
			),
		);
	});
});
