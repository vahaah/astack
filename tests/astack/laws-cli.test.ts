import { afterAll, describe, expect, test } from "bun:test";
import {
	mkdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { command } from "../../src/astack/cli/commands/check/laws.ts";
import type { Io } from "../../src/astack/cli/io.ts";
import { git, scratchDir, writeFiles } from "./change-proof-fixture.ts";

const parent = scratchDir("astack-check-laws-");
afterAll(() => rmSync(parent, { recursive: true, force: true }));

const USAGE = [
	"export type Usage = { readonly requests: number };",
	"export const emptyUsage: Usage = { requests: 0 };",
	"export const addUsage = (a: Usage, b: Usage): Usage => ({",
	"	requests: a.requests + b.requests,",
	"});",
	"",
].join("\n");

const LAWS_TEST = [
	'import { expect, test } from "bun:test";',
	'import { addUsage, emptyUsage } from "../src/usage.ts";',
	"const all = [0, 1, 2, 5].map((requests) => ({ requests }));",
	'test("usage is associative", () => {',
	"	for (const a of all) for (const b of all) for (const c of all)",
	"		expect(addUsage(addUsage(a, b), c)).toEqual(addUsage(a, addUsage(b, c)));",
	"});",
	'test("empty usage is the identity", () => {',
	"	for (const a of all) {",
	"		expect(addUsage(emptyUsage, a)).toEqual(a);",
	"		expect(addUsage(a, emptyUsage)).toEqual(a);",
	"	}",
	"});",
	'test("usage has a law in its name only", () => {',
	"	expect(true).toBe(true);",
	"});",
	'// test("usage is only a comment")',
	"",
].join("\n");

const ASSOC = {
	test: "tests/usage.test.ts",
	name: "usage is associative",
	break: {
		from: "a.requests + b.requests",
		to: "a.requests - b.requests",
	},
};
const IDENTITY = {
	test: "tests/usage.test.ts",
	name: "empty usage is the identity",
	break: { from: "{ requests: 0 }", to: "{ requests: 1 }" },
};

function registry(rows: Readonly<Record<string, unknown>> = {}): string {
	return JSON.stringify({
		version: 1,
		instances: [
			{
				name: "UsageMonoid",
				structure: "Monoid",
				module: "src/usage.ts",
				operations: { "<>": "addUsage", mempty: "emptyUsage" },
				laws: { assoc: ASSOC, idLeft: IDENTITY, idRight: IDENTITY, ...rows },
			},
		],
		exempt: [],
	});
}

let made = 0;
function repo(files: Readonly<Record<string, string>>): string {
	const name = `repo-${++made}`;
	const root = join(parent, name);
	git(parent, "init", "-q", name);
	writeFiles(root, {
		"src/usage.ts": USAGE,
		"tests/usage.test.ts": LAWS_TEST,
		...files,
	});
	git(root, "add", "-A");
	git(root, "commit", "-q", "-m", "base");
	return root;
}

function run(root: string, ...args: readonly string[]) {
	const lines = { out: "", err: "" };
	const io: Io = {
		out: (text) => {
			lines.out += text;
		},
		err: (text) => {
			lines.err += text;
		},
		cwd: root,
		env: {},
		today: "2026-12-29",
		now: new Date(0),
		scriptPath: undefined,
	};
	return { code: command.run(args, io), ...lines };
}

const BLOCK = JSON.stringify({ laws: { enforce: "block" } });

describe("astack check laws", () => {
	test("[control:laws-hold] lawful code with tests that kill each planted bug gives no finding and leaves the tree alone", () => {
		const root = repo({ ".astack/laws.json": registry() });
		expect(run(root)).toEqual({
			code: 0,
			out: "laws: 1 instance, 3 laws, 0 findings\n",
			err: "",
		});
		expect(readFileSync(join(root, "src/usage.ts"), "utf8")).toBe(USAGE);
	});

	test.each([
		[
			"a test that passes with the planted bug",
			{ assoc: { ...ASSOC, name: "usage has a law in its name only" } },
			"vacuous",
		],
		[
			"a law that only a comment names",
			{ assoc: { ...ASSOC, name: "usage is only a comment" } },
			"empty",
		],
		[
			"a planted bug that stops the load",
			{ assoc: { ...ASSOC, break: { ...ASSOC.break, to: "a.requests +" } } },
			"crash",
		],
		[
			"a planted bug whose text is gone",
			{ assoc: { ...ASSOC, break: { from: "a * b", to: "a" } } },
			"break",
		],
	])(
		"[control:laws-vacuous] %s gives advice, and it stops a repo that blocks",
		(_name, rows, rule) => {
			const files = { ".astack/laws.json": registry(rows) };
			const advised = run(repo(files));
			expect(advised.code).toBe(0);
			expect(advised.out).toContain("advice: ");
			expect(advised.out).toContain(`: ${rule}: UsageMonoid assoc`);
			const blocked = run(repo({ ...files, ".astack/profile.json": BLOCK }));
			expect(blocked.code).toBe(1);
			expect(blocked.out).toContain("stop: ");
		},
	);

	test("[control:laws-broken-code] code that breaks a declared law is a finding", () => {
		const root = repo({
			".astack/laws.json": registry(),
			"src/usage.ts": USAGE.replace("a.requests + b", "a.requests - b"),
		});
		const { out } = run(root, "--block");
		expect(out).toContain("law: UsageMonoid assoc");
	});

	test("[control:laws-undeclared] a structure name with no instance is a finding, and an exemption with a reason clears it", () => {
		const files = { "src/cart.ts": "export const CartMonoid = {};\n" };
		expect(run(repo(files)).out).toContain(
			"advice: src/cart.ts:1: name: CartMonoid",
		);
		const exempt = JSON.stringify({
			version: 1,
			instances: [],
			exempt: [{ name: "CartMonoid", reason: "A vendor type." }],
		});
		expect(run(repo({ ...files, ".astack/laws.json": exempt })).out).toBe(
			"laws: 0 instances, 0 laws, 0 findings\n",
		);
	});

	test("[control:laws-links] a planted bug never follows a link out of the copy, so a dependency and an outside file stay as they are", () => {
		const outside = join(parent, "outside.ts");
		const text = "export const step = 1;\n";
		writeFileSync(outside, text);
		const through = (file: string) =>
			registry({
				assoc: {
					...ASSOC,
					break: { file, from: "step = 1", to: "step = 2" },
				},
			});
		const root = repo({
			".gitignore": "node_modules\n",
			".astack/laws.json": through("node_modules/kit/index.ts"),
		});
		const dependency = join(root, "node_modules/kit/index.ts");
		mkdirSync(join(root, "node_modules/kit"), { recursive: true });
		writeFileSync(dependency, text);
		expect(run(root).out).toContain(
			"node_modules/kit/index.ts: break: UsageMonoid assoc",
		);
		expect(readFileSync(dependency, "utf8")).toBe(text);

		const linked = repo({ ".astack/laws.json": through("src/link.ts") });
		symlinkSync(outside, join(linked, "src/link.ts"));
		git(linked, "add", "-A");
		expect(run(linked).out).toContain("src/link.ts: break: UsageMonoid assoc");
		expect(readFileSync(outside, "utf8")).toBe(text);
	});

	test("[control:laws-operation] an operation that the module does not declare is a finding", () => {
		const text = registry().replace('"addUsage"', '"plusUsage"');
		expect(run(repo({ ".astack/laws.json": text })).out).toContain(
			"src/usage.ts: operation: UsageMonoid maps <> to plusUsage",
		);
	});

	test("[control:lean-optional] without lean a proof is a skip line and never a pass, and a bad proof is a finding with lean", () => {
		const lean = { file: "formal/join.lean", theorem: "join_comm" };
		const files = {
			".astack/laws.json": registry({ assoc: { ...ASSOC, lean } }),
			"formal/join.lean": "theorem join_comm : 1 = 2 := by sorry\n",
		};
		const { code, out } = run(repo(files));
		expect(code).toBe(0);
		expect(out).toContain(
			Bun.which("lean") === null
				? "skip: formal/join.lean: lean is not on PATH, so nothing checked join_comm of UsageMonoid assoc"
				: "lean: UsageMonoid assoc: the proof of join_comm rests on sorryAx",
		);
	});

	test("[control:laws-usage] a bad registry, a bad profile value and a bad flag exit 2, and --structures prints each equation", () => {
		expect(run(repo({ ".astack/laws.json": "{" })).code).toBe(2);
		const profile = JSON.stringify({ laws: { enforce: "sometimes" } });
		expect(run(repo({ ".astack/profile.json": profile })).code).toBe(2);
		expect(run(parent, "--nope").code).toBe(2);
		expect(run(parent, "--structures").out).toContain(
			"assoc: (a <> b) <> c = a <> (b <> c)",
		);
	});
});
