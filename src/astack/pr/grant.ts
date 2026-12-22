export type MergeGrant =
	| { readonly kind: "none" }
	| { readonly kind: "any" }
	| { readonly kind: "prs"; readonly numbers: readonly number[] };

export const NO_GRANT: MergeGrant = { kind: "none" };

export const NEGATIONS: ReadonlySet<string> = new Set([
	"avoid",
	"can't",
	"cannot",
	"cant",
	"don't",
	"dont",
	"never",
	"no",
	"not",
	"prevent",
	"shouldn't",
	"stop",
	"without",
	"won't",
	"wont",
]);

const OWNER_MERGES = new Set([
	...NEGATIONS,
	"i",
	"i'll",
	"leave",
	"me",
	"myself",
]);

const BLOCKERS = new Set([
	...OWNER_MERGES,
	"a",
	"after",
	"an",
	"any",
	"before",
	"how",
	"ready",
	"safe",
	"shall",
	"should",
	"the",
	"till",
	"until",
	"wait",
	"whether",
	"would",
]);

const HANDS_OVER = new Set([
	"allow",
	"approve",
	"authorise",
	"authorize",
	"delegate",
	"give",
	"want",
]);

const HOLDS_BACK = new Set([
	"after",
	"i",
	"me",
	"nothing",
	"till",
	"until",
	"wait",
]);

const NOT_A_PR_MERGE = new Set([
	"base",
	"branch",
	"button",
	"commit",
	"commits",
	"conflict",
	"conflicts",
	"from",
	"in",
	"main",
	"master",
	"method",
	"origin",
	"origin/main",
	"pull",
	"queue",
	"request",
	"requests",
	"strategy",
	"upstream",
]);

const FILLER = new Set(["the", "latest", "current"]);

const ASKS_FOR_FACTS =
	/^(?:when|why|what|how|who|which)(?:'s|'re|'ll|'d)?$|^are$/;

function prose(prompt: string): string {
	let fenced = false;
	return prompt
		.split("\n")
		.filter((line) => {
			if (/^\s{0,3}(`{3,}|~{3,})/.test(line)) {
				fenced = !fenced;
				return false;
			}
			return !fenced && !/^\s*>/.test(line);
		})
		.join("\n")
		.toLowerCase()
		.replace(/[’‘]/g, "'");
}

function words(text: string): string[] {
	return text
		.split(/\s+/)
		.map((word) => word.replace(/^[^\w#'/$]+|[^\w#'/]+$/g, ""))
		.filter((word) => word !== "");
}

const COUNT_UNITS =
	/^(?:checks?|tests?|jobs?|issues?|comments?|reviews?|minutes?|hours?|days?|times?|files?|commits?|approvals?|failures?|passes)$/;

function prNumber(token: string, next?: string): number | undefined {
	const explicit = /(?:^#|\/pull\/)([1-9]\d{0,6})$/.exec(token);
	if (explicit?.[1]) return Number(explicit[1]);
	if (!/^[1-9]\d{0,6}$/.test(token) || COUNT_UNITS.test(next ?? ""))
		return undefined;
	return Number(token);
}

const LIST_ENDS = new Set([
	"after",
	"and",
	"as",
	"if",
	"into",
	"now",
	"once",
	"please",
	"thanks",
	"today",
	"when",
]);
const YEAR = /^20\d\d$/;

function listedNumber(
	previous: string,
	token: string,
	next?: string,
): number | undefined {
	const number = prNumber(token, next);
	const sameForm = /^\d/.test(previous) === /^\d/.test(token);
	const strayYear = YEAR.test(token) && previous.length < token.length;
	const staysInList =
		next === undefined || LIST_ENDS.has(next) || prNumber(next) !== undefined;
	return sameForm && !strayYear && staysInList ? number : undefined;
}

function prNumbers(tokens: readonly string[]): number[] {
	const numbers: number[] = [];
	let index = 0;
	while (index < tokens.length) {
		const label = tokens[index];
		if (label === "pr" || label === "prs") index++;
		let number = prNumber(tokens[index] ?? "", tokens[index + 1]);
		if (number === undefined) break;
		while (number !== undefined) {
			numbers.push(number);
			index++;
			number = listedNumber(
				tokens[index - 1] ?? "",
				tokens[index] ?? "",
				tokens[index + 1],
			);
		}
		if (tokens[index] !== "and") break;
		index++;
	}
	return numbers;
}

const FULL_SEND_COMMAND = /^[/$](?:astack[:-])?full-send$/;
const RUN_FILLER = new Set([
	"ahead",
	"go",
	"it",
	"just",
	"now",
	"ok",
	"okay",
	"please",
	"pr",
	"the",
	"this",
	"yes",
]);

function isRunFiller(word: string): boolean {
	return RUN_FILLER.has(word) || prNumber(word) !== undefined;
}

const FULL_STOP_COMMAND = /^[/$]?(?:astack[:-])?full-stop$/;
const FULL_STOP_INVOKED = /^[/$](?:astack[:-])?full-stop$/;
const MERGE_WORD = /^(?:squash-)?merg(?:e|es|ing)$/;

function withholdsFullSend(clause: Clause): boolean {
	const { tokens } = clause;
	const stops = tokens.some(
		(token, index) =>
			FULL_STOP_COMMAND.test(token) ||
			(token === "full" && tokens[index + 1] === "stop"),
	);
	const grantsNoMerge = clauseGrant(clause, false).kind === "none";
	const keepsTheMerge =
		grantsNoMerge && tokens.some((token) => MERGE_WORD.test(token));
	const refuses = grantsNoMerge && tokens.some((token) => NEGATIONS.has(token));
	return stops || keepsTheMerge || refuses;
}

export interface Clause {
	readonly tokens: readonly string[];
	readonly question: boolean;
	readonly opensPrompt: boolean;
}

function handsMergeToAgent(
	before: readonly string[],
	after: readonly string[],
): boolean {
	const [owner, verb, ...agent] = before;
	const youToMerge = agent.join(" ") === "you to";
	const mergeToYou =
		agent.length === 0 && after[0] === "to" && after[1] === "you";
	return (
		owner === "i" &&
		HANDS_OVER.has(verb ?? "") &&
		(youToMerge || mergeToYou) &&
		!after.some((word) => HOLDS_BACK.has(word))
	);
}

function clauseGrant(
	{ tokens, question, opensPrompt }: Clause,
	fullSendAllowed: boolean,
): MergeGrant {
	const asksForFacts = question && ASKS_FOR_FACTS.test(tokens[0] ?? "");
	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index] ?? "";
		const fullSend =
			fullSendAllowed &&
			(FULL_SEND_COMMAND.test(token) ||
				(token === "full" && tokens[index + 1] === "send"));
		if (!fullSend && token !== "merge" && token !== "squash-merge") continue;
		const before = tokens.slice(0, index);
		if (fullSend) {
			const command = FULL_SEND_COMMAND.test(token);
			const invoked = opensPrompt && index === 0 && command;
			const others = [
				...tokens.slice(0, index),
				...tokens.slice(index + (command ? 1 : 2)),
			];
			const bare = !question && others.every(isRunFiller);
			if (invoked || bare) return { kind: "any" };
			continue;
		}
		if (asksForFacts) continue;
		const handedOver =
			!question && handsMergeToAgent(before, tokens.slice(index + 1));
		const refused =
			before.some((word) => OWNER_MERGES.has(word)) ||
			before.slice(-3).some((word) => BLOCKERS.has(word));
		if (refused && !handedOver) continue;
		if (
			tokens
				.slice(index + 1)
				.some((word) => NEGATIONS.has(word) || word === "myself")
		)
			continue;
		const after = tokens.slice(index + 1).filter((word) => !FILLER.has(word));
		if (NOT_A_PR_MERGE.has(after[0] ?? "")) continue;
		const numbers = prNumbers(after);
		if (numbers.length > 0) return { kind: "prs", numbers };
		if (
			after.some(
				(word, at) =>
					/(?:^#|\/pull\/)\d/.test(word) ||
					(/^\d+$/.test(word) && !COUNT_UNITS.test(after[at + 1] ?? "")),
			)
		)
			return NO_GRANT;
		return { kind: "any" };
	}
	return NO_GRANT;
}

export function joinGrants(a: MergeGrant, b: MergeGrant): MergeGrant {
	if (a.kind === "any" || b.kind === "any") return { kind: "any" };
	if (a.kind === "none") return b;
	if (b.kind === "none") return a;
	return { kind: "prs", numbers: [...new Set([...a.numbers, ...b.numbers])] };
}

export function clausesOf(prompt: string): readonly Clause[] {
	return prose(prompt)
		.replace(
			/(\d),\s*(?:and\s+)?(?=(?:prs?\s+)?(?:#?\d|https?:\/\/))/g,
			"$1 and ",
		)
		.split(/(?<=[!?\n])|(?<=[.:])(?=\s|$)/)
		.flatMap((sentence) =>
			sentence
				.split(/[!?;,\n]+|[.:](?=\s|$)|\s+(?:but|then)\s+/)
				.map((text) => ({
					tokens: words(text),
					question: sentence.trimEnd().endsWith("?"),
				})),
		)
		.filter(({ tokens }) => tokens.length > 0)
		.map((clause, index) => ({ ...clause, opensPrompt: index === 0 }));
}

export function mergeGrantIn(prompt: string): MergeGrant {
	const clauses = clausesOf(prompt);
	const fullSendAllowed = !clauses.some(withholdsFullSend);
	if (
		clauses.some(
			({ tokens }, index) =>
				index > 0 &&
				NEGATIONS.has(tokens[0] ?? "") &&
				(tokens.length === 1 ||
					["yet", "now", "until", "before"].includes(tokens[1] ?? "")),
		)
	)
		return NO_GRANT;
	return clauses
		.map((clause) => clauseGrant(clause, fullSendAllowed))
		.reduce(joinGrants, NO_GRANT);
}

function bareFullStop({ tokens }: Clause): boolean {
	const index = tokens.findIndex(
		(token, at) => token === "full" && tokens[at + 1] === "stop",
	);
	return (
		index >= 0 &&
		[...tokens.slice(0, index), ...tokens.slice(index + 2)].every(isRunFiller)
	);
}

export function startsFullStop(prompt: string): boolean {
	const clauses = clausesOf(prompt);
	if (FULL_STOP_INVOKED.test(clauses[0]?.tokens[0] ?? "")) return true;
	const [instruction, ...more] = clauses.filter(
		({ tokens }) => !tokens.every(isRunFiller),
	);
	return (
		instruction !== undefined &&
		more.length === 0 &&
		!clauses.some(({ question }) => question) &&
		bareFullStop(instruction)
	);
}

export function grantCovers(grant: MergeGrant, number: number): boolean {
	switch (grant.kind) {
		case "none":
			return false;
		case "any":
			return true;
		case "prs":
			return grant.numbers.includes(number);
	}
}

export type FullStopRecord = "present" | "absent" | "unknown";
