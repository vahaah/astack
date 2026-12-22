import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Context, Verdict } from "../../src/astack/hook/events.ts";
import { handler } from "../../src/astack/hook/handlers/pr-body.ts";
import { processPorts } from "../../src/astack/ports.ts";

const HEADINGS =
	"## Why\nA reason.\n\n## What changes\nA change.\n\n## Verification\nTests.\n\n## Risk and rollback\nRevert.";

let root = "";
let strict = "";
let loose = "";

function repo(dir: string, profile: unknown): void {
	mkdirSync(join(dir, ".astack"), { recursive: true });
	spawnSync("git", ["init", "-q"], { cwd: dir });
	writeFileSync(join(dir, ".astack/profile.json"), JSON.stringify(profile));
}

beforeAll(() => {
	root = mkdtempSync(join(tmpdir(), "astack-pr-body-"));
	strict = join(root, "strict");
	loose = join(root, "loose");
	repo(strict, { tracker: { kind: "linear", requirePartOf: true } });
	repo(loose, { tracker: { kind: "linear", requirePartOf: false } });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

function run(command: string, cwd: string): Verdict {
	const context: Context = {
		tool: "claude-code",
		event: "PreToolUse",
		cwd,
		projectDir: undefined,
		env: {},
		today: "2026-10-16",
		ports: processPorts(),
	};
	return handler.run({ kind: "shell", command, cwd }, context);
}

function create(body: string, cwd: string, extra = ""): Verdict {
	return run(`gh pr create --title t ${extra}--body '${body}'`, cwd);
}

function reason(verdict: Verdict): string {
	return verdict.kind === "deny" ? verdict.reason : "";
}

describe("the Part of line", () => {
	test("a repo that sets requirePartOf denies a body without it", () => {
		const verdict = create(HEADINGS, strict);
		expect(verdict.kind).toBe("deny");
		expect(reason(verdict)).toContain("astack blocked gh pr create:");
		expect(reason(verdict)).toContain('must be "Part of <key>"');
	});

	test("one line can name several tickets", () => {
		expect(create(`Part of ABC-327, ABC-331\n\n${HEADINGS}`, strict)).toEqual({
			kind: "allow",
		});
	});

	test("a repo that does not set requirePartOf needs no Part of line", () => {
		expect(create(HEADINGS, loose)).toEqual({ kind: "allow" });
	});

	test("a PR for another repo skips the Part of line of this repo", () => {
		expect(create(HEADINGS, strict, "--repo o/r ")).toEqual({ kind: "allow" });
	});
});

describe("closing words", () => {
	test("a closing word before a key is denied in every repo", () => {
		const verdict = create(`Closes ABC-12\n\n${HEADINGS}`, loose);
		expect(reason(verdict)).toContain('Body line 1 has "Closes ABC-12"');
	});

	test("a closing word with no key passes", () => {
		expect(
			create(`Closes the open defect ledger.\n\n${HEADINGS}`, loose),
		).toEqual({ kind: "allow" });
	});

	test("gh pr edit is checked for its body and its title", () => {
		expect(reason(run("gh pr edit 12 --body 'Fixes #3'", loose))).toContain(
			"astack blocked gh pr edit:",
		);
		expect(
			reason(run("gh pr edit 12 --title 'fix: closes #3'", loose)),
		).toContain('The title has "closes #3"');
		expect(run("gh pr edit 12 --add-label x", loose)).toEqual({
			kind: "allow",
		});
	});

	test("missing headings and a closing word give one deny with both", () => {
		const text = reason(create("Fixes #4", loose));
		expect(text).toContain("the body is missing Why");
		expect(text).toContain('Body line 1 has "Fixes #4"');
	});
});

describe("the MCP PR tools of GitHub and the host", () => {
	function mcp(
		tool: string,
		input: unknown,
		cwd: string,
		server = "plugin_github_github",
	): Verdict {
		const context: Context = {
			tool: "claude-code",
			event: "PreToolUse",
			cwd,
			projectDir: cwd,
			env: {},
			today: "2026-10-16",
			ports: processPorts(),
		};
		return handler.run({ kind: "mcp", server, tool, input }, context);
	}

	test("create_pull_request gets the link and heading rules of the repo", () => {
		spawnSync(
			"git",
			["remote", "add", "origin", "git@github.com:acme/shop.git"],
			{
				cwd: strict,
			},
		);
		const verdict = mcp(
			"create_pull_request",
			{
				owner: "acme",
				repo: "shop",
				title: "Speed up the page",
				body: "## Why\n\nThe page is slow. Closes ABC-12.",
			},
			strict,
		);
		expect(verdict.kind).toBe("deny");
		expect(reason(verdict)).toContain('must be "Part of <key>"');
		expect(reason(verdict)).toContain('"Closes ABC-12"');
		expect(reason(verdict)).toContain("is missing");
	});

	test("update_pull_request denies a closing word, and another repo only gets heading advice", () => {
		expect(
			reason(
				mcp(
					"update_pull_request",
					{ owner: "acme", repo: "shop", pullNumber: 3, body: "Fixes #40" },
					strict,
				),
			),
		).toContain('"Fixes #40"');
		const foreign = mcp(
			"create_pull_request",
			{ owner: "other", repo: "lib", title: "Add a flag", body: "Part of X-1" },
			strict,
		);
		expect(foreign.kind).toBe("note");
	});

	test("[control:host-pr-body] the host create gets the link and heading rules of the repo, and a complete body passes", () => {
		const create = (body: string) =>
			mcp(
				"pull_request_create",
				{ title: "Speed up the page", body, base: "main", draft: true },
				strict,
				"cocode",
			);
		const text = reason(create("## Why\n\nThe page is slow. Closes ABC-12."));
		expect(text).toContain('must be "Part of <key>"');
		expect(text).toContain('"Closes ABC-12"');
		expect(text).toContain("is missing");
		expect(create(`Part of ABC-12\n\n${HEADINGS}`)).toEqual({ kind: "allow" });
	});

	test("the host update denies a closing word, needs no headings and skips the Part of line for another repo", () => {
		const update = (input: object) =>
			mcp("pull_request_update", { number: 12, ...input }, strict, "cocode");
		expect(reason(update({ body: "Fixes #40" }))).toContain('"Fixes #40"');
		expect(update({ body: "Part of ABC-12\n\nA note." })).toEqual({
			kind: "allow",
		});
		expect(update({ body: "A note.", repository: "o/r" })).toEqual({
			kind: "allow",
		});
		expect(update({ ready: true })).toEqual({ kind: "allow" });
	});

	test.each([
		["create_pull_request", "github"],
		["update_pull_request", "github"],
		["pull_request_create", "cocode"],
	])(
		"[control:repository-field] a repository field does not lift the Part of rule of %s on %s",
		(tool, server) => {
			expect(
				reason(
					mcp(
						tool,
						{ title: "Speed up the page", body: HEADINGS, repository: "o/r" },
						strict,
						server,
					),
				),
			).toContain('must be "Part of <key>"');
		},
	);

	test.each([" ", "widget"])(
		"the host update reads %p as no other repo",
		(repository) => {
			const text = reason(
				mcp(
					"pull_request_update",
					{ number: 12, body: "A note.", repository },
					strict,
					"cocode",
				),
			);
			expect(text).toContain('must be "Part of <key>"');
		},
	);

	test("a repository value with 200,000 slashes gives a verdict in less than 1 s", () => {
		const started = performance.now();
		mcp(
			"pull_request_update",
			{ body: "A note.", repository: `o/r${"/".repeat(200_000)}x` },
			strict,
			"cocode",
		);
		expect(performance.now() - started).toBeLessThan(1000);
	});

	test("the same tool name on another server gets no check", () => {
		expect(
			mcp("pull_request_create", { title: "t", body: "x" }, strict, "other"),
		).toEqual({ kind: "allow" });
	});
});

describe("a --repo that names origin", () => {
	test.each([
		["acme/widget", "origin", "deny"],
		["Acme/Widget", "origin", "deny"],
		["github.com/acme/widget", "origin", "deny"],
		["https://github.com/Acme/widget.git", "origin", "deny"],
		["other/lib", "origin", "note"],
		["acme/widget", "none", "note"],
	] as const)(
		"[control:repo-origin] gh pr create --repo %s in a repo with %s origin gives a %s for a heading gap",
		(named, origin, kind) => {
			const dir = mkdtempSync(join(root, "origin-"));
			repo(dir, {});
			if (origin === "origin")
				spawnSync(
					"git",
					["remote", "add", "origin", "git@github.com:acme/widget.git"],
					{ cwd: dir },
				);
			expect(create("No headings.", dir, `--repo ${named} `).kind).toBe(kind);
		},
	);
});

describe("a body file that the hook cannot read as the command leaves it", () => {
	const GH = "gh pr create --title t --body-file body.md";
	test.each([
		`python3 - <<'EOF'\nopen("body.md", "w").write("x")\nEOF\n${GH}`,
		`sed -i 's/a/b/' body.md\n${GH}`,
		`diff old.md body.md\n${GH}`,
		`npm test > "$LOG"\n${GH}`,
		`false || printf '%s' x > body.md\n${GH}`,
		`if true; then printf '%s' x > body.md; fi\n${GH}`,
		`printf '%s' x | tee body.md | ${GH}`,
		`printf '%s' x > body.md &\n${GH}`,
	])("%s keeps the heading check of the file on disk", (command) => {
		writeFileSync(join(loose, "body.md"), "No headings.\n");
		expect(reason(run(command, loose))).toContain("the body is missing Why");
	});
});
