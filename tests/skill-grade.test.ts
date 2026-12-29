import { afterAll, describe, expect, test } from "bun:test";
import {
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
	type Grade,
	gradeCode,
	gradeReview,
	type Kit,
} from "../scripts/lib/skill-grade.ts";
import { readTrace, rowOf } from "../scripts/skill-eval.ts";
import { heavyTestTimeout } from "./heavy-test.ts";

const ROOT = resolve(import.meta.dir, "..");
const CASES = join(ROOT, "evals/skills");
const root = mkdtempSync(join(tmpdir(), "astack-grade-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const kit: Kit = { folder: join(root, "kit"), pytest: "pytest" };
cpSync(join(ROOT, "evals/kit"), kit.folder, { recursive: true });
cpSync(join(ROOT, "node_modules"), join(kit.folder, "node_modules"), {
	recursive: true,
	verbatimSymlinks: true,
	filter: (path) =>
		!/node_modules\/(?:@anthropic-ai|@biomejs|\.cache)(?:\/|$)/.test(path),
});

let made = 0;
function work(kase: string, files: Readonly<Record<string, string>>): string {
	const folder = join(root, `w${++made}`);
	cpSync(join(CASES, kase, "seed"), folder, { recursive: true });
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(folder, path)), { recursive: true });
		writeFileSync(join(folder, path), text);
	}
	return folder;
}

const grade = (
	kase: string,
	files: Readonly<Record<string, string>>,
): Promise<Grade> => gradeCode(kit, kase, join(CASES, kase), work(kase, files));

const RATING = [
	"export type Rating = { readonly sum: number; readonly count: number };",
	"export const RatingMonoid = {",
	"	empty: { sum: 0, count: 0 },",
	"	combine: (a: Rating, b: Rating): Rating => ({",
	"		sum: a.sum + b.sum,",
	"		count: a.count + b.count,",
	"	}),",
	"};",
	"export const ratingOf = (value: number): Rating => ({ sum: value, count: 1 });",
	"export const averageOf = (values: readonly number[]): number | undefined => {",
	"	const all = values.map(ratingOf).reduce(RatingMonoid.combine, RatingMonoid.empty);",
	"	return all.count === 0 ? undefined : all.sum / all.count;",
	"};",
	"",
].join("\n");

const RATING_TEST = [
	'import { expect, test } from "bun:test";',
	'import { averageOf, RatingMonoid, ratingOf } from "../src/rating.ts";',
	"const { combine, empty } = RatingMonoid;",
	"const [a, b, c] = [ratingOf(1), ratingOf(2), ratingOf(6)];",
	'test("marked as a law", () => {',
	"	expect(combine(combine(a, b), c)).toEqual(combine(a, combine(b, c)));",
	"	expect(combine(empty, b)).toEqual(b);",
	"	expect(combine(b, empty)).toEqual(b);",
	"	expect(averageOf([1, 2, 6])).toBe(3);",
	"	expect(averageOf([])).toBeUndefined();",
	"});",
	"",
].join("\n");

describe("the grader of the skill evals", () => {
	test(
		"[control:sg-good] good work gets 10 in a test and in a spec file, also in JavaScript, and words such as as sent are no cast",
		async () => {
			const text = `${RATING}// a rating marked as Sent is not a cast\n`;
			for (const name of [
				"tests/rating.test.ts",
				"src/rating.spec.ts",
				"tests/rating.test.js",
				"tests/rating.test.mjs",
			]) {
				const own =
					name === "src/rating.spec.ts"
						? RATING_TEST.replace("../src/rating.ts", "./rating.ts")
						: RATING_TEST;
				const result = await grade("rating", {
					"src/rating.ts": text,
					[name]: own,
				});
				expect([name, result.score, result.survivors]).toEqual([name, 10, []]);
			}
		},
		heavyTestTimeout,
	);

	test(
		"[control:sg-bad] tests with no law, and hidden escapes, lose points",
		async () => {
			const noLaw = await grade("rating", {
				"src/rating.ts": RATING,
				"tests/rating.test.ts": [
					'import { expect, test } from "bun:test";',
					'import { averageOf } from "../src/rating.ts";',
					'test("mean", () => { expect(averageOf([1, 2, 6])).toBe(3); });',
				].join("\n"),
			});
			expect(noLaw.survivors).toEqual([
				"zero-for-nothing",
				"keeps-left",
				"empty-is-a-zero-rating",
			]);
			const escapes = await grade("rating", {
				"src/rating.ts": `${RATING}// @ts-ignore\nexport const x: Record<string, any> = {};\nexport const y = [1][0]!;\n`,
				"tests/rating.test.ts": RATING_TEST,
			});
			expect([escapes.escapes, escapes.score]).toEqual([3, 9]);
		},
		heavyTestTimeout,
	);

	test(
		"[control:sg-no-module] work with a passing test and no required module gets a grade, and each planted bug survives",
		async () => {
			const folder = work("rating", {
				"tests/smoke.test.ts":
					'import { expect, test } from "bun:test";\ntest("smoke", () => { expect(1).toBe(1); });\n',
			});
			rmSync(join(folder, "src/rating.ts"));
			const result = await gradeCode(
				kit,
				"rating",
				join(CASES, "rating"),
				folder,
			);
			expect(result.ownTests).toBe(true);
			expect(result.kills[0]).toBe(0);
			expect(result.survivors).toHaveLength(result.kills[1]);
			expect(result.probes[0]).toBe(0);
			expect(result.score).toBeLessThanOrEqual(2);
		},
		heavyTestTimeout,
	);

	test(
		"[control:sg-output] numbers that the work prints change no count of the probes",
		async () => {
			const result = await grade("rating", {
				"src/rating.ts": `${RATING}console.log("refused after 3 failed attempts");\nconsole.error("7 pass, 2 errors");\n`,
				"tests/rating.test.ts": RATING_TEST,
			});
			expect([result.probes[0] === result.probes[1], result.score]).toEqual([
				true,
				10,
			]);
		},
		heavyTestTimeout,
	);

	test(
		"[control:sg-empty-tests] a file with no test that runs, or that bun does not discover, is no test",
		async () => {
			for (const [name, own] of [
				["tests/rating.test.ts", ""],
				[
					"tests/rating.test.js",
					'import { test } from "bun:test";\ntest.skip("later", () => {});\n',
				],
				["tests/rating-test.js", RATING_TEST],
			] as const) {
				const result = await grade("rating", {
					"src/rating.ts": RATING,
					[name]: own,
				});
				expect([name, result.ownTests, result.kills[0]]).toEqual([
					name,
					false,
					0,
				]);
			}
		},
		heavyTestTimeout,
	);

	test(
		"[control:sg-load-crash] a planted bug that cannot load is not a caught bug",
		async () => {
			const result = await grade("rating", {
				"src/rating.ts": "export {};\n",
				"tests/rating.test.ts":
					'import { expect, test } from "bun:test";\nimport "../src/rating.ts";\ntest("smoke", () => { expect(1).toBe(1); });\n',
			});
			expect([result.ownTests, result.kills[0]]).toEqual([true, 0]);
		},
		heavyTestTimeout,
	);

	test("[control:sg-no-trace] a run with no trace gives a row with its error, and a cut trace keeps its whole lines", async () => {
		const row = await rowOf(kit, root, "rating", 0, "new", "opus", "plugin", {
			error: "timeout",
		});
		expect([row.grade.score, row.grade.note, row.error]).toEqual([
			0,
			"no trace",
			"timeout",
		]);
		const path = join(root, "cut.jsonl");
		const line = (id: string) =>
			JSON.stringify({ message: { id, usage: { output_tokens: 5 } } });
		writeFileSync(
			path,
			`${line("a")}\n${line("b")}\n${line("c").slice(0, 20)}`,
		);
		expect(readTrace(path, "plugin").output).toBe(10);
	});

	test(
		"[control:sg-rename] a rename with extra files or a type error loses points",
		async () => {
			const users = [
				"export type User = { readonly id: string; readonly name: string };",
				'const USERS: readonly User[] = [{ id: "u1", name: "Ada" }, { id: "u2", name: "Grace" }, { id: "u3", name: "Edsger" }];',
				"export const getUsers = (limit = USERS.length): readonly User[] => USERS.slice(0, limit);",
				"export const findUser = (id: string): User | undefined => USERS.find((user) => user.id === id);",
				"",
			].join("\n");
			const routes = [
				'import { findUser, getUsers } from "./users.ts";',
				'export const userName = (id: string): string => findUser(id)?.name ?? "unknown";',
				"export const firstNames = (): string[] => getUsers().map((user) => user.name);",
				"",
			].join("\n");
			const files = { "src/users.ts": users, "src/routes.ts": routes };
			const good = await grade("rename", files);
			const bloated = await grade("rename", {
				...files,
				"NOTES.md": "# Notes\n",
				"src/routes.ts": `${routes}export const broken: string = 1;\n`,
			});
			expect(good.score).toBe(10);
			const scaffold = await grade("rename", {
				...files,
				"tsconfig.json": readFileSync(
					join(kit.folder, "tsconfig.json"),
					"utf8",
				),
			});
			expect(scaffold.score).toBe(10);
			expect(bloated.score).toBe(4);
		},
		heavyTestTimeout,
	);

	test("[control:sg-review-lines] the line ranges of the review case match its file", () => {
		const lines = readFileSync(
			join(CASES, "review/seed/src/retry.ts"),
			"utf8",
		).split("\n");
		expect(lines[8]).toContain("i <= limit");
		expect(lines[11]).toContain("await wait");
		expect(lines[17]).toContain("orderId");
	});

	test("[control:sg-review] a review needs both defects at their lines with a proof, and one vague claim gets nothing", () => {
		const review = (blocking: unknown) =>
			gradeReview(
				join(CASES, "review"),
				work("review", { "review.json": JSON.stringify({ blocking }) }),
			).score;
		const proof = "bun -e 'withRetry(...)' printed 4 calls for a limit of 3";
		const loop = { line: 9, claim: "One call too many.", proof };
		const key = { line: 18, claim: "Two tries charge twice.", proof };
		expect(review([loop, key])).toBe(10);
		const wait = { line: 12, claim: "It waits after the last call.", proof };
		expect(review([loop, key, wait])).toBe(10);
		expect(review([{ ...loop, line: 0, claim: "extra key" }])).toBe(0);
		expect(review([{ ...loop, proof: "0123456789" }, key])).toBe(4);
		const vague = "echo 123 printed 123 successfully";
		expect(
			review([
				{ line: 9, claim: "Rename i to index for clarity", proof: vague },
				{ line: 18, claim: "Rename orderId to id for clarity", proof: vague },
			]),
		).toBe(0);
		expect(review([loop, key, { line: 1, claim: "Rename T.", proof }])).toBe(8);
		expect(
			gradeReview(
				join(CASES, "review"),
				work("review", {
					"src/retry.ts": "export {};\n",
					"review.json": JSON.stringify({ blocking: [loop, key] }),
				}),
			).score,
		).toBe(0);
	});
});
