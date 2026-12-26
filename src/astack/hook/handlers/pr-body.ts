import {
	bodyText,
	foreignRepo,
	ghBody,
	ghFlags,
	inputString,
	isGh,
} from "../../gh.ts";
import {
	headingAdvice,
	headingDeny,
	missingHeadings,
	prHeadings,
} from "../../headings.ts";
import { prAction } from "../../mcp-tool.ts";
import type { Ports } from "../../ports.ts";
import { linkFindings } from "../../pr/links.ts";
import { partOfRequired } from "../../profile.ts";
import { type ShellStep, shellSteps } from "../../shell.ts";
import { stagedReader } from "../body-reader.ts";
import {
	ALLOW,
	type Context,
	combine,
	combineAll,
	defineHandler,
	deny,
	type EventOf,
	note,
	projectDirOf,
	type Verdict,
} from "../events.ts";

type PrText = {
	readonly subject: string;
	readonly create: boolean;
	readonly title: string | undefined;
	readonly body: string | undefined;
	readonly foreign: string | undefined;
	readonly root: string | undefined;
};

function headingVerdict(pr: PrText, body: string, ports: Ports): Verdict {
	const source = prHeadings(ports.files, pr.root);
	const missing = missingHeadings(body, source.headings);
	if (missing.length === 0) return ALLOW;
	const gap = {
		missing,
		source: source.source,
		headings: source.headings,
		footer: "The astack:write-docs skill has the PR body standard.",
	};
	return pr.foreign
		? note(headingAdvice(pr.subject, gap, pr.foreign))
		: deny(headingDeny(pr.subject, gap));
}

function linkVerdict(pr: PrText, ports: Ports): Verdict {
	const requirePartOf =
		!pr.foreign &&
		pr.root !== undefined &&
		partOfRequired(ports.profile.readProfile(pr.root));
	const findings = linkFindings(
		{ title: pr.title, body: pr.body },
		{ requirePartOf },
	);
	if (findings.length === 0) return ALLOW;
	return deny(
		[
			`astack blocked ${pr.subject}:`,
			...findings.map((finding) => `- ${finding}`),
			"The astack:write-docs skill has the PR link rules.",
		].join("\n"),
	);
}

function textVerdict(pr: PrText, ports: Ports): Verdict {
	const links = linkVerdict(pr, ports);
	if (!pr.create || pr.body === undefined) return links;
	return combine(headingVerdict(pr, pr.body, ports), links);
}

function originOf(ports: Ports, root: string | undefined): string | undefined {
	return root === undefined ? undefined : ports.git.gitOrigin(root);
}

function shellPr(
	steps: readonly ShellStep[],
	at: number,
	ports: Ports,
): PrText | undefined {
	const step = steps[at];
	if (step === undefined) return undefined;
	const action = step.values[2] ?? "";
	const flags = ghFlags(step.words.slice(3));
	if (flags.skip) return undefined;
	const root = ports.git.gitRoot(step.dir);
	return {
		subject: `gh pr ${action}`,
		create: action === "create",
		title: flags.title,
		body: bodyText(
			ghBody(
				flags,
				step.simple,
				step.dir,
				stagedReader(steps, at, ports.files),
			),
		),
		foreign: foreignRepo(flags.repo, originOf(ports, root)),
		root,
	};
}

function namedRepo({ tool, input }: EventOf<"mcp">): string | undefined {
	if (tool === "pull_request_update") {
		const repository = inputString(input, "repository");
		return /[^\s/]\/[^\s/]/.test(repository ?? "") ? repository : undefined;
	}
	if (tool === "pull_request_create") return undefined;
	const owner = inputString(input, "owner");
	const repo = inputString(input, "repo");
	return owner !== undefined && repo !== undefined
		? `${owner}/${repo}`.toLowerCase()
		: undefined;
}

function mcpPr(event: EventOf<"mcp">, context: Context): PrText | undefined {
	const action = prAction(event.server, event.tool);
	if (action === undefined) return undefined;
	const root = context.ports.git.gitRoot(projectDirOf(context));
	return {
		subject: event.tool,
		create: action === "create",
		title: inputString(event.input, "title"),
		body: inputString(event.input, "body"),
		foreign: foreignRepo(namedRepo(event), originOf(context.ports, root)),
		root,
	};
}

export const handler = defineHandler({
	id: "pr-body",
	group: "workflow",
	on: ["shell", "mcp"],
	run: (event, context) => {
		switch (event.kind) {
			case "mcp": {
				const pr = mcpPr(event, context);
				return pr ? textVerdict(pr, context.ports) : ALLOW;
			}
			case "shell": {
				if (!/\bgh\b/.test(event.command)) return ALLOW;
				const steps = shellSteps(event.command, event.cwd);
				return combineAll(
					steps.flatMap((step, at) => {
						if (
							!isGh(step.values, "pr", "create") &&
							!isGh(step.values, "pr", "edit")
						)
							return [];
						const pr = shellPr(steps, at, context.ports);
						return pr ? [textVerdict(pr, context.ports)] : [];
					}),
				);
			}
		}
	},
});
