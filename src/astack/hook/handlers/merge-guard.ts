import { resolve } from "node:path";
import { unattendedReason } from "../../attended.ts";
import { coCodeSession } from "../../cocode.ts";
import { inputNodes } from "../../mcp-input.ts";
import type { FilePorts } from "../../ports.ts";
import { coCodeMergeCall } from "../../pr/cocode-merge.ts";
import {
	branchPrWithGh,
	type PrTarget,
	type ReadBranchPr,
	type ReadPullRequest,
	type ReadUnmergedBelow,
	readPullRequestWithGh,
	repoOfUrl,
	type StackTarget,
	unmergedBelowWithGh,
} from "../../pr/github.ts";
import { mergeGrantIn, NO_GRANT, startsFullStop } from "../../pr/grant.ts";
import {
	grantStore,
	loadFullStop,
	loadGrant,
	loadLasting,
	saveFullStop,
	saveGrant,
	saveLasting,
} from "../../pr/grant-store.ts";
import {
	endLasting,
	NO_LASTING,
	nextLasting,
	refusal,
	wantsBranchPr,
} from "../../pr/lasting-grant.ts";
import {
	type MergeCall,
	type MergeInputs,
	mergeDenial,
	parseMergeCall,
	preflightReasons,
	stateReasons,
} from "../../pr/merge.ts";
import {
	carriedTexts,
	ENV_ASSIGNMENT,
	type ShellStep,
	shellSteps,
	type Word,
} from "../../shell.ts";
import {
	ALLOW,
	type Context,
	combineAll,
	defineHandler,
	deny,
	type EventOf,
	type Handler,
	type Verdict,
} from "../events.ts";

const GRAPHQL = /graphql/i;
const PERCENT = /%/;

function namesGraphql(value: string): boolean {
	if (GRAPHQL.test(value)) return true;
	if (!PERCENT.test(value)) return false;
	try {
		return GRAPHQL.test(decodeURIComponent(value));
	} catch {
		return true;
	}
}
const MERGE_MUTATION_IN_INPUT =
	/\b(?:mergePullRequest|enablePullRequestAutoMerge|enqueuePullRequest|mergeBranch)\b/;
const MERGE_PATH =
	/\b(?:pulls|merge_requests)\/[^/\s]+\/merge\b|\brepos\/[^/\s]+\/[^/\s]+\/merges\b/;
const METHOD_CHANGING_FLAG =
	/^(?:-(?!-)[\s\S]*[XfF]|--(?:method|field|raw-field|input)(?:=|$))/;
const WRITE_METHOD_IN_TEXT = /(?:\b|-X|_)(?:PUT|POST|PATCH|DELETE)\b/;
const WRITE_METHOD_VALUE =
	/^(?:-X|--method=|HTTP_)?(?:PUT|POST|PATCH|DELETE)$/i;
const JSON_ESCAPE = /\\(?:u[0-9a-fA-F]{4}|["\\/bfnrt])/g;
const GH = /(?:^|\/)gh$/;
const MERGE_TEXT = /merg/i;
const NAMES_GH = /\bgh\b|\bpr\s+merge\b/i;
const MAY_MERGE = /\bgh\b|\bpr\s+merge\b|[*?[{]/i;
const REPO_FLAG = /^(?:-R|--repo)$/;
const MAY_TAKE_NEXT_WORD = /^(?:--[^=]*|-[^-=])$/;
const PR_MERGE = ["pr", "merge"];

type GhMerge = {
	readonly kind: "merge";
	readonly args: readonly Word[];
	readonly setsEnv: boolean;
};

type MergeCommand =
	| {
			readonly kind:
				| "none"
				| "api"
				| "endpoint"
				| "glob"
				| "stdin"
				| "unreadable";
	  }
	| { readonly kind: "expansion"; readonly word: string }
	| GhMerge;

const NONE: MergeCommand = { kind: "none" };
const UNREADABLE: MergeCommand = { kind: "unreadable" };
const API: MergeCommand = { kind: "api" };
const ENDPOINT: MergeCommand = { kind: "endpoint" };
const GLOB: MergeCommand = { kind: "glob" };
const STDIN: MergeCommand = { kind: "stdin" };

type ReadFile = (path: string) => string | undefined;

const READS_NO_FILE: ReadFile = () => undefined;

type GraphqlInput = {
	readonly kind: "field" | "typed" | "input";
	readonly word: Word;
};

const API_SHORT_VALUES = "XfFHpqt";
const API_LONG_VALUES = [
	"--cache",
	"--header",
	"--hostname",
	"--jq",
	"--preview",
	"--template",
];
const INPUT_FLAG = /^--(input|field|raw-field)(?:=([\s\S]*))?$/;
const METHOD_FLAG = /^--method(?:=([\s\S]*))?$/;

function shortInput(letter: string, word: Word): GraphqlInput | undefined {
	if (letter === "f") return { kind: "field", word };
	if (letter === "F") return { kind: "typed", word };
	return undefined;
}

type ApiParts = {
	readonly inputs: readonly GraphqlInput[];
	readonly filters: readonly Word[];
	readonly method: Word | undefined;
	readonly positional: readonly Word[];
	readonly dynamicFlag: boolean;
};

function apiParts(args: readonly Word[]): ApiParts {
	const inputs: GraphqlInput[] = [];
	const positional: Word[] = [];
	const filters: Word[] = [];
	let method: Word | undefined;
	let dynamicFlag = false;
	for (let index = 1; index < args.length; index++) {
		const word = args[index];
		if (word === undefined) continue;
		if (!word.value.startsWith("-")) {
			positional.push(word);
			continue;
		}
		dynamicFlag ||= word.dynamic;
		const attached = (value: string): Word => ({
			value,
			dynamic: word.dynamic,
		});
		const long = INPUT_FLAG.exec(word.value);
		const methodFlag = METHOD_FLAG.exec(word.value);
		if (long) {
			const value = long[2] === undefined ? args[++index] : attached(long[2]);
			const kind =
				long[1] === "input" ? "input" : long[1] === "field" ? "typed" : "field";
			if (value) inputs.push({ kind, word: value });
		} else if (methodFlag) {
			const value =
				methodFlag[1] === undefined ? args[++index] : attached(methodFlag[1]);
			method = value;
		} else if (API_LONG_VALUES.includes(word.value)) {
			const value = args[++index];
			if (word.value === "--jq" && value) filters.push(value);
		} else if (/^-[A-Za-z]/.test(word.value)) {
			const at = [...word.value.slice(1)].findIndex((letter) =>
				API_SHORT_VALUES.includes(letter),
			);
			if (at < 0) continue;
			const rest = word.value.slice(at + 2);
			const value = rest === "" ? args[++index] : attached(rest);
			const letter = word.value.charAt(at + 1);
			if (letter === "X") method = value;
			if (letter === "q" && value) filters.push(value);
			const input = value && shortInput(letter, value);
			if (input) inputs.push(input);
		}
	}
	return { filters, inputs, method, positional, dynamicFlag };
}

function writes(values: readonly string[], parts: ApiParts): boolean {
	const staticGet =
		parts.inputs.length === 0 &&
		parts.method !== undefined &&
		!parts.method.dynamic &&
		parts.method.value === "GET";
	return !staticGet && values.some((value) => METHOD_CHANGING_FLAG.test(value));
}

const PLAIN_ENDPOINT = /^(?:[\w./-]|\{(?:owner|repo)\})+$/;
const OTHER_PATH_FORM = /merg|\.\.|\/\//i;

function onlyBodyIsDynamic(words: readonly Word[], parts: ApiParts): boolean {
	const [endpoint, ...more] = parts.positional;
	const values = [...parts.filters, ...parts.inputs.map((input) => input.word)];
	return (
		endpoint !== undefined &&
		more.length === 0 &&
		!endpoint.dynamic &&
		PLAIN_ENDPOINT.test(endpoint.value) &&
		!OTHER_PATH_FORM.test(endpoint.value) &&
		!namesGraphql(endpoint.value) &&
		words.every((word) => !word.dynamic || values.includes(word))
	);
}

function inputText(
	input: GraphqlInput,
	step: ShellStep,
	readFile: ReadFile,
): string | undefined {
	const { kind, word } = input;
	if (word.dynamic) return undefined;
	if (kind === "field") return word.value;
	const value = word.value.slice(word.value.indexOf("=") + 1);
	const path =
		kind === "input"
			? word.value
			: value.startsWith("@")
				? value.slice(1)
				: undefined;
	if (path === undefined) return word.value;
	const text =
		path !== "-"
			? readFile(path)
			: step.simple.stdinDynamic === true
				? undefined
				: step.simple.stdin;
	return kind === "input" && text !== undefined ? decodedEscapes(text) : text;
}

function apiCall(
	step: ShellStep,
	args: readonly Word[],
	readFile: ReadFile,
): MergeCommand {
	const values = args.map((word) => word.value);
	if (values[0] !== "api") return NONE;
	if (values.some((value) => MERGE_MUTATION_IN_INPUT.test(value))) return API;
	const parts = apiParts(args);
	const writing = writes(values, parts);
	if (writing && values.some((value) => MERGE_PATH.test(value))) return API;
	const words = args.slice(1);
	if (words.some((word) => word.splits === true)) return ENDPOINT;
	const expansion = words.find((word) => word.expands === true);
	if (expansion !== undefined)
		return { kind: "expansion", word: expansion.value };
	const mergesThroughGraphql =
		values.some(namesGraphql) &&
		parts.inputs.some((input) => {
			const text = inputText(input, step, readFile);
			return text === undefined || MERGE_MUTATION_IN_INPUT.test(text);
		});
	if (mergesThroughGraphql) return API;
	if (!words.some((word) => word.dynamic) || onlyBodyIsDynamic(words, parts))
		return NONE;
	return writing || parts.dynamicFlag || parts.positional.length > 1
		? ENDPOINT
		: NONE;
}

function prMerge(args: readonly Word[], setsEnv: boolean): MergeCommand {
	const flags: Word[] = [];
	let found = 0;
	for (let index = 0; index < args.length; index++) {
		const word = args[index];
		if (!word) continue;
		if (word.dynamic) return UNREADABLE;
		if (!word.value.startsWith("-")) {
			if (word.value !== PR_MERGE[found]) return NONE;
			found++;
			if (found === PR_MERGE.length)
				return {
					kind: "merge",
					args: [...flags, ...args.slice(index + 1)],
					setsEnv,
				};
		} else if (REPO_FLAG.test(word.value)) {
			flags.push(...args.slice(index, index + 2));
			index++;
		} else if (MAY_TAKE_NEXT_WORD.test(word.value)) return UNREADABLE;
		else flags.push(word);
	}
	return NONE;
}

function fileReader(step: ShellStep, files: FilePorts): ReadFile {
	return (path) => {
		const file = resolve(step.dir, path);
		return files.pathKind(file) === "file" ? files.readText(file) : undefined;
	};
}

function expandsUpToSubcommand(args: readonly Word[]): boolean {
	const named: string[] = [];
	let ambiguous = false;
	for (let at = 0; at < args.length; at++) {
		const word = args[at];
		if (word === undefined) continue;
		const settled = !ambiguous && (named.length === 2 || named[0] === "api");
		if (word.expands === true)
			return !settled || (named[0] === "pr" && named[1] === "merge");
		if (settled) continue;
		if (REPO_FLAG.test(word.value)) {
			if (args[at + 1]?.expands === true) return true;
			at++;
		} else if (MAY_TAKE_NEXT_WORD.test(word.value)) ambiguous = true;
		else if (!word.value.startsWith("-")) named.push(word.value);
	}
	return false;
}

function mergeCommand(step: ShellStep, readFile: ReadFile): MergeCommand {
	if (step.unreadable === "stdin") return STDIN;
	if (step.unreadable !== undefined && step.unreadable !== "folder")
		return UNREADABLE;
	const [program, ...args] = step.words;
	if (program?.expands === true) return GLOB;
	if (program === undefined || !GH.test(program.value)) return NONE;
	const api = apiCall(step, args, readFile);
	if (api.kind !== "none") return api;
	return expandsUpToSubcommand(args)
		? GLOB
		: prMerge(args, step.env.length > 0 || step.unsetsEnv.length > 0);
}

type GuardReads = {
	readonly pullRequest: ReadPullRequest;
	readonly branchPr: ReadBranchPr;
	readonly now: () => number;
	readonly unmergedBelow: ReadUnmergedBelow;
};

type ExaminedMerge = {
	readonly call: MergeCall;
	readonly chained: boolean;
	readonly setsEnv: boolean;
	readonly target: PrTarget;
	readonly head?: string;
	readonly stack?: StackTarget | undefined;
};

function slugOf(url: string): string | undefined {
	const repo = repoOfUrl(url);
	return repo && url.startsWith("https://github.com/")
		? `${repo.owner}/${repo.name}`
		: undefined;
}

const NO_AUTHOR =
	"Antigravity does not show astack who wrote a message, so astack cannot verify a merge grant or a full stop here. Ask the owner to merge, or merge in Claude Code or Codex.";

function stackReasons(
	stack: StackTarget,
	unmergedBelow: ReadUnmergedBelow,
): readonly string[] {
	const below = unmergedBelow(stack);
	if (below === undefined)
		return [
			`astack could not read the stack of #${stack.number}, so it cannot see which PRs a stack merge takes along. Run gh auth status, or let the owner merge.`,
		];
	return below.length === 0
		? []
		: [
				`${below.map((number) => `#${number}`).join(", ")} below #${stack.number} in its stack are not merged, and a stack merge takes them along. Merge the lowest PR first.`,
			];
}

function examinedMerge(
	{ call, chained, setsEnv, target, head, stack }: ExaminedMerge,
	context: Context,
	reads: GuardReads,
): Verdict {
	if (context.tool === "antigravity") return deny(mergeDenial([NO_AUTHOR]));
	const store = grantStore(context.env, context.session);
	const coCode = coCodeSession(context.env);
	const ownerInput = coCode
		? context.ports.files.ownerInput?.(context.env, context.session ?? "")
		: undefined;
	const loaded = loadGrant(store, ownerInput);
	const wake = coCode
		? context.ports.files.ownerWake?.(context.env, context.session ?? "")
		: undefined;
	const lasting = coCode ? loadLasting(store) : NO_LASTING;
	const inputs: MergeInputs = {
		call,
		chained,
		setsEnv,
		lasting: (pr) =>
			refusal(lasting, {
				number: pr.number,
				repo: slugOf(pr.url),
				woken: wake !== undefined,
				newest: wake?.newest,
				now: reads.now(),
				life: pr.life,
			}),
		grant: loaded.ok && (!coCode || ownerInput) ? loaded.value : NO_GRANT,
		fullStop: loadFullStop(store),
		coCode,
		unattendedReason: unattendedReason(context.env),
	};
	const preflight = preflightReasons(inputs);
	if (preflight.length > 0) return deny(mergeDenial(preflight));
	const pr = reads.pullRequest(target);
	const reasons = [
		...stateReasons(inputs, pr),
		...(pr && head !== undefined && pr.head !== head
			? [
					`The head of #${pr.number} is ${pr.head}, not ${head}. Read the PR again, and give its head.`,
				]
			: []),
	];
	if (reasons.length === 0 && stack !== undefined)
		reasons.push(...stackReasons(stack, reads.unmergedBelow));
	return reasons.length > 0 ? deny(mergeDenial(reasons)) : ALLOW;
}

function mergeVerdict(
	step: ShellStep,
	merge: GhMerge,
	chained: boolean,
	context: Context,
	reads: GuardReads,
): Verdict {
	const call = parseMergeCall(
		step.simple,
		merge.args,
		step.dir,
		context.ports.files.readText,
	);
	if (call.disableAuto) return ALLOW;
	return examinedMerge(
		{
			call,
			chained,
			setsEnv: merge.setsEnv,
			target: { selector: call.selector, repo: call.repo, dir: step.dir },
		},
		context,
		reads,
	);
}

const MERGE_WORD = /^merges?$/i;
const GLOB_CHARACTER = /[*?[{]/;

function folderOfProgram(program: string): string {
	if (/\s/.test(program)) return program;
	const slash = program.lastIndexOf("/");
	return MERGE_WORD.test(program.slice(slash + 1))
		? program
		: program.slice(0, slash + 1);
}

type Source = {
	readonly text: string;
	readonly mergeTexts: () => readonly string[];
};

function givesMergeWord(text: string): boolean {
	return (
		MERGE_TEXT.test(text) ||
		(ENV_ASSIGNMENT.test(text) && GLOB_CHARACTER.test(text))
	);
}

function sourceOf(text: string): Source {
	let found: readonly string[] | undefined;
	return {
		text,
		mergeTexts: () => {
			found ??= [...new Set(carriedTexts(text).filter(givesMergeWord))];
			return found;
		},
	};
}

function reachesHiddenProgram(step: ShellStep, source: Source): boolean {
	const [program = ""] = step.values;
	return source
		.mergeTexts()
		.some((text) => text !== program || givesMergeWord(folderOfProgram(text)));
}

function mayMerge(step: ShellStep, source: Source): boolean {
	const texts = [
		source.text,
		...step.values,
		...(step.simple.substitutions ?? []),
	];
	if (!texts.some((value) => MERGE_TEXT.test(value))) return false;
	return step.unreadable === "program" && !NAMES_GH.test(source.text)
		? reachesHiddenProgram(step, source)
		: true;
}

function examinesMerge(
	step: ShellStep,
	source: Source,
	readFile: ReadFile,
): boolean {
	const merge = mergeCommand(step, readFile);
	switch (merge.kind) {
		case "none":
			return false;
		case "unreadable":
			return mayMerge(step, source);
		case "api":
		case "endpoint":
		case "expansion":
		case "glob":
		case "stdin":
		case "merge":
			return true;
	}
}

function stepVerdict(
	step: ShellStep,
	source: Source,
	chained: boolean,
	context: Context,
	reads: GuardReads,
): Verdict {
	const merge = mergeCommand(step, fileReader(step, context.ports.files));
	switch (merge.kind) {
		case "none":
			return ALLOW;
		case "api":
			return deny(
				mergeDenial([
					"Merge with gh pr merge, so astack can examine the PR first.",
				]),
			);
		case "endpoint":
			return deny(
				mergeDenial([
					"astack cannot read the endpoint or a flag of this gh api call, because a variable or a command substitution gives it. Write the endpoint and each flag with static words. In a read, put each variable in double quotes. In a write, put the value of --input, -f, -F or --jq in double quotes. Merge a PR with gh pr merge.",
				]),
			);
		case "expansion":
			return deny(
				mergeDenial([
					`astack cannot read the endpoint or a flag of this gh api call, because the shell can expand a glob or a brace in ${merge.word}. Put that word in quotes and run the command again.`,
				]),
			);
		case "stdin":
			return deny(
				mergeDenial([
					"astack cannot read the script that this shell reads from a file, an fd, a pipe or a heredoc. Run gh pr merge <number> as its own Bash call.",
				]),
			);
		case "glob":
			return deny(
				mergeDenial([
					"astack cannot read this gh command, because the shell can expand a glob or a brace in a word up to its subcommand or after pr merge. Quote that word.",
				]),
			);
		case "unreadable":
			return mayMerge(step, source)
				? deny(
						mergeDenial([
							"astack cannot read this merge command. Run gh pr merge <number> as its own Bash call.",
						]),
					)
				: ALLOW;
		case "merge":
			return mergeVerdict(step, merge, chained, context, reads);
	}
}

function shellVerdict(
	event: EventOf<"shell">,
	context: Context,
	reads: GuardReads,
): Verdict {
	if (!MAY_MERGE.test(event.command)) return ALLOW;
	const steps = shellSteps(event.command, event.cwd, context.env.HOME);
	const chained = steps.length > 1;
	const source = sourceOf(event.command);
	return combineAll(
		steps.map((step) => stepVerdict(step, source, chained, context, reads)),
	);
}

const MERGE_STEM = "merg";
const MERGE_STATE = /merge(?:d|able|ability)$/;
const MERGE_REQUEST = /^requests?$/;
const CLICK_VERBS = new Set(["click", "press", "tap"]);
const READ_VERBS = new Set([
	"check",
	"find",
	"get",
	"list",
	"read",
	"search",
	"show",
	"view",
]);
const WRITE_VERBS = new Set([
	"accept",
	"add",
	"apply",
	"approve",
	"close",
	"commit",
	"complete",
	"create",
	"delete",
	"disable",
	"do",
	"edit",
	"enable",
	"execute",
	"finish",
	"land",
	"mark",
	"modify",
	"patch",
	"perform",
	"post",
	"push",
	"put",
	"queue",
	"rebase",
	"remove",
	"resolve",
	"run",
	"save",
	"schedule",
	"send",
	"set",
	"ship",
	"squash",
	"start",
	"submit",
	"toggle",
	"trigger",
	"update",
	"upsert",
	"write",
]);

function nameTokens(name: string): readonly string[] {
	return name
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
		.replace(/(?<=[A-Za-z])(?=\d)|(?<=\d)(?=[A-Za-z])/g, " ")
		.split(/[\s._-]+/)
		.filter((token) => token !== "")
		.map((token) => token.toLowerCase());
}

function isMergeWord(token: string, next: string | undefined): boolean {
	if (token === "merge" && MERGE_REQUEST.test(next ?? "")) return false;
	return token.includes(MERGE_STEM) && !MERGE_STATE.test(token);
}

function hasMergeWord(tokens: readonly string[]): boolean {
	return tokens.some((token, index) => isMergeWord(token, tokens[index + 1]));
}

function isMcpMergeTool({ server, tool }: EventOf<"mcp">): boolean {
	const tokens = [server, tool].flatMap(nameTokens);
	const onlyReads =
		tokens.some((token) => READ_VERBS.has(token)) &&
		!tokens.some((token) => WRITE_VERBS.has(token)) &&
		!hasMergeWord(tokens);
	return tokens.some((token) => token.includes(MERGE_STEM)) && !onlyReads;
}

type InputReader = "shell" | "agent" | "owner";

const SCRIPT_KEYS = new Set([
	"arguments",
	"args",
	"argv",
	"cmd",
	"code",
	"command",
	"commands",
	"input",
	"script",
	"scripts",
]);
const TEXT_TOOLS = new Set([
	"add issue comment",
	"bulk update issue",
	"cocode thread send",
	"comment on issue",
	"create comment",
	"create document",
	"create issue",
	"delegate task",
	"edit comment",
	"post comment",
	"save comment",
	"save document",
	"save issue",
	"update document",
	"update issue",
]);

function holdsScriptKey(input: unknown): boolean {
	return inputNodes(input).some(
		({ key }) => key !== undefined && SCRIPT_KEYS.has(key.toLowerCase()),
	);
}

function inputReader({ server, tool, input }: EventOf<"mcp">): InputReader {
	if (holdsScriptKey(input)) return "shell";
	if (server === "cocode" && tool === "send_to_user") return "owner";
	return TEXT_TOOLS.has(nameTokens(tool).join(" ")) ? "agent" : "shell";
}

function scalarText(value: unknown): readonly string[] {
	return typeof value === "object" || value === undefined
		? []
		: [String(value)];
}

function inputStrings(input: unknown): readonly string[] {
	const strings: string[] = [];
	const lists = new Map<number, string[]>();
	for (const { key, value, outerList } of inputNodes(input)) {
		const texts = [...(key === undefined ? [] : [key]), ...scalarText(value)];
		strings.push(...texts);
		if (outerList === undefined) continue;
		const list = lists.get(outerList) ?? [];
		list.push(...texts);
		lists.set(outerList, list);
	}
	return [...strings, ...[...lists.values()].map((list) => list.join("/"))];
}

function decodedEscapes(text: string): string {
	return text.replace(JSON_ESCAPE, (sequence) =>
		String(JSON.parse(`"${sequence}"`)),
	);
}

const SAYS_PR_MERGE = /\bpr\s+merge\b/i;

function runsGhMerge(value: string, reader: InputReader): boolean {
	const source = sourceOf(value);
	return (
		NAMES_GH.test(value) &&
		shellSteps(value, "").some((step) => {
			if (step.words[0]?.expands === true) return mayMerge(step, source);
			return (
				(reader === "shell" ||
					mergeCommand(step, READS_NO_FILE).kind !== "unreadable" ||
					SAYS_PR_MERGE.test(step.values.join(" "))) &&
				examinesMerge(step, source, READS_NO_FILE)
			);
		})
	);
}

function quotedWord(item: string): string {
	return `'${item.replaceAll("'", "'\\''")}'`;
}

function ghCommands(input: unknown): readonly string[] {
	return inputNodes(input).flatMap(({ value }) => {
		if (!Array.isArray(value)) return [];
		const items = value.filter(
			(item): item is string => typeof item === "string",
		);
		if (items.length === 0) return [];
		const words = GH.test(items[0] ?? "") ? items : ["gh", ...items];
		return [words.join(" "), words.map(quotedWord).join(" ")];
	});
}

function holdsMerge(event: EventOf<"mcp">): boolean {
	const { input } = event;
	const reader = inputReader(event);
	const values = inputStrings(input).map(decodedEscapes);
	const text = values.join("\n");
	return (
		(reader !== "owner" &&
			[...values, ...ghCommands(input)].some((value) =>
				runsGhMerge(value, reader),
			)) ||
		MERGE_MUTATION_IN_INPUT.test(text) ||
		(MERGE_PATH.test(text) &&
			(WRITE_METHOD_IN_TEXT.test(text) ||
				values.some((value) => WRITE_METHOD_VALUE.test(value.trim()))))
	);
}

function clicksMerge({ server, tool, input }: EventOf<"mcp">): boolean {
	return (
		[server, tool]
			.flatMap(nameTokens)
			.some((token) => CLICK_VERBS.has(token)) &&
		inputStrings(input).some((value) => hasMergeWord(nameTokens(value)))
	);
}

function isMcpMerge(event: EventOf<"mcp">): boolean {
	return isMcpMergeTool(event) || holdsMerge(event) || clicksMerge(event);
}

function coCodeMergeVerdict(
	input: unknown,
	context: Context,
	reads: GuardReads,
): Verdict {
	const parsed = coCodeMergeCall(input);
	if (!parsed.ok) return deny(mergeDenial([parsed.error]));
	const { number, repo, head, stack } = parsed.value;
	const selector = String(number);
	return examinedMerge(
		{
			call: {
				selector,
				repo,
				subject: undefined,
				body: undefined,
				dynamic: false,
				disableAuto: false,
				admin: false,
			},
			chained: false,
			setsEnv: false,
			target: { selector, repo, dir: context.cwd },
			head,
			stack: stack ? { number, repo, dir: context.cwd } : undefined,
		},
		context,
		reads,
	);
}

function mcpVerdict(
	event: EventOf<"mcp">,
	context: Context,
	reads: GuardReads,
): Verdict {
	if (!isMcpMerge(event)) return ALLOW;
	if (
		event.server === "cocode" &&
		event.tool === "pull_request_merge" &&
		context.tool === "claude-code" &&
		coCodeSession(context.env)
	)
		return coCodeMergeVerdict(event.input, context, reads);
	return deny(
		mergeDenial([
			"astack cannot examine a merge through an MCP tool. Merge a PR with gh pr merge in a Bash call, or ask the owner.",
		]),
	);
}

function shellMayMerge(event: EventOf<"shell">, context: Context): boolean {
	const source = sourceOf(event.command);
	return shellSteps(event.command, event.cwd).some((step) =>
		examinesMerge(step, source, fileReader(step, context.ports.files)),
	);
}

function failedVerdict(
	event: EventOf<"prompt" | "shell" | "mcp">,
	error: unknown,
	context: Context,
): Verdict | undefined {
	const merges =
		event.kind === "shell"
			? shellMayMerge(event, context)
			: event.kind === "mcp" && isMcpMerge(event);
	if (!merges) return undefined;
	const cause = error instanceof Error ? error.message : String(error);
	return deny(
		mergeDenial([
			`The merge guard failed with "${cause}", so astack cannot examine this merge. Ask the owner, or let the owner merge.`,
		]),
	);
}

function rememberLasting(
	event: EventOf<"prompt">,
	fullStop: boolean,
	context: Context,
	reads: GuardReads,
): void {
	const store = grantStore(context.env, event.session);
	if (!coCodeSession(context.env)) {
		if (event.human || fullStop) saveLasting(NO_LASTING, store);
		return;
	}
	const held = loadLasting(store);
	const { files, git } = context.ports;
	const wake = files.ownerWake?.(context.env, event.session);
	if (!event.human || wake?.active !== "owner") {
		if (fullStop || wake?.active === "owner")
			saveLasting(endLasting(held, "machine"), store);
		return;
	}
	const root = git.gitRoot(context.projectDir ?? context.cwd);
	const repo = root && git.gitOrigin(root);
	const prompt = {
		text: event.text,
		grant: mergeGrantIn(event.text),
		message: wake.message,
		repo,
		branchPr: undefined,
		readBefore: wake.previous === held.message,
		fullStop,
		now: reads.now(),
	};
	const branch =
		root && repo && !fullStop && wantsBranchPr(prompt)
			? git.gitBranch(root)
			: undefined;
	const branchPr =
		root && repo && branch ? reads.branchPr(root, branch, repo) : undefined;
	saveLasting(nextLasting(held, { ...prompt, branchPr }), store);
}

export function mergeGuard(
	pullRequest: ReadPullRequest,
	branchPr: ReadBranchPr = () => undefined,
	now: () => number = Date.now,
	unmergedBelow: ReadUnmergedBelow = () => undefined,
): Handler {
	const reads: GuardReads = { pullRequest, branchPr, now, unmergedBelow };
	return defineHandler({
		id: "merge-guard",
		on: ["prompt", "shell", "mcp"],
		failed: failedVerdict,
		run: (event, context) => {
			switch (event.kind) {
				case "prompt": {
					if (!event.session) return ALLOW;
					const store = grantStore(context.env, event.session);
					const fullStop = startsFullStop(event.text);
					rememberLasting(event, fullStop, context, reads);
					if (event.human || fullStop) {
						const marked = saveFullStop(fullStop, store);
						if (!marked.ok) return ALLOW;
					}
					if (event.human)
						saveGrant(mergeGrantIn(event.text), store, event.ownerInput);
					else if (coCodeSession(context.env)) saveGrant(NO_GRANT, store);
					return ALLOW;
				}
				case "shell":
					return shellVerdict(event, context, reads);
				case "mcp":
					return mcpVerdict(event, context, reads);
			}
		},
	});
}

export const handler = mergeGuard(
	readPullRequestWithGh,
	branchPrWithGh,
	Date.now,
	unmergedBelowWithGh,
);
