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
	"approval",
	"approve",
	"approved",
	"ask",
	"before",
	"first",
	"hold",
	"if",
	"let",
	"my",
	"once",
	"only",
	"pending",
	"till",
	"unless",
	"until",
	"wait",
	"when",
]);

const CONDITION_OPENERS = new Set(["after", "if", "once", "when"]);
const GREEN_CI = /^(?:green|(?:ci|checks) (?:(?:is|are) )?(?:pass|green))$/;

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
const PR_LABELS = new Set(["pr", "prs"]);

function joinedNumbers(tokens: readonly string[]): number[] {
	const numbers: number[] = [];
	let index = 0;
	while (index < tokens.length) {
		if (PR_LABELS.has(tokens[index] ?? "")) index++;
		const number = prNumber(tokens[index] ?? "", tokens[index + 1]);
		if (number === undefined) break;
		numbers.push(number);
		if (tokens[index + 1] !== "and") break;
		index += 2;
	}
	return numbers;
}

function extendsList(previous: string, token: string): boolean {
	const sameForm = /^\d/.test(previous) === /^\d/.test(token);
	return sameForm && (YEAR.test(previous) || !YEAR.test(token));
}

function spacedNumbers(tokens: readonly string[]): number[] | undefined {
	const listed: string[] = [];
	let index = 0;
	while (index < tokens.length) {
		const token = tokens[index] ?? "";
		const next = tokens[index + 1] ?? "";
		const joins = token === "and" && (PR_LABELS.has(next) || /\d/.test(next));
		if (prNumber(token) !== undefined) listed.push(token);
		else if (!PR_LABELS.has(token) && !joins) break;
		index++;
	}
	const end = tokens[index];
	const wholeList =
		(end === undefined || LIST_ENDS.has(end)) &&
		listed.every(
			(token, at) => at === 0 || extendsList(listed[at - 1] ?? "", token),
		);
	return wholeList
		? listed.flatMap((token) => prNumber(token) ?? [])
		: undefined;
}

function prNumbers(tokens: readonly string[]): number[] {
	const joined = joinedNumbers(tokens);
	return joined.length === 0 ? joined : (spacedNumbers(tokens) ?? joined);
}

const REFUSED_LIST = new Set([...PR_LABELS, "and", "merge", "nor", "or"]);

function refusedNumbers({ tokens }: Clause): number[] {
	const refusal = tokens.findIndex((token) => NEGATIONS.has(token));
	if (refusal < 0) return [];
	const named = tokens.slice(refusal + 1);
	const end = named.findIndex(
		(token) => !REFUSED_LIST.has(token) && prNumber(token) === undefined,
	);
	return named
		.slice(0, end < 0 ? named.length : end)
		.flatMap((token) => prNumber(token) ?? []);
}

function withoutRefused(
	grant: MergeGrant,
	at: number,
	lastRefusal: ReadonlyMap<number, number>,
): MergeGrant {
	if (grant.kind !== "prs") return grant;
	const numbers = grant.numbers.filter(
		(number) => (lastRefusal.get(number) ?? -1) <= at,
	);
	return numbers.length > 0 ? { kind: "prs", numbers } : NO_GRANT;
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

const APPROVAL_CONDITION =
	/(?:^| )(?:after|if|once|only|pending|soon|wait|when)(?= |$)/;
const APPROVAL =
	/ (?:i(?:'\w+)?|owner|approv(?:e|es|ed|als?)|sign(?:s|ed)? off|my (?:go|go-ahead|ok|okay|review|word))(?= (?!comments?\b)|$)|\bwait for me\b/;

function awaitsApproval(tokens: readonly string[]): boolean {
	const text = tokens.join(" ");
	const condition = APPROVAL_CONDITION.exec(text);
	return condition !== null && APPROVAL.test(text.slice(condition.index));
}

function addsNoCondition(tokens: readonly string[]): boolean {
	const said = tokens.filter((word) => !FILLER.has(word));
	const opener = said.findIndex((word) => CONDITION_OPENERS.has(word));
	const plain = opener < 0 ? said : said.slice(0, opener);
	return (
		plain.every(
			(word) => isRunFiller(word) || word === "and" || word === "prs",
		) &&
		(opener < 0 || GREEN_CI.test(said.slice(opener + 1).join(" ")))
	);
}

const FULL_STOP_COMMAND = /^[/$]?(?:astack[:-])?full-stop$/;
const FULL_STOP_INVOKED = /^[/$](?:astack[:-])?full-stop$/;
const MERGE_WORD = /^(?:squash-)?merg(?:e|es|ing)$/;

function withholdsFullSend(clause: Clause, prompt: readonly Clause[]): boolean {
	const { tokens } = clause;
	const stops = tokens.some(
		(token, index) =>
			FULL_STOP_COMMAND.test(token) ||
			(token === "full" && tokens[index + 1] === "stop"),
	);
	const grantsNoMerge = clauseGrant(clause, prompt, false).kind === "none";
	const keepsTheMerge =
		grantsNoMerge && tokens.some((token) => MERGE_WORD.test(token));
	const refuses = grantsNoMerge && tokens.some((token) => NEGATIONS.has(token));
	return stops || keepsTheMerge || refuses;
}

export interface Clause {
	readonly tokens: readonly string[];
	readonly question: boolean;
	readonly opensPrompt: boolean;
	readonly sentence: number;
	readonly awaitsApproval: boolean;
}

function handsMergeToAgent(
	clause: Clause,
	mergeAt: number,
	prompt: readonly Clause[],
): boolean {
	const [owner, verb, ...agent] = clause.tokens.slice(0, mergeAt);
	const after = clause.tokens.slice(mergeAt + 1);
	const youToMerge = agent.join(" ") === "you to";
	const mergeToYou =
		agent.length === 0 && after[0] === "to" && after[1] === "you";
	return (
		!clause.question &&
		owner === "i" &&
		HANDS_OVER.has(verb ?? "") &&
		(youToMerge || mergeToYou) &&
		addsNoCondition(mergeToYou ? after.slice(2) : after) &&
		prompt.every(
			(other) =>
				other === clause ||
				addsNoCondition(other.tokens) ||
				(other.sentence !== clause.sentence &&
					!other.tokens.some((word) => HOLDS_BACK.has(word))),
		)
	);
}

function clauseGrant(
	clause: Clause,
	prompt: readonly Clause[],
	fullSendAllowed: boolean,
): MergeGrant {
	const { tokens, question, opensPrompt } = clause;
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
		if (asksForFacts || clause.awaitsApproval) continue;
		const refused =
			before.some((word) => OWNER_MERGES.has(word)) ||
			before.slice(-3).some((word) => BLOCKERS.has(word));
		if (refused && !handsMergeToAgent(clause, index, prompt)) continue;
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
		.flatMap((sentence, position) => {
			const parts = sentence
				.split(/[!?;,\n]+|[.:](?=\s|$)|\s+(?:but|then)\s+/)
				.map(words);
			const held = parts.some(awaitsApproval);
			return parts.map((tokens) => ({
				tokens,
				question: sentence.trimEnd().endsWith("?"),
				sentence: position,
				awaitsApproval: held,
			}));
		})
		.filter(({ tokens }) => tokens.length > 0)
		.map((clause, index) => ({ ...clause, opensPrompt: index === 0 }));
}

export function mergeGrantIn(prompt: string): MergeGrant {
	const clauses = clausesOf(prompt);
	const fullSendAllowed = !clauses.some((clause) =>
		withholdsFullSend(clause, clauses),
	);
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
	const lastRefusal = new Map(
		clauses.flatMap((clause, at) =>
			refusedNumbers(clause).map((number) => [number, at] as const),
		),
	);
	return clauses
		.map((clause, at) =>
			withoutRefused(
				clauseGrant(clause, clauses, fullSendAllowed),
				at,
				lastRefusal,
			),
		)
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
