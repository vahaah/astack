import {
	type Clause,
	clausesOf,
	grantCovers,
	type MergeGrant,
	NEGATIONS,
} from "./grant.ts";

export const GRANT_HOURS = 24;
const GRANT_MS = GRANT_HOURS * 3_600_000;

export type EndCause = "hold" | "unread" | "machine";

export type LastingGrant = {
	readonly message: string | undefined;
	readonly repo: string | undefined;
	readonly prs: readonly { readonly number: number; readonly since: number }[];
	readonly ended: readonly {
		readonly number: number;
		readonly cause: EndCause;
	}[];
};

export const NO_LASTING: LastingGrant = {
	message: undefined,
	repo: undefined,
	prs: [],
	ended: [],
};

export type OwnerPrompt = {
	readonly text: string;
	readonly grant: MergeGrant;
	readonly message: string;
	readonly repo: string | undefined;
	readonly branchPr: number | undefined;
	readonly readBefore: boolean;
	readonly fullStop: boolean;
	readonly now: number;
};

export type PrLife = {
	readonly createdAt: number;
	readonly closedOrReopenedAt: number | undefined;
};

export type WakeMerge = {
	readonly number: number;
	readonly repo: string | undefined;
	readonly newest: string | undefined;
	readonly now: number;
	readonly life: PrLife | undefined;
};

export type Refusal =
	| EndCause
	| "none"
	| "expired"
	| "reopened"
	| "newer"
	| "unknown";

const HOLD_STEM =
	/^(?:wait|hold|hang|paus|stop|cancel|revert|abort|halt|freez|delay|postpon|defer|undo|skip|clos|drop|scrap|scratch|forg[eo]t|withdr[ae]w|revok|disregard|ignor|draft|rollback|rethink|reconsider|redesign|rework|broke|block|wrong|mistak|doubt|unsure)/;
const HOLD_WORDS = new Set([
	...NEGATIONS,
	"actually",
	"after",
	"back",
	"before",
	"except",
	"first",
	"instead",
	"later",
	"leave",
	"meant",
	"mind",
	"myself",
	"neither",
	"nevermind",
	"none",
	"nope",
	"nor",
	"nothing",
	"nvm",
	"off",
	"only",
	"rather",
	"till",
	"tomorrow",
	"unless",
	"until",
]);
const NEGATED_VERB = /n't$/;
const OWNER_CHECK =
	/\b(?:i|i'll|i'd|me|my|we|we'll|let's)\b[^.!?\n]{0,60}\b(?:review|check|look|test|verify|confirm|approve|decide)\b/;
const GREEN_CI =
	"(?:only )?(?:when|once|if|after|as soon as) (?:(?:all|the|it|it's|its|they) )*(?:(?:ci|checks?|tests?) )?(?:(?:is|are) )?(?:green|pass(?:es)?)";
const AFTER_GREEN_CI = new RegExp(`\\b${GREEN_CI}\\b`, "g");
const LEAD =
	"(?:please|ok|okay|yes|just|now|go ahead|go|and|then|continue|proceed|agree|agreed|great|thanks)";
const PR_NAME =
	"(?:#?[1-9]\\d{0,6}|https://github\\.com/[\\w.-]+/[\\w.-]+/pull/[1-9]\\d{0,6})";
const PR_LIST = `(?:prs? )?${PR_NAME}(?:(?: and)?(?: prs?)? ${PR_NAME})*`;
const ASKS_AGENT = `(?:can|could) you (?:${LEAD} )*`;
const RELEASE = "and (?:then )?(?:release|publish)(?: it| v?\\d+(?:\\.\\d+)+)?";
const MERGE_ORDER = new RegExp(
	`^(?:${LEAD} )*(${ASKS_AGENT})?(?:squash-)?merge(?: (${PR_LIST}|it|(?:this|the)(?: current)?(?: pr)?))?(?: now| please)*(?: ${GREEN_CI})?(?: ${RELEASE})?(?: now| please)*$`,
);
const TYPOGRAPHY: Readonly<Record<string, string>> = {
	"’": "'",
	"‘": "'",
	"“": '"',
	"”": '"',
	"–": "-",
	"—": "-",
	"…": " ",
	"•": " ",
	"→": " ",
	"\u00a0": " ",
};
const OTHER_SCRIPT = /[^\s\x20-\x7e]/;
const MERGE_WORD = /^merg/;
const REPO_WORD = /\brepo(?:s|sitory|sitories)?\b/;
const PR_WORD = /^prs?$/;
const PR_NUMBER = /^(?:#?|https:\/\/\S+\/pull\/)([1-9]\d{0,6})$/;

function plainText(text: string): string {
	return text
		.toLowerCase()
		.replace(/[’‘“”–—…•→\u00a0]/g, (mark) => TYPOGRAPHY[mark] ?? mark);
}

function wordsOf(text: string): readonly string[] {
	return text.split(/[^a-z0-9']+/).filter((word) => word !== "");
}

function holds(text: string): boolean {
	const plain = plainText(text).replace(AFTER_GREEN_CI, " ");
	const words = wordsOf(plain);
	return (
		words.length === 0 ||
		OTHER_SCRIPT.test(plain) ||
		OWNER_CHECK.test(plain) ||
		words.some(
			(word) =>
				HOLD_WORDS.has(word) || HOLD_STEM.test(word) || NEGATED_VERB.test(word),
		)
	);
}

function saysMerge({ tokens }: Clause): boolean {
	return tokens.some((token) =>
		wordsOf(token).some((word) => MERGE_WORD.test(word)),
	);
}

function numbersIn(tokens: readonly string[]): readonly number[] {
	return tokens.flatMap((token) => {
		const number = PR_NUMBER.exec(token)?.[1];
		return number === undefined ? [] : [Number(number)];
	});
}

function mergeOrder({
	tokens,
	question,
}: Clause): readonly number[] | undefined {
	const order = MERGE_ORDER.exec(tokens.join(" "));
	return order && (!question || order[1] !== undefined)
		? numbersIn(tokens)
		: undefined;
}

function namesOtherRepo(text: string, repo: string): boolean {
	const plain = plainText(text);
	const link = `https://github.com/${repo.toLowerCase()}/pull/`;
	return (
		REPO_WORD.test(plain) ||
		plain
			.split(/[\s,;()<>[\]"]+/)
			.some(
				(word) =>
					word.includes("/") &&
					!(
						word.startsWith(link) &&
						/^\d+[.!?:]*$/.test(word.slice(link.length))
					),
			)
	);
}

export function wantsBranchPr({ text, grant }: OwnerPrompt): boolean {
	const clauses = clausesOf(text);
	const others = clauses.filter((clause) => mergeOrder(clause) === undefined);
	return (
		grant.kind === "any" &&
		clauses.length - others.length === 1 &&
		!/\d/.test(text) &&
		!holds(text) &&
		!others.some(
			(clause) =>
				saysMerge(clause) || clause.tokens.some((token) => PR_WORD.test(token)),
		)
	);
}

function namedPrs(prompt: OwnerPrompt): readonly number[] {
	const { text, grant, repo, branchPr } = prompt;
	if (repo === undefined || holds(text) || namesOtherRepo(text, repo))
		return [];
	const listed = clausesOf(text)
		.flatMap((clause) => mergeOrder(clause) ?? [])
		.filter((number) => grantCovers(grant, number));
	if (listed.length > 0) return listed;
	return branchPr !== undefined && wantsBranchPr(prompt) ? [branchPr] : [];
}

export function endLasting(
	grant: LastingGrant,
	cause: EndCause,
	ends: (number: number) => boolean = () => true,
): LastingGrant {
	const gone = grant.prs.flatMap(({ number }) =>
		ends(number) ? [number] : [],
	);
	return {
		...grant,
		prs: grant.prs.filter(({ number }) => !gone.includes(number)),
		ended: [
			...grant.ended.filter(({ number }) => !gone.includes(number)),
			...gone.map((number) => ({ number, cause })),
		],
	};
}

function keptBy(grant: LastingGrant, prompt: OwnerPrompt): LastingGrant {
	const { text, repo, readBefore, fullStop } = prompt;
	if (grant.repo !== repo) return { ...NO_LASTING, repo };
	if (!readBefore) return endLasting(grant, "unread");
	const statements = clausesOf(text).filter(({ question }) => !question);
	const withdraws = statements.some(
		(clause) =>
			saysMerge(clause) &&
			(prompt.grant.kind === "none" || mergeOrder(clause) === undefined),
	);
	if (fullStop || holds(text) || withdraws) return endLasting(grant, "hold");
	const named = new Set(statements.flatMap(({ tokens }) => numbersIn(tokens)));
	return endLasting(grant, "hold", (number) => named.has(number));
}

export function nextLasting(
	grant: LastingGrant,
	prompt: OwnerPrompt,
): LastingGrant {
	const { message, repo, fullStop, now } = prompt;
	const kept = keptBy(grant, prompt);
	const added = new Set(fullStop ? [] : namedPrs(prompt));
	return {
		message,
		repo,
		prs: [
			...kept.prs.filter(({ number }) => !added.has(number)),
			...[...added].map((number) => ({ number, since: now })),
		],
		ended: kept.ended.filter(({ number }) => !added.has(number)),
	};
}

export function refusal(
	grant: LastingGrant,
	merge: WakeMerge,
): Refusal | undefined {
	const { number, repo, newest, now, life } = merge;
	if (repo === undefined || grant.repo?.toLowerCase() !== repo.toLowerCase())
		return "none";
	const held = grant.prs.find((pr) => pr.number === number);
	if (held === undefined)
		return grant.ended.find((pr) => pr.number === number)?.cause ?? "none";
	if (newest === undefined || newest !== grant.message) return "unread";
	if (now < held.since || now - held.since >= GRANT_MS) return "expired";
	if (life === undefined) return "unknown";
	if (life.createdAt > held.since) return "newer";
	return life.closedOrReopenedAt !== undefined &&
		life.closedOrReopenedAt >= held.since
		? "reopened"
		: undefined;
}

export function coversWake(grant: LastingGrant, merge: WakeMerge): boolean {
	return refusal(grant, merge) === undefined;
}
