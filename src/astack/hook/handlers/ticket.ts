import { bodyText, foreignRepo, ghBody, ghFlags, isGh } from "../../gh.ts";
import {
	detectTicketKind,
	emailAddresses,
	type HeadingGap,
	headingAdvice,
	headingDeny,
	issueHeadings,
	missingHeadings,
	personalDataNote,
	TICKET_HEADINGS,
	ticketFooter,
} from "../../headings.ts";
import { fieldsOf, linearWrite } from "../../mcp-tool.ts";
import type { Ports } from "../../ports.ts";
import { type ShellStep, shellSteps } from "../../shell.ts";
import { stagedReader } from "../body-reader.ts";
import {
	ALLOW,
	combineAll,
	defineHandler,
	deny,
	type EventOf,
	note,
	type Verdict,
} from "../events.ts";

const SUBJECT = "gh issue create";

function notesVerdict(notes: readonly string[]): Verdict {
	return notes.length > 0 ? note(notes.join("\n\n")) : ALLOW;
}

function issueCreateVerdict(
	steps: readonly ShellStep[],
	at: number,
	ports: Ports,
): Verdict {
	const step = steps[at];
	if (step === undefined) return ALLOW;
	const flags = ghFlags(step.words.slice(3));
	if (flags.skip) return ALLOW;
	const body = bodyText(
		ghBody(flags, step.simple, step.dir, stagedReader(steps, at, ports.files)),
	);
	if (body === undefined) return ALLOW;
	const kind = detectTicketKind({
		title: flags.title,
		labels: flags.labels,
		body,
	});
	const root = ports.git.gitRoot(step.dir);
	const source = issueHeadings(ports.files, root, kind);
	const missing = missingHeadings(body, source.headings);
	const gap: HeadingGap | undefined =
		missing.length > 0
			? {
					missing,
					source: source.source,
					headings: source.headings,
					footer: ticketFooter(kind),
				}
			: undefined;
	const emails = emailAddresses(`${flags.title ?? ""}\n${body}`);
	const notes = emails.length > 0 ? [personalDataNote(emails)] : [];
	const foreign = foreignRepo(
		flags.repo,
		root === undefined ? undefined : ports.git.gitOrigin(root),
	);
	if (gap && foreign)
		return notesVerdict([headingAdvice(SUBJECT, gap, foreign), ...notes]);
	if (gap) return deny([headingDeny(SUBJECT, gap), ...notes].join("\n\n"));
	return notesVerdict(notes);
}

function text(value: unknown): string | undefined {
	return typeof value === "string" ? value : undefined;
}

function listOf(value: unknown): readonly unknown[] {
	return Array.isArray(value) ? value : [value];
}

function labelName(value: unknown): string | undefined {
	return text(value) ?? text(fieldsOf(value).name);
}

function labelNames(value: unknown): string[] {
	return listOf(value)
		.filter((label) => fieldsOf(label).type !== "remove")
		.flatMap((label) => [label, ...listOf(fieldsOf(label).labels)])
		.map(labelName)
		.filter((name) => name !== undefined);
}

function patchTexts(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value
		.map(fieldsOf)
		.flatMap((op) => [
			text(op.new_string),
			text(op.text),
			op.type === "patch" ? text(op.value) : undefined,
		])
		.filter((part) => part !== undefined);
}

function linearVerdict(event: EventOf<"mcp">): Verdict {
	const write = linearWrite(event.server, event.tool, event.input);
	if (write?.noun !== "issue") return ALLOW;
	const { levels, update, texts } = write;
	const { template } = fieldsOf(event.input);
	const body = texts.find((part) => part.trim() !== "") ?? texts[0];
	const title = levels.flatMap((fields) => text(fields.title) ?? []).join("\n");
	const labels = levels.flatMap((fields) => [
		...labelNames(fields.labels),
		...labelNames(fields.addLabels),
	]);
	const patchText = levels.flatMap((fields) => [
		...patchTexts(fields.patch),
		...patchTexts(fields.description),
	]);
	const notes: string[] = [];
	const emails = emailAddresses([title, ...texts, ...patchText].join("\n"));
	if (emails.length > 0) notes.push(personalDataNote(emails));
	const fromTemplate =
		!update &&
		(body === undefined || body.trim() === "") &&
		Boolean(text(template) ?? text(fieldsOf(template).id));
	if (!fromTemplate && (body !== undefined || !update)) {
		const kind = detectTicketKind({ title, labels, body: body ?? "" });
		const required = TICKET_HEADINGS[kind];
		const missing = missingHeadings(body ?? "", required);
		if (missing.length > 0 && !update) {
			const denial = headingDeny(`this new ${kind} issue`, {
				missing,
				source: `the ${kind} ticket standard`,
				headings: required,
				footer: ticketFooter(kind),
			});
			return deny([denial, ...notes].join("\n\n"));
		}
		if (missing.length > 0)
			notes.unshift(
				`astack: this ${kind} issue update leaves out ${missing.join(", ")}. A complete ${kind} ticket has: ${required.join(", ")}. The astack:write-ticket skill has the template.`,
			);
	}
	return notesVerdict(notes);
}

export const handler = defineHandler({
	id: "ticket",
	group: "workflow",
	on: ["shell", "mcp"],
	run: (event, context) => {
		switch (event.kind) {
			case "shell": {
				if (!/\bgh\b/.test(event.command)) return ALLOW;
				const steps = shellSteps(event.command, event.cwd);
				return combineAll(
					steps.flatMap((step, at) =>
						isGh(step.values, "issue", "create")
							? [issueCreateVerdict(steps, at, context.ports)]
							: [],
					),
				);
			}
			case "mcp":
				return linearVerdict(event);
		}
	},
});
