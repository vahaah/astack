import { describe, expect, test } from "bun:test";
import type { Context, Verdict } from "../../src/astack/hook/events.ts";
import { handler as ticket } from "../../src/astack/hook/handlers/ticket.ts";
import { processPorts } from "../../src/astack/ports.ts";
import { mcpTargets } from "../../src/astack/ste/targets.ts";

const LINEAR = "plugin_linear_linear";
const TEXT = "The import drops rows.";
const ID = "00000000-0000-0000-0000-000000000000";
const FEATURE =
	"## Problem\nx\n## Outcome\nx\n## Acceptance criteria\n- [ ] x\n## Scope\nIn: x. Out: y.\n## Verification\nA test.";

const context: Context = {
	tool: "claude-code",
	event: "PreToolUse",
	cwd: "/",
	projectDir: "/",
	env: {},
	today: "2026-12-22",
	ports: processPorts(),
};

function ticketVerdict(tool: string, input: unknown): Verdict {
	return ticket.run({ kind: "mcp", server: LINEAR, tool, input }, context);
}

function said(verdict: Verdict): string {
	switch (verdict.kind) {
		case "deny":
			return verdict.reason;
		case "note":
			return verdict.text;
		default:
			return "";
	}
}

const checked = (server: string, tool: string, input: unknown) =>
	mcpTargets(server, tool, input).map(({ subject, text, enforcement }) => [
		subject,
		text,
		enforcement,
	]);

describe("a Linear write tool", () => {
	test.each([
		["save_comment", { issueId: "ABC-1", body: TEXT }, "comment", "deny"],
		[
			"PostComment",
			{ target: { type: "Issue", id: ID }, body: TEXT },
			"comment",
			"deny",
		],
		["save_comment", { id: ID, body: TEXT }, "comment", "advise"],
		["EditComment", { comment: { id: ID }, body: TEXT }, "comment", "advise"],
		["save_issue", { description: TEXT }, "issue", "deny"],
		["linear_create_issue", { description: TEXT }, "issue", "deny"],
		[
			"CreateIssue",
			{ team: { key: "ABC" }, description: TEXT },
			"issue",
			"deny",
		],
		["CreateIssue", { input: { description: TEXT } }, "issue", "deny"],
		["save_issue", { id: "ABC-1", description: TEXT }, "issue", "advise"],
		["update_issue", { id: "ABC-1", description: TEXT }, "issue", "advise"],
		[
			"UpdateIssue",
			{ issue: { id: ID }, description: TEXT },
			"issue",
			"advise",
		],
		[
			"UpdateIssue",
			{
				issue: { id: ID },
				description: [{ type: "replace", value: TEXT }],
			},
			"issue",
			"advise",
		],
	])(
		"[control:tracker-write-text] %s with %j gives its %s text to the STE check at %s",
		(tool, input, noun, enforcement) => {
			expect(checked(LINEAR, tool, input)).toEqual([
				[`this Linear ${noun}`, TEXT, enforcement],
			]);
		},
	);

	test("a CreateIssue title gets the check too", () => {
		expect(
			checked(LINEAR, "CreateIssue", { title: "Export", description: TEXT }),
		).toEqual([
			["the title of this Linear issue", "Export", "deny"],
			["this Linear issue", TEXT, "deny"],
		]);
	});

	test.each<[string, object, string[], string]>([
		["save_comment", { body: " ", content: TEXT }, [TEXT], "deny"],
		[
			"save_comment",
			{ body: "Short.", content: TEXT },
			["Short.", TEXT],
			"deny",
		],
		["save_comment", { description: "Short.", body: TEXT }, [TEXT], "deny"],
		["save_issue", { description: "", body: TEXT }, [TEXT], "deny"],
		[
			"save_issue",
			{ description: "Short.", content: TEXT },
			["Short.", TEXT],
			"deny",
		],
	])(
		"[control:tracker-each-text] %s with %j gives each of its texts to the STE check",
		(tool, input, texts, enforcement) => {
			expect(
				checked(LINEAR, tool, input).map(([, text, level]) => [text, level]),
			).toEqual(texts.map((text) => [text, enforcement]));
		},
	);

	test.each<[object, string[], string]>([
		[{ input: {}, body: TEXT }, [TEXT], "deny"],
		[{ input: { body: "Short." }, body: TEXT }, [TEXT, "Short."], "deny"],
		[{ input: { body: TEXT }, body: " " }, [TEXT], "deny"],
		[{ input: { id: ID, body: TEXT } }, [TEXT], "deny"],
		[{ id: ID, input: { body: TEXT } }, [TEXT], "advise"],
	])(
		"[control:tracker-both-levels] save_comment with %j gives the texts of both levels",
		(input, texts, enforcement) => {
			expect(
				checked(LINEAR, "save_comment", input).map(([, text, level]) => [
					text,
					level,
				]),
			).toEqual(texts.map((text) => [text, enforcement]));
		},
	);

	test.each([
		["bulk_create_issue", "issue", "deny"],
		["v2_create_issue", "issue", "deny"],
		["_create_issue", "issue", "deny"],
		["agent_create_comment", "comment", "deny"],
		["edit_or_create_issue", "issue", "deny"],
		["recreate_issue", "issue", "deny"],
		["update_or_recreate_issue", "issue", "deny"],
		["bulk_edit_or_autocreate_issue", "issue", "deny"],
		["linearcreate_issue", "issue", "deny"],
		["autosave_comment", "comment", "deny"],
		["update_or_create_issue", "issue", "deny"],
		["edit_and_save_comment", "comment", "deny"],
		["EditPullRequestComment", "comment", "advise"],
	])(
		"[control:tracker-verb-place] %s finds its verb at any place",
		(tool, noun, enforcement) => {
			expect(checked(LINEAR, tool, { body: TEXT })).toEqual([
				[`this Linear ${noun}`, TEXT, enforcement],
			]);
		},
	);

	test.each([
		["save_comment", " ", "deny"],
		["save_comment", ID, "advise"],
		["PostComment", ID, "deny"],
		["CreateIssue", ID, "deny"],
		["create_issue", ID, "deny"],
	])(
		"[control:tracker-save-id] %s with the id %j gives its text at %s",
		(tool, id, enforcement) => {
			expect(
				checked(LINEAR, tool, { id, body: TEXT }).map(([, , level]) => level),
			).toEqual([enforcement]);
		},
	);

	test("a nested title gets the check beside an outer title", () => {
		expect(
			checked(LINEAR, "save_issue", {
				title: "Export",
				input: { title: "Import" },
			}).map(([, text]) => text),
		).toEqual(["Export", "Import"]);
	});

	test.each([
		"CreateIssueLabel",
		"CreateIssueTemplate",
		"UpdateIssueView",
		"DeleteComment",
		"BulkUpdateIssue",
		"bulk_update_issue",
		"get_issue",
		"ListIssues",
	])("[control:tracker-other-tools] %s gets no check", (tool) => {
		const input = { title: "Export", description: TEXT, body: TEXT };
		expect(checked(LINEAR, tool, input)).toEqual([]);
		expect(ticketVerdict(tool, input)).toEqual({ kind: "allow" });
	});
});

describe("an MCP PR tool", () => {
	test.each([
		["plugin_github_github", "create_pull_request"],
		["plugin_github_github", "update_pull_request"],
		["cocode", "pull_request_create"],
		["cocode", "pull_request_update"],
	])(
		"[control:host-pr-text] %s %s gives its title and body to the STE check at deny",
		(server, tool) => {
			expect(checked(server, tool, { title: "Export", body: TEXT })).toEqual([
				["the title of this PR body", "Export", "deny"],
				["this PR body", TEXT, "deny"],
			]);
		},
	);

	test("a read tool of the host gets no check", () => {
		expect(checked("cocode", "pull_request_read", { body: TEXT })).toEqual([]);
	});
});

describe("the headings of a Linear issue", () => {
	test.each(["create_issue", "CreateIssue"])(
		"[control:tracker-write-headings] %s with no headings is denied, and a complete issue passes",
		(tool) => {
			const denied = ticketVerdict(tool, {
				team: { key: "ABC" },
				title: "Export",
				description: TEXT,
			});
			expect(denied.kind).toBe("deny");
			expect(said(denied)).toContain("this new feature issue");
			expect(
				ticketVerdict(tool, { title: "Export", description: FEATURE }),
			).toEqual({ kind: "allow" });
		},
	);

	test.each([
		["update_issue", { id: "ABC-1" }],
		["UpdateIssue", { issue: { id: ID } }],
	])("%s only advises, and a state change passes", (tool, target) => {
		const verdict = ticketVerdict(tool, { ...target, description: TEXT });
		expect(verdict.kind).toBe("note");
		expect(said(verdict)).toContain("issue update leaves out");
		expect(
			ticketVerdict(tool, { ...target, state: { type: "started" } }),
		).toEqual({ kind: "allow" });
	});

	test("a label object with a name switches the template", () => {
		expect(
			said(
				ticketVerdict("CreateIssue", {
					title: "Export",
					labels: [{ id: ID }, { name: "Bug" }],
					description: TEXT,
				}),
			),
		).toContain("this new bug issue");
	});

	test.each(["save_issue", "CreateIssue"])(
		"[control:tracker-deep-labels] %s with 200000 label levels is denied",
		(tool) => {
			let labels: unknown = "Bug";
			for (let level = 0; level < 200_000; level++) labels = [labels];
			expect(
				said(
					ticketVerdict(tool, { title: "Export", description: TEXT, labels }),
				),
			).toContain("this new feature issue");
		},
	);

	test.each([
		["a text", "Bug"],
		["a list of texts", ["Bug"]],
		["an added list of texts", [{ type: "add", labels: ["Bug"] }]],
	])("%s switches the template", (_form, labels) => {
		expect(
			said(
				ticketVerdict("save_issue", {
					title: "Export",
					description: TEXT,
					labels,
				}),
			),
		).toContain("this new bug issue");
	});

	test("an added label counts on an update, and a removed label does not", () => {
		const update = (type: string) =>
			said(
				ticketVerdict("UpdateIssue", {
					issue: { id: ID },
					labels: [{ type, labels: [{ name: "Bug" }] }],
					description: TEXT,
				}),
			);
		expect(update("add")).toContain("this bug issue update");
		expect(update("remove")).toContain("this feature issue update");
	});

	test("a template object with no description passes", () => {
		expect(
			ticketVerdict("CreateIssue", { title: "Export", template: { id: ID } }),
		).toEqual({ kind: "allow" });
	});

	test("a nested template does not lift the heading deny", () => {
		expect(
			ticketVerdict("CreateIssue", {
				title: "Export",
				input: { template: { id: ID } },
			}).kind,
		).toBe("deny");
	});

	test("a nested id or a nested complete text does not lift the heading deny", () => {
		for (const nested of [{ id: ID }, { description: FEATURE }])
			expect(
				ticketVerdict("save_issue", {
					input: nested,
					title: "Export",
					description: TEXT,
				}).kind,
			).toBe("deny");
	});

	test("a label beside a nested input counts", () => {
		expect(
			said(
				ticketVerdict("CreateIssue", {
					input: { title: "Export", description: TEXT },
					labels: [{ name: "Bug" }],
				}),
			),
		).toContain("this new bug issue");
	});

	test("an empty description on an update still gets the heading note", () => {
		expect(
			said(ticketVerdict("update_issue", { id: "ABC-1", description: "" })),
		).toContain("issue update leaves out");
	});

	test("an email address in a second text field is counted", () => {
		expect(
			said(
				ticketVerdict("update_issue", {
					id: "ABC-1",
					description: FEATURE,
					body: "Contact: sam@client.io",
				}),
			),
		).toContain("contains an email address (s***@client.io)");
	});

	test.each(["patch", "replace"])(
		"an email address in a description %s is counted once",
		(type) => {
			expect(
				said(
					ticketVerdict("UpdateIssue", {
						issue: { id: ID },
						description: [{ type, value: "Contact: sam@client.io" }],
					}),
				),
			).toContain("contains an email address (s***@client.io)");
		},
	);
});
