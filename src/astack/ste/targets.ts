import type { BodyReader, GhFlags } from "../gh.ts";
import { bodyText, ghBody } from "../gh.ts";
import {
	type Fields,
	fieldsOf,
	type LinearWrite,
	linearWrite,
	prAction,
} from "../mcp-tool.ts";
import type { ShellStep, Word } from "../shell.ts";
import type { LineRange } from "./check.ts";
import type { Enforcement, Surface } from "./types.ts";

export type Target = {
	readonly subject: string;
	readonly text: string;
	readonly surface: Surface;
	readonly enforcement: Enforcement;
	readonly old?: string | undefined;
	readonly lines?: readonly LineRange[] | undefined;
	readonly oldLines?: readonly LineRange[] | undefined;
	readonly titleLines?: readonly number[] | undefined;
	readonly headerFields?: boolean | undefined;
};

const TITLE_LINES: readonly number[] = [1];

type GhCommand = {
	readonly group: "pr" | "issue";
	readonly action: string;
	readonly subject: string;
	readonly surface: Surface;
	readonly enforcement: Enforcement;
};

const GH_COMMANDS: readonly GhCommand[] = [
	{
		group: "pr",
		action: "create",
		subject: "this PR body",
		surface: "pr",
		enforcement: "deny",
	},
	{
		group: "pr",
		action: "edit",
		subject: "this PR body",
		surface: "pr",
		enforcement: "deny",
	},
	{
		group: "pr",
		action: "comment",
		subject: "this PR comment",
		surface: "pr",
		enforcement: "deny",
	},
	{
		group: "pr",
		action: "review",
		subject: "this PR review",
		surface: "pr",
		enforcement: "deny",
	},
	{
		group: "issue",
		action: "create",
		subject: "this issue",
		surface: "ticket",
		enforcement: "deny",
	},
	{
		group: "issue",
		action: "comment",
		subject: "this issue comment",
		surface: "ticket",
		enforcement: "deny",
	},
	{
		group: "issue",
		action: "edit",
		subject: "this issue edit",
		surface: "ticket",
		enforcement: "advise",
	},
];

const SKIP_FLAGS = new Set([
	"-w",
	"--web",
	"-e",
	"--editor",
	"-f",
	"--fill",
	"--fill-first",
	"--fill-verbose",
	"--edit-last",
]);

function flagValue(
	words: readonly Word[],
	index: number,
	names: readonly string[],
): Word | undefined {
	const word = words[index];
	if (!word) return undefined;
	for (const name of names) {
		if (word.value === name) return words[index + 1];
		if (name.startsWith("--") && word.value.startsWith(`${name}=`))
			return {
				value: word.value.slice(name.length + 1),
				dynamic: word.dynamic,
			};
	}
	return undefined;
}

function ghFields(words: readonly Word[]): GhFlags {
	let body: Word | undefined;
	let bodyFile: Word | undefined;
	let title: string | undefined;
	let skip = false;
	for (let index = 0; index < words.length; index++) {
		const value = words[index]?.value ?? "";
		if (SKIP_FLAGS.has(value)) skip = true;
		body = flagValue(words, index, ["-b", "--body"]) ?? body;
		bodyFile = flagValue(words, index, ["-F", "--body-file"]) ?? bodyFile;
		title = flagValue(words, index, ["-t", "--title"])?.value ?? title;
	}
	return {
		labels: [],
		skip,
		...(body ? { body } : {}),
		...(bodyFile ? { bodyFile } : {}),
		...(title !== undefined ? { title } : {}),
	};
}

export type UnreadBody = { readonly file: string; readonly surface: Surface };

export type GhTargets = {
	readonly targets: readonly Target[];
	readonly unread: readonly UnreadBody[];
};

const NO_TARGETS: GhTargets = { targets: [], unread: [] };

export function ghTargets(step: ShellStep, read: BodyReader): GhTargets {
	const [tool, group, action] = step.values;
	if (tool !== "gh") return NO_TARGETS;
	const command = GH_COMMANDS.find(
		(candidate) => candidate.group === group && candidate.action === action,
	);
	if (!command) return NO_TARGETS;
	const fields = ghFields(step.words.slice(3));
	if (fields.skip) return NO_TARGETS;
	const staged = ghBody(fields, step.simple, step.dir, read);
	const body = bodyText(staged);
	const title =
		fields.title !== undefined && !fields.title.includes("\n")
			? [
					{
						subject: `the title of ${command.subject}`,
						text: fields.title,
						surface: command.surface,
						enforcement: command.enforcement,
						titleLines: TITLE_LINES,
					},
				]
			: [];
	const main =
		body === undefined
			? []
			: [
					{
						subject: command.subject,
						text: body,
						surface: command.surface,
						enforcement: command.enforcement,
					},
				];
	return {
		targets: [...title, ...main],
		unread:
			staged.kind === "unread" && fields.bodyFile !== undefined
				? [{ file: fields.bodyFile.value, surface: command.surface }]
				: [],
	};
}

function text(value: unknown): string | undefined {
	return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function fieldTargets(
	subject: string,
	surface: Surface,
	enforcement: Enforcement,
	titles: readonly (string | undefined)[],
	bodies: readonly (string | undefined)[],
): readonly Target[] {
	return [
		...titles.flatMap((title) =>
			title === undefined || title.includes("\n")
				? []
				: [
						{
							subject: `the title of ${subject}`,
							text: title,
							surface,
							enforcement,
							titleLines: TITLE_LINES,
						},
					],
		),
		...bodies.flatMap((body) =>
			body === undefined ? [] : [{ subject, text: body, surface, enforcement }],
		),
	];
}

function linearTargets(write: LinearWrite): readonly Target[] {
	return fieldTargets(
		`this Linear ${write.noun}`,
		"ticket",
		write.update ? "advise" : "deny",
		write.noun === "issue"
			? write.levels.map((fields) => text(fields.title))
			: [],
		write.texts.map(text),
	);
}

function githubTargets(tool: string, input: Fields): readonly Target[] {
	const title = [text(input.title)];
	const body = [text(input.body)];
	switch (tool) {
		case "create_issue":
			return fieldTargets("this GitHub issue", "ticket", "deny", title, body);
		case "issue_write":
			return fieldTargets(
				"this GitHub issue",
				"ticket",
				input.method === "update" ? "advise" : "deny",
				title,
				body,
			);
		case "update_issue":
			return fieldTargets("this GitHub issue", "ticket", "advise", title, body);
		case "add_issue_comment":
			return fieldTargets("this issue comment", "ticket", "deny", [], body);
		case "pull_request_review_write":
		case "create_pull_request_review":
		case "add_comment_to_pending_review":
		case "add_reply_to_pull_request_comment":
			return fieldTargets("this PR review", "pr", "deny", [], body);
		default:
			return [];
	}
}

export function mcpTargets(
	server: string,
	tool: string,
	input: unknown,
): readonly Target[] {
	const linear = linearWrite(server, tool, input);
	if (linear) return linearTargets(linear);
	const fields = fieldsOf(input);
	if (prAction(server, tool) !== undefined)
		return fieldTargets(
			"this PR body",
			"pr",
			"deny",
			[text(fields.title)],
			[text(fields.body)],
		);
	if (/github/i.test(server)) return githubTargets(tool, fields);
	return [];
}
