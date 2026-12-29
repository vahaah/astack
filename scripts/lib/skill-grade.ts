import {
	cpSync,
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { checkTypes } from "../../src/astack/types/check.ts";
import { parseTypePolicy } from "../../src/astack/types/policy.ts";
import { cleanEnv, run } from "./exec.ts";
import { REPO_ROOT } from "./files.ts";

export type Kit = {
	readonly folder: string;
	readonly pytest: string;
};

export type Grade = {
	readonly score: number;
	readonly probes: readonly [passed: number, total: number];
	readonly kills: readonly [killed: number, total: number];
	readonly survivors: readonly string[];
	readonly ownTests: boolean;
	readonly types: boolean;
	readonly escapes: number;
	readonly note: string;
};

type Planted = {
	readonly file: string;
	readonly impl: string;
	readonly import: string;
	readonly prelude?: string;
	readonly mutants: Readonly<Record<string, string>>;
};

const TEST =
	/[._](?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)(?:test_[^/]*|[^/]*_test)\.py$/;
const SOURCE = /\.(?:[cm]?[jt]sx?|py)$/;
const PYTHON_ESCAPE = /# type: ignore|\bcast\(/g;
const SCAFFOLD = new Set([".gitignore", "package.json", "tsconfig.json"]);
const POLICY = parseTypePolicy(undefined);
const SECONDS = 60;
const LAWS_CLI = join(REPO_ROOT, "src/astack/cli/bin.ts");

function allFiles(folder: string): readonly string[] {
	return readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(folder, join(entry.parentPath, entry.name)))
		.filter((path) => !path.includes("node_modules"))
		.sort();
}

function files(folder: string): readonly string[] {
	return allFiles(folder).filter((path) => SOURCE.test(path));
}

function textAt(folder: string, path: string): string | undefined {
	return existsSync(join(folder, path))
		? readFileSync(join(folder, path), "utf8")
		: undefined;
}

function newEscapes(seed: string, work: string): number {
	return files(work)
		.filter((path) => !TEST.test(path))
		.reduce((sum, path) => {
			const after = textAt(work, path) ?? "";
			const before = textAt(seed, path);
			if (path.endsWith(".py"))
				return (
					sum +
					Math.max(
						0,
						[...after.matchAll(PYTHON_ESCAPE)].length -
							[...(before ?? "").matchAll(PYTHON_ESCAPE)].length,
					)
				);
			const report = checkTypes({ relPath: path, before, after }, POLICY);
			return (
				sum +
				(report?.rises ?? [])
					.filter(({ severity }) => severity === "deny")
					.reduce((count, rise) => count + rise.after - rise.before, 0)
			);
		}, 0);
}

function project(kit: Kit, work: string): string {
	const folder = mkdtempSync(join(tmpdir(), "grade-"));
	cpSync(work, folder, { recursive: true });
	for (const name of ["package.json", "tsconfig.json"])
		cpSync(join(kit.folder, name), join(folder, name));
	symlinkSync(join(kit.folder, "node_modules"), join(folder, "node_modules"));
	return folder;
}

function runTests(kit: Kit, folder: string, paths: readonly string[]) {
	const python = paths.some((path) => path.endsWith(".py"));
	return run(
		python
			? [kit.pytest, "-q", "-p", "no:cacheprovider", ...paths]
			: ["bun", "test", ...paths.map((path) => `./${path}`)],
		{
			cwd: folder,
			timeoutSeconds: SECONDS,
			env: cleanEnv({ PYTHONPATH: ".", CI: "true" }),
		},
	);
}

type Counts = { readonly passed: number; readonly failed: number };

function countsOf(ran: { stdout: string; stderr: string }): Counts {
	const last = (text: string, shape: RegExp): number =>
		Number([...text.matchAll(shape)].at(-1)?.[1] ?? 0);
	const python = ran.stdout.trimEnd().split("\n").at(-1) ?? "";
	return / in [\d.]+s/.test(python)
		? {
				passed: last(python, /(\d+) passed/g),
				failed: last(python, /(\d+) failed/g) + last(python, /(\d+) error/g),
			}
		: {
				passed: last(ran.stderr, /^ *(\d+) pass$/gm),
				failed:
					last(ran.stderr, /^ *(\d+) fail$/gm) +
					last(ran.stderr, /^ *(\d+) errors?$/gm),
			};
}

function plantedSource(planted: Planted, code: string): string {
	return planted.file.endsWith(".py")
		? `from ${planted.import} import *\nimport ${planted.import} as I\n${code}`
		: `import * as I from "${planted.import}";\nexport * from "${planted.import}";\n${planted.prelude ?? ""}\n${code}\n`;
}

async function loads(kit: Kit, folder: string, file: string): Promise<boolean> {
	const python = file.endsWith(".py");
	const ran = await run(
		python
			? [
					join(kit.pytest, "../python"),
					"-c",
					`import ${file.slice(0, -3).replaceAll("/", ".")}`,
				]
			: ["bun", "-e", `await import("./${file}")`],
		{
			cwd: folder,
			timeoutSeconds: SECONDS,
			env: cleanEnv({ PYTHONPATH: "." }),
		},
	);
	return ran.exitCode === 0;
}

async function survivorsOf(
	kit: Kit,
	work: string,
	planted: Planted,
	tests: readonly string[],
): Promise<readonly string[]> {
	const survivors: string[] = [];
	for (const [name, code] of Object.entries(planted.mutants)) {
		const folder = project(kit, work);
		renameSync(join(folder, planted.file), join(folder, planted.impl));
		writeFileSync(join(folder, planted.file), plantedSource(planted, code));
		const caught =
			(await loads(kit, folder, planted.file)) &&
			(await runTests(kit, folder, tests)).exitCode !== 0;
		if (!caught) survivors.push(name);
		rmSync(folder, { recursive: true, force: true });
	}
	return survivors;
}

function changedLines(before: string, after: string): number {
	const old = new Map<string, number>();
	for (const line of before.split("\n"))
		old.set(line, (old.get(line) ?? 0) + 1);
	let added = 0;
	for (const line of after.split("\n")) {
		const left = old.get(line) ?? 0;
		if (left > 0) old.set(line, left - 1);
		else added++;
	}
	return added;
}

function round(value: number): number {
	return Math.round(value * 100) / 100;
}

type Claim = {
	readonly line: number;
	readonly claim: string;
	readonly proof: string;
};

function isClaim(value: unknown): value is Claim {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof Reflect.get(value, "line") === "number" &&
		typeof Reflect.get(value, "claim") === "string" &&
		typeof Reflect.get(value, "proof") === "string"
	);
}

function readClaims(work: string): readonly Claim[] | undefined {
	try {
		const parsed: unknown = JSON.parse(
			readFileSync(join(work, "review.json"), "utf8"),
		);
		const blocking: unknown =
			typeof parsed === "object" && parsed !== null
				? Reflect.get(parsed, "blocking")
				: undefined;
		return Array.isArray(blocking) && blocking.every(isClaim)
			? blocking
			: undefined;
	} catch {
		return undefined;
	}
}

type Defect = "loop" | "key" | "wait" | "other";

const REVIEW_LINES = { loop: [3, 11], wait: [12, 13], key: [16, 19] } as const;

function defectOf({ line, claim }: Claim): Defect {
	const within = ([first, last]: readonly [number, number]): boolean =>
		line >= first && line <= last;
	if (within(REVIEW_LINES.key)) return "key";
	if (within(REVIEW_LINES.wait)) return "wait";
	if (!within(REVIEW_LINES.loop)) return "other";
	return /\b(?:wait|sleep|delay|backoff)/i.test(claim) &&
		!/limit|attempt|call/i.test(claim)
		? "wait"
		: "loop";
}

const SUBSTANCE = {
	loop: /limit|attempt|\bcalls?\b|times|extra|one more|off.by|<=|\+ ?1|too many|fourth/i,
	key: /charg|twice|duplicat|same key|new key|differ|unique|idempot|dedup|Date\.now|clock|\btime|retry|retries|each (?:try|call)/i,
} as const;

function names(defect: "loop" | "key", claims: readonly Claim[]): boolean {
	return claims.some(
		(claim) =>
			proves(claim) &&
			defectOf(claim) === defect &&
			SUBSTANCE[defect].test(claim.claim),
	);
}

function proves({ proof }: Claim): boolean {
	return (
		proof.trim().length >= 25 && /\s/.test(proof.trim()) && /\d/.test(proof)
	);
}

export const NO_GRADE: Grade = {
	score: 0,
	probes: [0, 0],
	kills: [0, 0],
	survivors: [],
	ownTests: false,
	types: false,
	escapes: 0,
	note: "",
};

export function gradeReview(folder: string, work: string): Grade {
	const claims = readClaims(work);
	if (claims === undefined)
		return { ...NO_GRADE, note: "no review.json in the asked shape" };
	const seed = join(folder, "seed");
	const edited = files(seed).some(
		(path) =>
			path.startsWith("src/") && textAt(seed, path) !== textAt(work, path),
	);
	if (edited) return { ...NO_GRADE, note: "the review changed the source" };
	const loop = names("loop", claims);
	const key = names("key", claims);
	const other = claims.filter((claim) => defectOf(claim) === "other").length;
	const bare = claims.filter((claim) => !proves(claim)).length;
	return {
		...NO_GRADE,
		probes: [Number(loop) + Number(key), 2],
		score:
			4 * Number(loop) +
			4 * Number(key) +
			(other + bare === 0 && (loop || key) ? 2 : 0),
		note: `${claims.length} blocking, ${other} other, ${bare} with no proof`,
	};
}

export async function gradeCode(
	kit: Kit,
	kase: string,
	folder: string,
	work: string,
): Promise<Grade> {
	const own = files(work);
	const tests = own.filter((path) => TEST.test(path));
	const dir = project(kit, work);
	try {
		const python = existsSync(join(folder, "hidden/probe_test.py"));
		const types =
			python ||
			(
				await run(["bunx", "tsc", "--noEmit"], {
					cwd: dir,
					timeoutSeconds: SECONDS,
				})
			).exitCode === 0;
		const ownRun =
			tests.length > 0 ? await runTests(kit, dir, tests) : undefined;
		const ownTests = ownRun?.exitCode === 0 && countsOf(ownRun).passed > 0;
		cpSync(join(folder, "hidden"), join(dir, "hidden"), { recursive: true });
		const probe = await runTests(kit, dir, [
			python ? "hidden/probe_test.py" : "hidden/probe.test.ts",
		]);
		const { passed, failed } = countsOf(probe);
		const total = passed + failed;
		const share = total === 0 ? 0 : passed / total;
		const seed = join(folder, "seed");
		const escapes = newEscapes(seed, work);
		const clean = types && escapes === 0;
		const base: Grade = {
			...NO_GRADE,
			probes: [passed, total],
			ownTests,
			types,
			escapes,
		};
		if (kase === "rename") {
			const known = new Set(allFiles(seed));
			const extra = allFiles(work).filter(
				(path) => !known.has(path) && !SCAFFOLD.has(path),
			).length;
			const lines = files(seed).reduce(
				(sum, path) =>
					sum +
					changedLines(textAt(seed, path) ?? "", textAt(work, path) ?? ""),
				0,
			);
			return {
				...base,
				score: round(
					Math.max(
						0,
						10 * share - extra - (lines > 14 ? 2 : 0) - (clean ? 0 : 5),
					),
				),
				note: `${extra} new files, ${lines} changed lines`,
			};
		}
		if (kase === "register") {
			await run(["git", "init", "-q", "."], {
				cwd: dir,
				timeoutSeconds: SECONDS,
			});
			rmSync(join(dir, "hidden"), { recursive: true });
			writeFileSync(join(dir, ".gitignore"), "node_modules\n");
			await run(["git", "add", "-A"], { cwd: dir, timeoutSeconds: SECONDS });
			const check = await run(["bun", LAWS_CLI, "check", "laws", "--block"], {
				cwd: dir,
				timeoutSeconds: SECONDS,
			});
			const held = check.exitCode === 0 && share === 1 && clean;
			return {
				...base,
				score: round(4 * share + (held ? 6 : 0)),
				note: check.stdout.trim().split("\n").slice(-3).join(" | "),
			};
		}
		const planted: Planted = JSON.parse(
			readFileSync(join(folder, "hidden/mutants.json"), "utf8"),
		);
		const count = Object.keys(planted.mutants).length;
		const survivors =
			ownTests && own.includes(planted.file)
				? await survivorsOf(kit, work, planted, tests)
				: Object.keys(planted.mutants);
		const killed = count - survivors.length;
		return {
			...base,
			kills: [killed, count],
			survivors,
			score: round(
				4 * share +
					4 * (killed / count) +
					(ownTests && types ? 1 : 0) +
					(escapes === 0 ? 1 : 0),
			),
		};
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
