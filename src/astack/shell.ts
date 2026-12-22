import { basename, resolve } from "node:path";
import { absoluteIn } from "./absolute-path.ts";

export interface Word {
	value: string;
	dynamic: boolean;
	expands?: boolean;
	splits?: boolean;
	quoted?: boolean;
	tilde?: boolean;
}

export interface Redirect {
	op: string;
	fd: number;
	target: Word;
}

type TextSpan = { readonly start: number; readonly end: number };

export interface SimpleCommand {
	words: Word[];
	stdin: string | undefined;
	stdinDynamic?: boolean;
	stdinFrom?: "heredoc" | "quoted heredoc" | "here-string";
	stdinSources?: number;
	stdinSpan?: TextSpan;
	redirects: Redirect[];
	substitutions?: string[];
	piped?: boolean;
	wholeStage?: boolean;
	background?: boolean;
	andOr?: AndOr;
	chain?: number;
	nested?: boolean;
	enters?: number;
	exits?: number;
}

export type AndOr = "&&" | "||";

const OPENS = new Set(["if", "while", "until", "for", "select", "case", "{"]);
const CLOSES = new Set(["fi", "done", "esac", "}"]);

function commandPosition(words: readonly Word[]): boolean {
	return (
		words.every(
			(word) =>
				!word.dynamic && word.quoted !== true && RESERVED.has(word.value),
		) ||
		(words.length === 2 &&
			words[0]?.quoted !== true &&
			words[0]?.value === "function")
	);
}

const LITERAL_AFTER_DOLLAR = /[ \t\n;&|<>)"]/;

function dollarExpands(next: string | undefined): boolean {
	return next !== undefined && !LITERAL_AFTER_DOLLAR.test(next);
}

const EXPANDS_IN_HEREDOC = /[$`\\]/;
const DEFINES_COMMAND =
	/\bfunction\b|\balias\b|\(\s*\)\s*[{(]|(?:^|[\s;&|(])[A-Za-z_][\w.-]*\s*\(\s*\)/;

const UNQUOTED_EXPANSION = /[*?]|\[[^\]]*\]|\{[^{}]*(?:,|\.\.)[^{}]*\}/;

const STDIN_FD = 0;
const STDOUT_FD = 1;

type CaseFrame =
	| { readonly phase: "subject" | "in" | "body" }
	| { phase: "pattern"; parens: number; started: boolean };

function patternFrame(): CaseFrame {
	return { phase: "pattern", parens: 0, started: false };
}

const ARM_END = /^(?:;;&|;;|;&)/;

function isWord(word: Word | undefined, value: string): boolean {
	return word !== undefined && !word.dynamic && word.value === value;
}

function isKeyword(word: Word | undefined, value: string): boolean {
	return isWord(word, value) && word?.quoted !== true;
}

type Expansion = {
	readonly end: number;
	readonly text: string;
	readonly splits: boolean;
};

const SPECIAL_PARAMETER = /^[?#$!*@0-9-]/;
const NAME = /^[A-Za-z_]\w*/;
const UNSAFE_IN_BRACES = /["'`\\]|\$\(/;
const SPLITS_IN_QUOTES = /[@()=~^]/;

function bracedLength(rest: string): number | undefined {
	let depth = 0;
	for (let at = 0; at < rest.length; at++) {
		if (rest[at] === "{") depth++;
		if (rest[at] === "}") depth--;
		if (depth === 0) return at + 1;
	}
	return undefined;
}

function expansionAt(
	src: string,
	dollar: number,
	inQuotes: boolean,
): Expansion | undefined {
	const rest = src.slice(dollar + 1);
	const length = rest.startsWith("{")
		? bracedLength(rest)
		: (SPECIAL_PARAMETER.exec(rest) ?? NAME.exec(rest))?.[0].length;
	if (length === undefined) return undefined;
	const text = rest.slice(0, length);
	if (UNSAFE_IN_BRACES.test(text)) return undefined;
	return {
		end: dollar + 1 + length,
		text,
		splits: !inQuotes || rest[length] === "[" || SPLITS_IN_QUOTES.test(text),
	};
}

function hasUnquotedTilde(text: string, unquoted: string): boolean {
	const leading = (full: string, plain: string) =>
		(full === "~" && plain === "~") ||
		(full.startsWith("~/") && plain.startsWith("~/"));
	if (leading(text, unquoted)) return true;
	const eq = text.indexOf("=");
	const ueq = unquoted.indexOf("=");
	return (
		eq >= 0 && ueq >= 0 && leading(text.slice(eq + 1), unquoted.slice(ueq + 1))
	);
}

const OPENS_FILE = /^(?:>|>>|>\||&>|&>>|<>)$/;

function opensFile(redirect: Redirect): boolean {
	return (
		(OPENS_FILE.test(redirect.op) ||
			(redirect.op === ">&" && !isWord(redirect.target, "-"))) &&
		!isWord(redirect.target, "/dev/null")
	);
}

function opensOutput(simple: SimpleCommand): boolean {
	return simple.redirects.some(opensFile);
}

const HEREDOC_SUBSTITUTION =
	/^\$\(\s*cat\s*<<(-?)\s*(['"]?)([A-Za-z_][\w.-]*)\2[ \t]*\n([\s\S]*?)\n[ \t]*\3[ \t]*\n?\s*\)/;

function matchingParen(src: string, from: number): number {
	let depth = 1;
	let i = from;
	const cases: CaseFrame[] = [];
	let cmdStart = true;
	let token = "";
	let tokenQuoted = false;
	const hasToken = (): boolean => token !== "" || tokenQuoted;
	const flush = (): void => {
		if (!hasToken()) return;
		const frame = cases.at(-1);
		if (
			frame !== undefined &&
			!tokenQuoted &&
			token === "esac" &&
			((frame.phase === "pattern" && frame.parens === 0) ||
				(frame.phase === "body" && cmdStart))
		) {
			cases.pop();
			cmdStart = true;
		} else if (frame?.phase === "subject") {
			cases[cases.length - 1] = { phase: "in" };
		} else if (frame?.phase === "in") {
			if (!tokenQuoted && token === "in") {
				cases[cases.length - 1] = patternFrame();
				cmdStart = true;
			} else {
				cases.pop();
				cmdStart = false;
			}
		} else if (frame?.phase === "pattern") {
			frame.started = true;
		} else {
			if (!tokenQuoted && cmdStart && token === "case") {
				cases.push({ phase: "subject" });
			} else if (!tokenQuoted && cmdStart && RESERVED.has(token)) {
				cmdStart = true;
			} else {
				cmdStart = false;
			}
		}
		token = "";
		tokenQuoted = false;
	};
	while (i < src.length && depth > 0) {
		const c = src[i] ?? "";
		if (c === "\\") {
			if (src[i + 1] !== "\n") {
				token += src[i + 1] ?? "";
				tokenQuoted = true;
			}
			i += 2;
			continue;
		}
		if (c === "'") {
			const close = src.indexOf("'", i + 1);
			token += src.slice(i + 1, close < 0 ? src.length : close);
			tokenQuoted = true;
			i = close < 0 ? src.length : close + 1;
			continue;
		}
		if (c === '"') {
			tokenQuoted = true;
			i++;
			while (i < src.length && src[i] !== '"') {
				if (src[i] === "\\" && i + 1 < src.length) {
					i += 2;
					continue;
				}
				if (src[i] === "$" && src[i + 1] === "(") {
					i = matchingParen(src, i + 2);
					continue;
				}
				i++;
			}
			if (i < src.length) i++;
			token += '"';
			continue;
		}
		if (c === "#" && !hasToken()) {
			const eol = src.indexOf("\n", i);
			i = eol < 0 ? src.length : eol;
			continue;
		}
		if (c === " " || c === "\t") {
			flush();
			i++;
			continue;
		}
		if (c === "\n") {
			flush();
			cmdStart = true;
			i++;
			continue;
		}
		if (c === "$" && src[i + 1] === "(") {
			token += "$";
			i = matchingParen(src, i + 2);
			continue;
		}
		const opened = cases.at(-1);
		if (opened?.phase === "pattern" && c === "(") {
			if (opened.started || hasToken()) opened.parens++;
			opened.started = true;
			flush();
			i++;
			continue;
		}
		if (c === ";" || c === "|" || c === "&" || c === "(" || c === ")") flush();
		const frame = cases.at(-1);
		if (frame?.phase === "pattern" && c === "|") {
			i++;
			continue;
		}
		if (frame?.phase === "pattern" && c === ")") {
			if (frame.parens > 0) frame.parens--;
			else {
				cases[cases.length - 1] = { phase: "body" };
				cmdStart = true;
			}
			i++;
			continue;
		}
		if (c === ";" && frame?.phase === "body") {
			const armEnd = ARM_END.exec(src.slice(i));
			if (armEnd) {
				cases[cases.length - 1] = patternFrame();
				cmdStart = true;
				i += armEnd[0].length;
				continue;
			}
		}
		if (c === ";" || c === "|" || c === "&") {
			cmdStart = true;
			i++;
			continue;
		}
		if (c === "(") {
			depth++;
			cmdStart = true;
			i++;
			continue;
		}
		if (c === ")") {
			depth--;
			cmdStart = true;
			i++;
			continue;
		}
		token += c;
		i++;
	}
	return i;
}

function stripTabs(body: string, strip: boolean): string {
	return strip ? body.replace(/^\t+/gm, "") : body;
}

export type LiteralVariables = ReadonlyMap<string, string>;

const NO_LITERALS: LiteralVariables = new Map();
const CHANGES_EXPANSION = /[[:]/;

function literalValue(
	src: string,
	expansion: Expansion | undefined,
	literals: LiteralVariables,
): string | undefined {
	return expansion === undefined ||
		CHANGES_EXPANSION.test(src[expansion.end] ?? "")
		? undefined
		: literals.get(expansion.text.replace(/^\{(\w+)\}$/, "$1"));
}

export function parseShell(
	src: string,
	literals: LiteralVariables = NO_LITERALS,
): SimpleCommand[] {
	const commands: SimpleCommand[] = [];
	let words: Word[] = [];
	let word: Word | undefined;
	let pendingHeredocs: {
		tag: string;
		strip: boolean;
		quoted: boolean;
		command: SimpleCommand | undefined;
	}[] = [];
	let substitutions: string[] = [];
	let redirectNext: Omit<Redirect, "target"> | undefined;
	let hereStringNext: SimpleCommand | undefined;
	let current: SimpleCommand = {
		words,
		stdin: undefined,
		redirects: [],
		substitutions,
	};
	let i = 0;
	let unquoted = "";
	let link: AndOr | undefined;
	let chain = 0;
	let depth = 0;
	let parens = 0;
	let pendingEnters = 0;
	let pendingExits = 0;
	const caseFrames: CaseFrame[] = [];

	const append = (text: string, dynamic = false): void => {
		word ??= { value: "", dynamic: false };
		word.value += text;
		if (dynamic) word.dynamic = true;
	};
	const splits = (): void => {
		if (word) word.splits = true;
	};
	const quoted = (): void => {
		word ??= { value: "", dynamic: false };
		word.quoted = true;
	};
	const closesCase = (closing: Word): boolean => {
		const frame = caseFrames.at(-1);
		return (
			frame !== undefined &&
			isKeyword(closing, "esac") &&
			((frame.phase === "pattern" && frame.parens === 0) ||
				(frame.phase === "body" && commandPosition(words)))
		);
	};
	const enterPhase = (frame: CaseFrame): void => {
		caseFrames.pop();
		caseFrames.push(frame);
	};
	const endWord = (): void => {
		if (!word) return;
		if (UNQUOTED_EXPANSION.test(unquoted)) word.expands = true;
		if (hasUnquotedTilde(word.value, unquoted)) word.tilde = true;
		unquoted = "";
		const frame = caseFrames.at(-1);
		if (hereStringNext) {
			hereStringNext.stdin = word.value;
			hereStringNext.stdinFrom = "here-string";
			if (word.dynamic) hereStringNext.stdinDynamic = true;
			hereStringNext = undefined;
		} else if (redirectNext) {
			const fdDup =
				(redirectNext.op === ">&" || redirectNext.op === "<&") &&
				!word.dynamic &&
				word.quoted !== true &&
				/^\d+$/.test(word.value);
			if (!fdDup) current.redirects.push({ ...redirectNext, target: word });
			redirectNext = undefined;
		} else if (closesCase(word)) {
			caseFrames.pop();
			depth = Math.max(0, depth - 1);
			current.nested = true;
			words.push(word);
		} else if (frame?.phase === "subject") {
			words.push(word);
			enterPhase({ phase: "in" });
		} else if (frame?.phase === "in") {
			if (isKeyword(word, "in")) {
				enterPhase(patternFrame());
				if (words.length > 0) words.push(word);
			} else {
				caseFrames.pop();
				depth = Math.max(0, depth - 1);
				words.push(word);
			}
		} else if (frame?.phase === "pattern") {
			frame.started = true;
		} else {
			if (!word.dynamic && word.quoted !== true && commandPosition(words)) {
				if (OPENS.has(word.value)) depth++;
				if (CLOSES.has(word.value)) depth = Math.max(0, depth - 1);
				if (OPENS.has(word.value) || CLOSES.has(word.value))
					current.nested = true;
				if (word.value === "case") caseFrames.push({ phase: "subject" });
			}
			words.push(word);
		}
		word = undefined;
	};
	let groupStdin = false;
	const readsStdin = (command: SimpleCommand, readable: boolean): void => {
		command.stdinSources = (command.stdinSources ?? 0) + 1;
		if (command.stdinSources > 1 || !readable) command.stdinDynamic = true;
	};
	const redirectFd = (fallback: number): number => {
		if (
			!word ||
			word.dynamic ||
			word.quoted === true ||
			!/^\d+$/.test(word.value)
		)
			return fallback;
		const fd = Number(word.value);
		word = undefined;
		unquoted = "";
		return fd;
	};
	const endCommand = (): void => {
		endWord();
		const named = words.filter(
			(one) => one.dynamic || !RESERVED.has(one.value),
		);
		const program = named.findIndex(
			(one) => one.dynamic || !EXEC_PREFIXES.has(one.value),
		);
		const rest = program < 0 ? [] : named.slice(program);
		const redirected =
			(current.stdinSources ?? 0) > (current.piped === true ? 1 : 0);
		if (
			(current.stdinSources !== undefined &&
				(rest.length === 0 ||
					(rest.length === 1 &&
						!rest[0]?.dynamic &&
						rest[0]?.value === "exec"))) ||
			(redirected &&
				words.some(
					(one) =>
						!one.dynamic && (one.value === "exec" || one.value === "eval"),
				))
		)
			groupStdin = true;
		if (words.length > 0 || substitutions.length > 0 || opensOutput(current)) {
			if (current.piped !== true) {
				if (link !== "&&") chain++;
				if (link !== undefined) current.andOr = link;
			}
			current.chain = chain;
			if (depth > 0) current.nested = true;
			if (pendingExits > 0) {
				current.exits = pendingExits;
				pendingExits = 0;
			}
			if (pendingEnters > 0) {
				current.enters = pendingEnters;
				pendingEnters = 0;
			}
			commands.push(current);
			link = undefined;
		}
		words = [];
		substitutions = [];
		current = { words, stdin: undefined, redirects: [], substitutions };
	};
	const parenBody = (): void => {
		const end = matchingParen(src, i + 2);
		substitutions.push(src.slice(i + 2, src[end - 1] === ")" ? end - 1 : end));
		i = end;
		append("", true);
	};
	const backtickBody = (): void => {
		const close = src.indexOf("`", i + 1);
		substitutions.push(src.slice(i + 1, close < 0 ? src.length : close));
		i = close < 0 ? src.length : close + 1;
		append("", true);
	};
	const substitution = (): void => {
		const heredoc = HEREDOC_SUBSTITUTION.exec(src.slice(i));
		if (heredoc) {
			const body = stripTabs(heredoc[4] ?? "", heredoc[1] === "-");
			append(body, heredoc[2] === "" && EXPANDS_IN_HEREDOC.test(body));
			i += heredoc[0].length;
			return;
		}
		parenBody();
	};

	let stageEmpty = false;
	while (i < src.length) {
		const c = src[i] ?? "";
		if (c !== "\n" && c !== " " && c !== "\t" && (c !== "#" || word))
			stageEmpty = false;
		if (c === "\n") {
			if (current.piped !== true || !stageEmpty) endCommand();
			i++;
			for (const doc of pendingHeredocs) {
				const lines: string[] = [];
				const start = i;
				let end = i;
				while (i < src.length) {
					const eol = src.indexOf("\n", i);
					const line = src.slice(i, eol < 0 ? src.length : eol);
					i = eol < 0 ? src.length : eol + 1;
					if ((doc.strip ? line.replace(/^\t+/, "") : line) === doc.tag) break;
					lines.push(line);
					end = i;
				}
				const { command } = doc;
				if (command === undefined) continue;
				command.stdin = stripTabs(lines.join("\n"), doc.strip);
				command.stdinSpan = { start, end };
				command.stdinFrom = doc.quoted ? "quoted heredoc" : "heredoc";
				if (!doc.quoted && EXPANDS_IN_HEREDOC.test(command.stdin))
					command.stdinDynamic = true;
			}
			pendingHeredocs = [];
			continue;
		}
		if (c === " " || c === "\t") {
			endWord();
			i++;
			continue;
		}
		if (c === "#" && !word) {
			const eol = src.indexOf("\n", i);
			i = eol < 0 ? src.length : eol;
			continue;
		}
		if (c === "\\") {
			if (src[i + 1] !== "\n") {
				append(src[i + 1] ?? "");
				quoted();
			}
			i += 2;
			continue;
		}
		if (c === "'") {
			quoted();
			const close = src.indexOf("'", i + 1);
			append(src.slice(i + 1, close < 0 ? src.length : close));
			i = close < 0 ? src.length : close + 1;
			continue;
		}
		if (c === '"') {
			quoted();
			i++;
			while (i < src.length && src[i] !== '"') {
				const d = src[i] ?? "";
				if (d === "\\" && /["\\$`\n]/.test(src[i + 1] ?? "")) {
					if (src[i + 1] !== "\n") append(src[i + 1] ?? "");
					i += 2;
				} else if (d === "$" && src[i + 1] === "(") {
					substitution();
				} else if (d === "$" && dollarExpands(src[i + 1])) {
					const expansion = expansionAt(src, i, true);
					const literal = literalValue(src, expansion, literals);
					append(literal ?? expansion?.text ?? "", literal === undefined);
					if (
						literal === undefined &&
						(expansion === undefined || expansion.splits)
					)
						splits();
					i = expansion?.end ?? i + 1;
				} else if (d === "`") {
					backtickBody();
				} else {
					append(d);
					i++;
				}
			}
			i++;
			continue;
		}
		if (c === "$" && src[i + 1] === "(") {
			substitution();
			splits();
			continue;
		}
		if (c === "$" && src[i + 1] === "'") {
			quoted();
			const close = src.indexOf("'", i + 2);
			append(
				src
					.slice(i + 2, close < 0 ? src.length : close)
					.replace(/\\n/g, "\n")
					.replace(/\\t/g, "\t"),
			);
			i = close < 0 ? src.length : close + 1;
			continue;
		}
		if (c === "$" && src[i + 1] === '"') {
			quoted();
			i++;
			continue;
		}
		if (c === "$" && dollarExpands(src[i + 1])) {
			const expansion = expansionAt(src, i, false);
			const literal = literalValue(src, expansion, literals);
			append(literal ?? expansion?.text ?? "", literal === undefined);
			if (literal === undefined) {
				splits();
				if (expansion?.text.startsWith("{")) unquoted += expansion.text;
			}
			i = expansion?.end ?? i + 1;
			continue;
		}
		if (c === "`") {
			backtickBody();
			splits();
			continue;
		}
		const opened = caseFrames.at(-1);
		if (opened?.phase === "pattern" && c === "(") {
			if (opened.started || word !== undefined) opened.parens++;
			opened.started = true;
			endWord();
			i++;
			continue;
		}
		if (c === ";" || c === "|" || c === "(" || c === ")") endWord();
		const pattern = caseFrames.at(-1);
		if (pattern?.phase === "pattern" && c === "|") {
			i++;
			continue;
		}
		if (pattern?.phase === "pattern" && c === ")") {
			if (pattern.parens > 0) pattern.parens--;
			else {
				endCommand();
				enterPhase({ phase: "body" });
			}
			i++;
			continue;
		}
		const armEnd =
			c === ";" &&
			caseFrames.at(-1)?.phase === "body" &&
			ARM_END.exec(src.slice(i));
		if (armEnd) {
			endCommand();
			link = undefined;
			enterPhase(patternFrame());
			i += armEnd[0].length;
			continue;
		}
		if (c === "|") {
			const stage = current;
			endCommand();
			if (src[i + 1] === "|") {
				link = "||";
				i += 2;
				continue;
			}
			if (
				commands.at(-1) === stage &&
				(stage.substitutions ?? []).length === 0 &&
				!RESERVED.has(stage.words[0]?.value ?? "")
			)
				stage.wholeStage = true;
			current.piped = true;
			readsStdin(current, true);
			stageEmpty = true;
			i += src[i + 1] === "&" ? 2 : 1;
			continue;
		}
		if (c === "&" && src[i + 1] === ">") {
			endWord();
			const op = src[i + 2] === ">" ? "&>>" : "&>";
			redirectNext = { op, fd: STDOUT_FD };
			i += op.length;
			continue;
		}
		if (c === "&") {
			const paired = src[i + 1] === "&";
			if (!paired) current.background = true;
			endCommand();
			link = paired ? "&&" : undefined;
			i += paired ? 2 : 1;
			continue;
		}
		if (c === ";") {
			endCommand();
			link = undefined;
			i++;
			continue;
		}
		if (c === "(") {
			endCommand();
			parens++;
			depth++;
			pendingEnters++;
			i++;
			continue;
		}
		if (c === ")") {
			endCommand();
			if (parens > 0) {
				parens--;
				depth = Math.max(0, depth - 1);
				if (pendingEnters > 0) pendingEnters--;
				else pendingExits++;
			}
			i++;
			continue;
		}
		if ((c === "<" || c === ">") && src[i + 1] === "(") {
			parenBody();
			splits();
			continue;
		}
		if (c === "<" && src.startsWith("<<<", i)) {
			const fd = redirectFd(STDIN_FD);
			endWord();
			readsStdin(current, fd === STDIN_FD);
			if (fd === STDIN_FD) hereStringNext = current;
			else redirectNext = { op: "<<<", fd };
			i += 3;
			continue;
		}
		const heredoc =
			c === "<"
				? /^<<(-?)\s*(['"]?)([A-Za-z_][\w.-]*)\2/.exec(src.slice(i))
				: null;
		if (heredoc) {
			const fd = redirectFd(STDIN_FD);
			endWord();
			readsStdin(current, fd === STDIN_FD);
			pendingHeredocs.push({
				tag: heredoc[3] ?? "",
				strip: heredoc[1] === "-",
				quoted: heredoc[2] !== "",
				command: fd === STDIN_FD ? current : undefined,
			});
			i += heredoc[0].length;
			continue;
		}
		if (c === "<" || c === ">") {
			const fd = redirectFd(c === "<" ? STDIN_FD : STDOUT_FD);
			endWord();
			const opStart = i;
			while (src[i] === "<" || src[i] === ">" || src[i] === "&") i++;
			if (src[i] === "|" && src[i - 1] === ">") i++;
			if (fd === STDIN_FD) readsStdin(current, false);
			redirectNext = { op: src.slice(opStart, i), fd };
			continue;
		}
		append(c);
		unquoted += c;
		i++;
	}
	endCommand();
	if (groupStdin)
		for (const command of commands) {
			command.stdinDynamic = true;
			command.stdinSources = (command.stdinSources ?? 0) + 1;
		}
	return commands;
}

export const ENV_ASSIGNMENT = /^[A-Za-z_]\w*=/;

export function chainSteps(command: string): string[] {
	return parseShell(command).flatMap((simple) => {
		const word = simple.words.find(
			(candidate) =>
				!ENV_ASSIGNMENT.test(candidate.value) &&
				(candidate.dynamic || !RESERVED.has(candidate.value)),
		);
		if (word === undefined) return [];
		return [word.dynamic && word.value === "" ? "$" : word.value];
	});
}

export type Unreadable =
	| "folder"
	| "depth"
	| "body"
	| "stdin"
	| "wrapper"
	| "program";

type EnvRemoval =
	| { readonly kind: "all" }
	| { readonly kind: "name"; readonly name: string };

function removal(word?: Word): EnvRemoval {
	return word === undefined || word.dynamic
		? { kind: "all" }
		: { kind: "name", name: word.value };
}

export interface ShellStep {
	simple: SimpleCommand;
	env: Word[];
	unsetsEnv: readonly EnvRemoval[];
	words: Word[];
	values: string[];
	dir: string;
	unreadable: Unreadable | undefined;
	folderWord?: Word;
}

type Wrapper = {
	readonly flags?: readonly string[];
	readonly values?: readonly string[];
	readonly replace?: string;
	readonly assigns?: boolean;
	readonly unsets?: readonly string[];
	readonly resets?: boolean;
	readonly keeps?: readonly string[];
	readonly operands?: number;
	readonly feeds?: boolean;
	readonly numeric?: boolean;
};

const WRAPPERS: ReadonlyMap<string, Wrapper> = new Map([
	[
		"env",
		{
			flags: ["-", "-0", "-i", "--ignore-environment", "--null"],
			values: ["-u", "--unset"],
			assigns: true,
			unsets: ["-", "-i", "--ignore-environment", "-u", "--unset"],
		},
	],
	["command", { flags: ["-p"] }],
	["builtin", {}],
	["exec", { flags: ["-c", "-l"], values: ["-a"], unsets: ["-c"] }],
	["time", { flags: ["-p"] }],
	["nohup", {}],
	["nice", { values: ["-n", "--adjustment"], numeric: true }],
	[
		"timeout",
		{
			flags: ["-v", "--foreground", "--preserve-status", "--verbose"],
			values: ["-k", "-s", "--kill-after", "--signal"],
			operands: 1,
		},
	],
	[
		"sudo",
		{
			flags: [
				"-b",
				"-E",
				"-H",
				"-k",
				"-n",
				"-P",
				"-S",
				"--background",
				"--non-interactive",
				"--preserve-env",
				"--preserve-groups",
				"--reset-timestamp",
				"--set-home",
				"--stdin",
			],
			values: ["-g", "-u", "--group", "--user"],
			assigns: true,
			resets: true,
			keeps: ["-E", "--preserve-env"],
		},
	],
	["doas", { flags: ["-n"], values: ["-u"], resets: true }],
	["stdbuf", { values: ["-e", "-i", "-o", "--error", "--input", "--output"] }],
	[
		"xargs",
		{
			flags: [
				"-0",
				"-r",
				"-t",
				"-x",
				"--exit",
				"--no-run-if-empty",
				"--null",
				"--verbose",
			],
			values: [
				"-a",
				"-d",
				"-E",
				"-L",
				"-n",
				"-P",
				"-s",
				"--arg-file",
				"--delimiter",
				"--eof",
				"--max-args",
				"--max-chars",
				"--max-lines",
				"--max-procs",
			],
			replace: "-I",
			feeds: true,
		},
	],
]);

const RESERVED = new Set([
	"!",
	"{",
	"}",
	"do",
	"done",
	"elif",
	"else",
	"esac",
	"fi",
	"if",
	"then",
	"until",
	"while",
]);
const HEADERS = new Set(["case", "for", "select"]);
const SHELLS = new Set(["bash", "dash", "ksh", "sh", "zsh"]);
const EXEC_PREFIXES = new Set(["builtin", "command"]);
const FOLDER_MOVES = new Set(["cd", "popd", "pushd"]);
const MAX_DEPTH = 4;
const FED: Word = { value: "", dynamic: true, splits: true };

type Option = {
	readonly name: string;
	readonly width: number;
	readonly value: Word | undefined;
};

function attached(name: string, value: string): Option {
	return { name, width: 1, value: { value, dynamic: false } };
}

function readOption(
	wrapper: Wrapper,
	word: Word,
	next: Word | undefined,
): Option | undefined {
	if (word.dynamic) return undefined;
	const text = word.value;
	const flags = wrapper.flags ?? [];
	const valued = [
		...(wrapper.values ?? []),
		...(wrapper.replace ? [wrapper.replace] : []),
	];
	if (flags.includes(text)) return { name: text, width: 1, value: undefined };
	if (text.startsWith("--")) {
		const eq = text.indexOf("=");
		const name = eq < 0 ? text : text.slice(0, eq);
		if (eq >= 0)
			return flags.includes(name) || valued.includes(name)
				? attached(name, text.slice(eq + 1))
				: undefined;
		return valued.includes(name) && next
			? { name, width: 2, value: next }
			: undefined;
	}
	const name = text.slice(0, 2);
	if (valued.includes(name))
		return text.length > 2
			? attached(name, text.slice(2))
			: next && { name, width: 2, value: next };
	if (wrapper.numeric && /^-\d+$/.test(text))
		return { name: text, width: 1, value: undefined };
	return /^-[A-Za-z0-9]+$/.test(text) &&
		[...text.slice(1)].every((letter) => flags.includes(`-${letter}`))
		? { name: text, width: 1, value: undefined }
		: undefined;
}

type Plain = {
	readonly env: Word[];
	readonly unsetsEnv: readonly EnvRemoval[];
	readonly words: Word[];
	readonly unreadable: Unreadable | undefined;
	readonly execs: boolean;
};

function namesFlag(flags: readonly string[], name: string): boolean {
	return (
		flags.includes(name) ||
		(/^-[A-Za-z0-9]{2,}$/.test(name) &&
			[...name.slice(1)].some((letter) => flags.includes(`-${letter}`)))
	);
}

function fedWords(words: Word[], replace: string | undefined): Word[] {
	if (words.length === 0) return words;
	if (replace === undefined) return [...words, FED];
	return words.map((word) =>
		word.value.includes(replace)
			? { ...word, dynamic: true, splits: true }
			: word,
	);
}

function plainForm(raw: readonly Word[]): Plain {
	const env: Word[] = [];
	const unsets: EnvRemoval[] = [];
	let at = 0;
	let assigns = true;
	let feeds = false;
	let execs = false;
	let replace: string | undefined;
	for (;;) {
		const word = raw[at];
		if (word === undefined) break;
		const name = word.dynamic ? "" : word.value;
		if (word.quoted !== true && HEADERS.has(name))
			return {
				env,
				unsetsEnv: unsets,
				words: [],
				unreadable: undefined,
				execs,
			};
		if (word.quoted !== true && (RESERVED.has(name) || name === "function")) {
			at += name === "function" ? 2 : 1;
			continue;
		}
		if (assigns && ENV_ASSIGNMENT.test(word.value)) {
			env.push(word);
			at++;
			continue;
		}
		const wrapper = WRAPPERS.get(basename(name));
		if (wrapper === undefined) break;
		const start = at;
		let kept = false;
		execs ||= basename(name) === "exec";
		at++;
		for (
			let option = raw[at];
			option?.value.startsWith("-");
			option = raw[at]
		) {
			if (option.value === "--" && !option.dynamic) {
				at++;
				break;
			}
			const read = readOption(wrapper, option, raw[at + 1]);
			if (
				read === undefined ||
				(read.name === wrapper.replace && read.value?.dynamic)
			)
				return {
					env,
					unsetsEnv: unsets,
					words: raw.slice(start),
					unreadable: "wrapper",
					execs,
				};
			if (read.name === wrapper.replace) replace = read.value?.value;
			if (namesFlag(wrapper.unsets ?? [], read.name))
				unsets.push(removal(read.value));
			kept ||=
				read.value === undefined && namesFlag(wrapper.keeps ?? [], read.name);
			at += read.width;
		}
		if (wrapper.resets && !kept) unsets.push({ kind: "all" });
		at += wrapper.operands ?? 0;
		assigns = wrapper.assigns === true;
		feeds ||= wrapper.feeds === true;
	}
	const rest = raw.slice(at);
	const words = feeds ? fedWords(rest, replace) : rest;
	return {
		env,
		unsetsEnv: unsets,
		words,
		unreadable: words[0]?.dynamic ? "program" : undefined,
		execs,
	};
}

const REBINDS_STDIN = new Set([".", "eval", "source"]);

function rebindsStdin(simple: SimpleCommand, plain: Plain): boolean {
	const program = plain.words[0];
	return (
		plain.execs ||
		(simple.stdinSources ?? 0) > (simple.piped === true ? 1 : 0) ||
		(program !== undefined &&
			!program.dynamic &&
			REBINDS_STDIN.has(basename(program.value)))
	);
}

type Body = {
	readonly text: string;
	readonly dynamic: boolean;
	readonly stdin: boolean;
};

const UNREAD_STDIN: Body = { text: "", dynamic: true, stdin: true };

function literalPrint(step: ShellStep): string | undefined {
	const [name, ...args] = step.words;
	if (step.unreadable !== undefined || name === undefined || name.dynamic)
		return undefined;
	if (args.some((arg) => arg.dynamic || arg.expands === true)) return undefined;
	if (name.value === "echo")
		return args.every(
			(arg) => !arg.value.startsWith("-") && !arg.value.includes("\\"),
		)
			? `${args.map((arg) => arg.value).join(" ")}\n`
			: undefined;
	const [format, value, ...extra] = args;
	if (name.value !== "printf" || value === undefined || extra.length > 0)
		return undefined;
	if (format?.value === "%s") return value.value;
	return format?.value === "%s\\n" ? `${value.value}\n` : undefined;
}

function literalScript(
	simple: SimpleCommand,
	previous: ShellStep | undefined,
): string | undefined {
	if (simple.stdinDynamic === true) return undefined;
	if (simple.stdin !== undefined)
		return simple.stdinFrom === "quoted heredoc" ||
			simple.stdinFrom === "here-string"
			? simple.stdin
			: undefined;
	return pipeStageText(previous);
}

export function pipeStageText(
	stage: ShellStep | undefined,
): string | undefined {
	return stage?.simple.wholeStage === true ? literalPrint(stage) : undefined;
}

type ShellState = { readonly defines: boolean; readonly rebound: boolean };

function stdinScript(
	simple: SimpleCommand,
	earlier: readonly ShellStep[],
	state: ShellState,
): Body | undefined {
	if (simple.stdinSources === undefined)
		return state.defines || state.rebound ? UNREAD_STDIN : undefined;
	const script = state.defines
		? undefined
		: literalScript(simple, earlier.at(-1));
	return script === undefined
		? UNREAD_STDIN
		: { text: script, dynamic: false, stdin: true };
}

function scriptBody(
	words: readonly Word[],
	simple: SimpleCommand,
	earlier: readonly ShellStep[],
	state: ShellState,
): Body | undefined {
	const [program, ...args] = words;
	if (program === undefined || program.dynamic) return undefined;
	const name = basename(program.value);
	if (name === "eval")
		return args.length === 0
			? undefined
			: {
					text: args.map((arg) => arg.value).join(" "),
					dynamic: args.some((arg) => arg.dynamic),
					stdin: false,
				};
	if (!SHELLS.has(name)) return undefined;
	let command = false;
	let fromStdin = false;
	for (let at = 0; at < args.length; at++) {
		const arg = args[at];
		const text = arg === undefined || arg.dynamic ? "" : arg.value;
		if (/^(?:[-+][oO]|--init-file|--rcfile)$/.test(text)) at++;
		else if (/^-[A-Za-z]+$/.test(text)) {
			command ||= text.includes("c");
			fromStdin ||= text.includes("s");
		} else if (!/^(?:\+[A-Za-z]+|--.*)$/.test(text)) {
			if (command)
				return arg && { text: arg.value, dynamic: arg.dynamic, stdin: false };
			return fromStdin || text === "-"
				? stdinScript(simple, earlier, state)
				: undefined;
		}
	}
	return command ? undefined : stdinScript(simple, earlier, state);
}

type Folder = {
	readonly dir: string;
	readonly unread: Word | undefined;
};

type Move =
	| { readonly kind: "none" }
	| { readonly kind: "to"; readonly dir: string }
	| { readonly kind: "unknown"; readonly word: Word };

function folderMove(dir: string, words: readonly Word[]): Move {
	const [name, ...args] = words;
	if (name === undefined || name.dynamic || !FOLDER_MOVES.has(name.value))
		return { kind: "none" };
	const operands = args.filter(
		(arg) => arg.dynamic || !/^(?:--|-[LPe@]+)$/.test(arg.value),
	);
	const [target] = operands;
	const physical = args.some((arg) => /^-[LPe@]*P/.test(arg.value));
	return name.value !== "popd" &&
		operands.length === 1 &&
		target !== undefined &&
		!target.dynamic &&
		!/^[-+~]/.test(target.value)
		? {
				kind: "to",
				dir: physical
					? absoluteIn(dir, target.value)
					: resolve(dir, target.value),
			}
		: { kind: "unknown", word: target ?? name };
}

function bodyMark(
	plain: Plain,
	body: Body | undefined,
	deep: boolean,
): Unreadable | undefined {
	if (deep) return "depth";
	if (body === undefined) return plain.unreadable;
	if (!body.dynamic) return "depth";
	return body.stdin ? "stdin" : "body";
}

type Inherited = {
	readonly home: string | undefined;
	readonly literals: LiteralVariables;
	readonly env: readonly Word[];
	readonly unsetsEnv: readonly EnvRemoval[];
	readonly defines: boolean;
	readonly rebound: boolean;
};

function expandHome(word: Word, home: string | undefined): Word {
	if (!word.tilde || home === undefined) return word;
	return {
		...word,
		value: word.value.replace(
			/(^|=)~(?=\/|$)/,
			(_, prefix: string) => prefix + home,
		),
	};
}

function scriptSteps(
	src: string,
	start: Folder,
	depth: number,
	inherited: Inherited,
): ShellStep[] {
	const stack: Folder[] = [start];
	let pipeline = 0;
	let rebound = inherited.rebound;
	const removed = [...inherited.unsetsEnv];
	const steps: ShellStep[] = [];
	const nested = depth < MAX_DEPTH;
	for (const simple of parseShell(src, inherited.literals)) {
		for (let n = simple.exits ?? 0; n > 0 && stack.length > 1; n--) stack.pop();
		for (let n = simple.enters ?? 0; n > 0; n--)
			stack.push(stack.at(-1) ?? start);
		let folder = stack.at(-1) ?? start;
		if (simple.piped !== true) pipeline = steps.length;
		const bodies = simple.substitutions ?? [];
		if (nested)
			steps.splice(
				pipeline,
				0,
				...bodies.flatMap((body) =>
					scriptSteps(body, folder, depth + 1, {
						...inherited,
						unsetsEnv: removed,
						rebound,
					}),
				),
			);
		const home = inherited.home;
		const plain = plainForm(simple.words.map((word) => expandHome(word, home)));
		const env = [...inherited.env, ...plain.env];
		const unsetsEnv = [...removed, ...plain.unsetsEnv];
		if (plain.words[0]?.value === "unset")
			removed.push(...plain.words.slice(1).map(removal));
		const move: Move = plain.unreadable
			? { kind: "none" }
			: folderMove(folder.dir, plain.words);
		const step = (body: Body | undefined): ShellStep => ({
			simple: {
				...simple,
				words: [...env, ...plain.words],
				...(depth > 0 ? { nested: true } : {}),
			},
			env,
			unsetsEnv,
			words: plain.words,
			values: plain.words.map((word) => word.value),
			dir: folder.dir,
			unreadable:
				folder.unread === undefined
					? bodyMark(plain, body, !nested && bodies.length > 0)
					: "folder",
			...(folder.unread === undefined ? {} : { folderWord: folder.unread }),
		});
		if (move.kind === "to") {
			if (opensOutput(simple)) steps.push(step(undefined));
			folder = { dir: move.dir, unread: folder.unread };
			stack[stack.length - 1] = folder;
			continue;
		}
		const state = { defines: inherited.defines, rebound };
		const body = plain.unreadable
			? undefined
			: scriptBody(plain.words, simple, steps, state);
		rebound ||= rebindsStdin(simple, plain);
		if (body !== undefined && !body.dynamic && nested) {
			if (opensOutput(simple)) {
				const outer = step(undefined);
				steps.push({
					...outer,
					simple: { ...outer.simple, words: [] },
					words: [],
					values: [],
				});
			}
			steps.push(
				...scriptSteps(body.text, folder, depth + 1, {
					home,
					literals: NO_LITERALS,
					env,
					unsetsEnv,
					...state,
				}),
			);
			continue;
		}
		if (plain.env.length > 0 || plain.words.length > 0 || opensOutput(simple))
			steps.push(step(body));
		if (move.kind === "unknown") {
			folder = { dir: folder.dir, unread: move.word };
			stack[stack.length - 1] = folder;
		}
	}
	return steps;
}

export function shellSteps(
	command: string,
	cwd: string,
	home?: string,
	literals: LiteralVariables = NO_LITERALS,
): ShellStep[] {
	return scriptSteps(command, { dir: cwd, unread: undefined }, 0, {
		home,
		literals,
		env: [],
		unsetsEnv: [],
		defines: DEFINES_COMMAND.test(command),
		rebound: false,
	});
}

export type OperandWrites =
	| { readonly kind: "none" }
	| { readonly kind: "any"; readonly script: boolean };

export type StepWrites = {
	readonly redirects: readonly Word[];
	readonly operands: OperandWrites;
};

type ReadRule =
	| { readonly kind: "always" }
	| {
			readonly kind: "check";
			readonly allows: (args: readonly Word[]) => boolean;
	  };

const ALWAYS: ReadRule = { kind: "always" };
const FIND_WRITE_FLAG =
	/^-(?:delete|exec|execdir|ok|okdir|fprint|fprint0|fprintf|fls)$/;
const FILE_VALUE_SHORT = new Set(["e", "f", "F", "m", "M", "P"]);
const FILE_NO_ARG_SHORT = new Set([
	"0",
	"b",
	"c",
	"d",
	"D",
	"h",
	"i",
	"I",
	"k",
	"l",
	"L",
	"n",
	"N",
	"p",
	"r",
	"s",
	"S",
	"v",
	"z",
	"Z",
]);
const FILE_VALUE_LONG = [
	"--exclude",
	"--exclude-quiet",
	"--files-from",
	"--magic-file",
	"--parameter",
	"--separator",
] as const;
const FILE_NO_ARG_LONG = [
	"--apple",
	"--brief",
	"--checking-printout",
	"--dereference",
	"--extension",
	"--help",
	"--keep-going",
	"--list",
	"--mime",
	"--mime-encoding",
	"--mime-type",
	"--no-buffer",
	"--no-dereference",
	"--no-pad",
	"--no-sandbox",
	"--preserve-date",
	"--print0",
	"--raw",
	"--special-files",
	"--uncompress",
	"--uncompress-noreport",
	"--version",
] as const;
const FILE_NO_ARG_LONG_SET: ReadonlySet<string> = new Set(FILE_NO_ARG_LONG);

function isFileValueLong(flag: string): boolean {
	return (
		flag.length >= 3 &&
		FILE_VALUE_LONG.some((name) => name.startsWith(flag)) &&
		!FILE_NO_ARG_LONG.some((name) => name.startsWith(flag))
	);
}

function findReadsOnly(args: readonly Word[]): boolean {
	return (
		args.every(isStatic) && !args.some((arg) => FIND_WRITE_FLAG.test(arg.value))
	);
}

function fileReadsOnly(args: readonly Word[]): boolean {
	if (!args.every(isStatic)) return false;
	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg === undefined) break;
		const value = arg.value;
		if (value === "--") break;
		if (value.startsWith("--")) {
			if (/^--co/.test(value)) return false;
			if (value.includes("=")) continue;
			if (FILE_NO_ARG_LONG_SET.has(value)) continue;
			if (isFileValueLong(value)) {
				i++;
				continue;
			}
			return false;
		}
		if (value.startsWith("-") && value.length > 1) {
			for (let j = 1; j < value.length; j++) {
				const ch = value[j] ?? "";
				if (ch === "C") return false;
				if (FILE_VALUE_SHORT.has(ch)) {
					if (j === value.length - 1) i++;
					break;
				}
				if (!FILE_NO_ARG_SHORT.has(ch)) return false;
			}
		}
	}
	return true;
}

const TEST_AFTER_VALUE = new Set([
	"]",
	")",
	"-a",
	"-o",
	"=",
	"==",
	"!=",
	"<",
	">",
	"-eq",
	"-ne",
	"-lt",
	"-le",
	"-gt",
	"-ge",
	"-nt",
	"-ot",
	"-ef",
]);
const EXPORT_READ_ARG = /^(?:-p|--|[A-Za-z_][A-Za-z0-9_]*(?:=-?\d+)?)$/;

function testReadsOnly(args: readonly Word[]): boolean {
	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg === undefined) break;
		if (arg.splits === true || arg.expands === true) return false;
		if (arg.value === "-v" || arg.value === "-R") return false;
		if (!isStatic(arg)) {
			const next = args[i + 1];
			if (
				next !== undefined &&
				(!isStatic(next) || !TEST_AFTER_VALUE.has(next.value))
			)
				return false;
		}
	}
	return true;
}

function exportReadsOnly(args: readonly Word[]): boolean {
	return args.every((arg) => isStatic(arg) && EXPORT_READ_ARG.test(arg.value));
}

const READ_PROGRAMS: ReadonlyMap<string, ReadRule> = new Map<string, ReadRule>([
	...[
		"cat",
		"cd",
		"cmp",
		"df",
		"diff",
		"du",
		"echo",
		"grep",
		"head",
		"jq",
		"ls",
		"md5",
		"md5sum",
		"realpath",
		"sha1sum",
		"sha256sum",
		"shasum",
		"stat",
		"tail",
		"tr",
		"wc",
	].map((name): [string, ReadRule] => [name, ALWAYS]),
	["[", { kind: "check", allows: testReadsOnly }],
	["test", { kind: "check", allows: testReadsOnly }],
	["export", { kind: "check", allows: exportReadsOnly }],
	["find", { kind: "check", allows: findReadsOnly }],
	["file", { kind: "check", allows: fileReadsOnly }],
	["astack", { kind: "check", allows: astackReadsOnly }],
	["git", { kind: "check", allows: gitReadsOnly }],
	["rg", { kind: "check", allows: rgReadsOnly }],
	["uniq", { kind: "check", allows: uniqReadsOnly }],
]);

function isOneArgument(word: Word): boolean {
	return word.splits !== true && word.expands !== true;
}

function isPlainArgument(word: Word): boolean {
	return !word.dynamic && isOneArgument(word);
}

function uniqReadsOnly(args: readonly Word[]): boolean {
	return (
		args.every(isStatic) &&
		args.filter((arg) => !/^-./.test(arg.value) || arg.value === "--").length <=
			1
	);
}

const RG_RUNS_PROGRAM = /^--(?:pre|hostname-bin)(?:=|$)/;

function rgReadsOnly(args: readonly Word[]): boolean {
	return args.every(
		(arg) => isPlainArgument(arg) && !RG_RUNS_PROGRAM.test(arg.value),
	);
}

const GIT_READ_VERBS = new Set([
	"diff",
	"grep",
	"log",
	"rev-parse",
	"show",
	"status",
]);
const GIT_WRITES_OR_RUNS = /^--(?:ou|op|ext(?:$|-)|textc)/;
const GREP_OPENS_PAGER = /^-[A-Za-z0-9]*O/;

function gitVerb(args: readonly Word[]): Word | undefined {
	let at = 0;
	for (;;) {
		const flag = args[at];
		if (flag === undefined || !isPlainArgument(flag)) return undefined;
		if (flag.value === "-C") {
			const folder = args[at + 1];
			if (folder === undefined || !isOneArgument(folder)) return undefined;
			at += 2;
		} else if (flag.value === "--no-pager") at++;
		else return flag;
	}
}

function gitReadsOnly(args: readonly Word[]): boolean {
	const found = gitVerb(args);
	if (found === undefined) return false;
	const verb = found.value;
	const rest = args.slice(args.indexOf(found) + 1);
	const dashes = rest.findIndex((arg) => arg.value === "--" && !arg.dynamic);
	return (
		GIT_READ_VERBS.has(verb) &&
		(dashes < 0 ? rest : rest.slice(0, dashes)).every(
			(arg) =>
				isPlainArgument(arg) &&
				!GIT_WRITES_OR_RUNS.test(arg.value) &&
				!(verb === "grep" && GREP_OPENS_PAGER.test(arg.value)),
		)
	);
}

const READS_ONLY_CHECKS = new Set([
	"adr",
	"ci-pins",
	"comments",
	"effects",
	"hardening-profile",
	"migrations",
	"plan",
	"pr",
	"review-growth",
	"spec-drift",
	"stack-config",
	"ste",
	"ticket",
	"types",
]);

function astackReadsOnly(args: readonly Word[]): boolean {
	const [command, check] = args;
	if (command === undefined || !isStatic(command)) return false;
	if (command.value === "skill-path") return true;
	if (command.value === "check")
		return (
			check !== undefined &&
			isStatic(check) &&
			READS_ONLY_CHECKS.has(check.value)
		);
	return (
		command.value.startsWith("check-") &&
		READS_ONLY_CHECKS.has(command.value.slice("check-".length))
	);
}

export const SCRIPT_FLAG = /^(?:-[A-Za-z]*[ce]|--eval|--command)$/;
const NO_OPERANDS: OperandWrites = { kind: "none" };

function isStatic(word: Word): boolean {
	return (
		!word.dynamic &&
		word.expands !== true &&
		word.splits !== true &&
		!word.value.includes("\\")
	);
}

function writesNoOperand(words: readonly Word[]): boolean {
	const [program, ...args] = words;
	if (program === undefined) return true;
	if (!isStatic(program) || program.value.includes("/")) return false;
	const rule = READ_PROGRAMS.get(program.value);
	switch (rule?.kind) {
		case undefined:
			return false;
		case "always":
			return true;
		case "check":
			return rule.allows(args);
		default: {
			const unknown: never = rule;
			return unknown;
		}
	}
}

const RUNS_FROM_SETTINGS = new Set(["git", "rg"]);
const PROGRAM_SETTING = /\b(?:GIT_\w+|PAGER|RIPGREP_CONFIG_PATH)\b/;

export function stepWrites(step: ShellStep, line = ""): StepWrites {
	const settingRunsProgram =
		RUNS_FROM_SETTINGS.has(step.values[0] ?? "") &&
		[line, ...step.env.map((word) => word.value)].some((text) =>
			PROGRAM_SETTING.test(text),
		);
	return {
		redirects: step.simple.redirects
			.filter(opensFile)
			.map((redirect) => redirect.target),
		operands:
			!settingRunsProgram && writesNoOperand(step.words)
				? NO_OPERANDS
				: {
						kind: "any",
						script: step.words
							.slice(1)
							.some((arg) => SCRIPT_FLAG.test(arg.value)),
					},
	};
}

const SED_FLAGS = /^-[nErsuz]+$/;
const SED_EXPRESSION = /^-[nErsuz]*e$/;

export function sedScripts(words: readonly Word[]): readonly Word[] {
	const [program, ...args] = words;
	if (!isKeyword(program, "sed")) return [];
	const scripts: Word[] = [];
	for (let at = 0; at < args.length; at++) {
		const arg = args[at];
		if (arg === undefined || !isPlainArgument(arg)) return scripts;
		if (SED_FLAGS.test(arg.value)) continue;
		if (SED_EXPRESSION.test(arg.value)) {
			const script = args[++at];
			if (script !== undefined) scripts.push(script);
		} else
			return scripts.length > 0 || arg.value.startsWith("-") ? scripts : [arg];
	}
	return scripts;
}

export interface ShellWrite {
	target: Word;
	append: boolean;
}

export interface FileWrite {
	readonly step: ShellStep;
	readonly target: Word;
	readonly append: boolean;
	readonly body: string;
}

function stdoutWrites(simple: SimpleCommand): ShellWrite[] {
	return simple.redirects
		.filter(
			(redirect) =>
				redirect.fd === STDOUT_FD && /^(?:&?>>?|>\|)$/.test(redirect.op),
		)
		.map((redirect) => ({
			target: redirect.target,
			append: redirect.op.endsWith(">>"),
		}));
}

function teeTargets(args: readonly Word[]): ShellWrite[] {
	const append = args.some(
		(arg) => arg.value === "--append" || /^-[A-Za-z]*a/.test(arg.value),
	);
	return args
		.filter((arg) => !arg.value.startsWith("-"))
		.map((target) => ({ target, append }));
}

function escapedName(name: string): string {
	return name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function withoutSpans(text: string, spans: readonly TextSpan[]): string {
	return spans.reduceRight(
		(rest, span) => rest.slice(0, span.start) + rest.slice(span.end),
		text,
	);
}

type DataBody = {
	readonly at: number;
	readonly span: TextSpan;
	readonly targets: readonly Word[];
};

function dataBodies(simples: readonly SimpleCommand[]): readonly DataBody[] {
	return simples.flatMap((simple, at) => {
		const [program, ...args] = simple.words;
		if (
			simple.stdinSpan === undefined ||
			simple.stdinFrom !== "quoted heredoc" ||
			simple.stdinSources !== 1 ||
			simple.nested === true ||
			simples[at + 1]?.piped === true ||
			(simple.substitutions ?? []).length > 0 ||
			!(
				(isKeyword(program, "cat") && args.length === 0) ||
				isKeyword(program, "tee")
			)
		)
			return [];
		const targets = [
			...stdoutWrites(simple),
			...(program?.value === "tee" ? teeTargets(args) : []),
		].map((write) => write.target);
		return targets.length === 0
			? []
			: [{ at, span: simple.stdinSpan, targets }];
	});
}

function onlyShowsFiles(
	simples: readonly SimpleCommand[],
	at: number,
): boolean {
	const simple = simples[at];
	return (
		simple !== undefined &&
		simple.nested !== true &&
		simples[at + 1]?.piped !== true &&
		(simple.substitutions ?? []).length === 0 &&
		!opensOutput(simple) &&
		writesNoOperand(plainForm(simple.words).words)
	);
}

function lastName(text: string): string {
	return text.replace(/[{}]/g, "").replace(/^.*\//, "");
}

function fileNames(
	simples: readonly SimpleCommand[],
	target: Word,
): ReadonlySet<string> {
	const names = new Set([lastName(target.value)]);
	const pairs = simples
		.flatMap((simple) => simple.words)
		.filter((word) => ENV_ASSIGNMENT.test(word.value))
		.map((word) => {
			const eq = word.value.indexOf("=");
			return [
				word.value.slice(0, eq),
				lastName(word.value.slice(eq + 1)),
			] as const;
		});
	let known = 0;
	while (known < names.size) {
		known = names.size;
		for (const [name, value] of pairs) {
			if (names.has(name)) names.add(value);
			if (names.has(value)) names.add(name);
		}
	}
	return names;
}

function mentions(simple: SimpleCommand, names: ReadonlySet<string>): boolean {
	if (names.has("")) return true;
	const pattern = new RegExp(
		`(?<![\\w-])(?:${[...names].map(escapedName).join("|")})(?![\\w-])`,
	);
	const words = [
		...simple.words,
		...simple.redirects.map((redirect) => redirect.target),
	];
	return (
		words.some((word) => word.expands === true || pattern.test(word.value)) ||
		(simple.substitutions ?? []).some((body) => pattern.test(body))
	);
}

function definesNoCommand(text: string): boolean {
	return !DEFINES_COMMAND.test(text);
}

export function withoutNoteBodies(command: string): string {
	const simples = parseShell(command);
	const bodies = dataBodies(simples);
	if (
		!definesNoCommand(
			withoutSpans(
				command,
				bodies.map((body) => body.span),
			),
		)
	)
		return command;
	const writers = new Set(bodies.map((body) => body.at));
	const notes = bodies.filter((body) => {
		const files = body.targets.map((target) => fileNames(simples, target));
		return simples.every(
			(simple, at) =>
				writers.has(at) ||
				onlyShowsFiles(simples, at) ||
				!files.some((names) => mentions(simple, names)),
		);
	});
	return withoutSpans(
		command,
		notes.map((note) => note.span),
	);
}

const RUNS_IN_THIS_SHELL = new Set([".", "alias", "eval", "source", "trap"]);
const SETS_VARIABLES = new Set([
	"declare",
	"export",
	"float",
	"getopts",
	"integer",
	"let",
	"local",
	"mapfile",
	"print",
	"read",
	"readarray",
	"readonly",
	"typeset",
	"unset",
	"wait",
]);
const SHELL_OWNED =
	/^(?:_|(?:BASH|COMP|EPOCH|READLINE)\w*|ARG[CV]|COPROC|(?:OLD)?PWD|OPT(?:ARG|ERR|IND)|DIRSTACK|ERRNO|FUNCNAME|FUNCSTACK|GROUPS|HISTC(?:HARS|MD)|LINENO|MAPFILE|S?RANDOM|REPLY|SECONDS|(?:PIPE)?STATUS|(?:CD|F|MAIL|MAN|MODULE_)?PATH|FIGNORE|PSVAR|WATCH|MATCH|MBEGIN|MEND|R?PS\d|[RS]?PROMPT\d?|E?[UG]ID|USERNAME)$/i;
const ENV_NAME = /^[A-Za-z_]\w*(?=$|\+?=|\[)/;
const LITERAL_PATH = /^\/[\w./@+-]+$/;

function hidesVariableName(words: readonly Word[]): boolean {
	const [program, ...args] = words;
	if (program === undefined || program.dynamic) return false;
	if (RUNS_IN_THIS_SHELL.has(program.value)) return true;
	if (program.value === "printf")
		return (
			args[0]?.dynamic === true || args[0]?.value.startsWith("-v") === true
		);
	const names = args.filter((arg) => arg.dynamic || arg.value !== "-r");
	return (
		SETS_VARIABLES.has(program.value) &&
		(names.length === 0 ||
			names.some((arg) => !isStatic(arg) || !ENV_NAME.test(arg.value)))
	);
}

function assignedName(word: Word): string | undefined {
	const name = ENV_NAME.exec(word.value)?.[0];
	return word.dynamic && name === word.value ? undefined : name;
}

function assignsAlways(simples: readonly SimpleCommand[], at: number): boolean {
	const simple = simples[at];
	if (
		simple === undefined ||
		simple.words.length === 0 ||
		!simple.words.every((word) => ENV_ASSIGNMENT.test(word.value)) ||
		simple.nested === true ||
		simple.piped === true ||
		simple.andOr !== undefined ||
		simple.redirects.length > 0 ||
		(simple.substitutions ?? []).length > 0 ||
		simples[at + 1]?.piped === true
	)
		return false;
	let end = at;
	while (
		simples[end + 1]?.piped === true ||
		simples[end + 1]?.andOr !== undefined
	)
		end++;
	return simples.slice(at, end + 1).every((part) => part.background !== true);
}

function onlyReadAfterwards(text: string, name: string): boolean {
	const [first, ...rest] = [
		...text.matchAll(new RegExp(`(?<!\\w)${name}(?!\\w)`, "g")),
	].map((match) => match.index);
	return (
		first !== undefined &&
		text[first + name.length] === "=" &&
		text[first - 1] !== "$" &&
		rest.every(
			(at) =>
				text[at - 1] === "$" ||
				(text.slice(at - 2, at) === "${" && text[at + name.length] === "}"),
		)
	);
}

function withSubstitutions(src: string): readonly SimpleCommand[] {
	return parseShell(src).flatMap((simple) => [
		simple,
		...(simple.substitutions ?? []).flatMap(withSubstitutions),
	]);
}

const FIELD_SEPARATOR = /\bIFS\b/;

export function literalVariables(command: string): LiteralVariables {
	const spans = dataBodies(parseShell(command)).map((body) => body.span);
	const text = withoutSpans(command, spans);
	const simples = parseShell(text);
	const each = withSubstitutions(text);
	if (
		!definesNoCommand(text) ||
		FIELD_SEPARATOR.test(text) ||
		each.some((simple) => hidesVariableName(plainForm(simple.words).words))
	)
		return NO_LITERALS;
	const named = each.flatMap((simple) => simple.words.map(assignedName));
	const literals = new Map<string, string>();
	simples.forEach((simple, at) => {
		if (!assignsAlways(simples, at)) return;
		for (const word of simple.words) {
			const eq = word.value.indexOf("=");
			const name = word.value.slice(0, eq);
			const value = word.value.slice(eq + 1);
			if (
				isStatic(word) &&
				LITERAL_PATH.test(value) &&
				!SHELL_OWNED.test(name) &&
				named.filter((other) => other === name).length === 1 &&
				onlyReadAfterwards(text, name)
			)
				literals.set(name, value);
		}
	});
	return literals;
}

const HANDS_ON_EACH_WORD = /\$\{?_(?!\w)|!|\bexec\b/;
const CHANGES_SHELL = new Set(["cd", "export"]);

function onlyPrints(words: readonly Word[]): boolean {
	const [program] = words;
	if (program === undefined || CHANGES_SHELL.has(program.value)) return false;
	return isWord(program, "printf")
		? !hidesVariableName(words)
		: writesNoOperand(words);
}

function carriedWords(
	simple: SimpleCommand,
	shownToTerminal: boolean,
): readonly Word[] {
	const { env, words, unreadable } = plainForm(simple.words);
	if (unreadable !== undefined) return simple.words;
	const [program, ...args] = words;
	const verb = isWord(program, "git") ? gitVerb(args) : undefined;
	if (isWord(verb, "merge-base"))
		return simple.words.filter((word) => word !== verb);
	return shownToTerminal && onlyPrints(words) ? env : simple.words;
}

function carriedFrom(src: string, substituted: boolean): readonly string[] {
	const simples = parseShell(src);
	return simples.flatMap((simple, at) => {
		const shownToTerminal =
			!substituted &&
			simple.nested !== true &&
			simples[at + 1]?.piped !== true &&
			!opensOutput(simple);
		return [
			...carriedWords(simple, shownToTerminal).map((word) => word.value),
			...simple.redirects.map((redirect) => redirect.target.value),
			...(simple.stdin === undefined ? [] : [simple.stdin]),
			...(simple.substitutions ?? []).flatMap((body) =>
				carriedFrom(body, true),
			),
		];
	});
}

export function carriedTexts(command: string): readonly string[] {
	return definesNoCommand(command) && !HANDS_ON_EACH_WORD.test(command)
		? carriedFrom(command, false)
		: [command];
}

const ESCAPES: Readonly<Record<string, string>> = {
	n: "\n",
	t: "\t",
	r: "\r",
	"\\": "\\",
	a: "",
	b: "",
	f: "",
	v: "",
	e: "",
};

function decodeEscapes(text: string): string {
	return text.replace(/\\(.)/g, (match, letter: string) =>
		letter in ESCAPES ? (ESCAPES[letter] ?? "") : match,
	);
}

function echoText(args: readonly Word[]): string | undefined {
	let index = 0;
	let newline = true;
	let escapes = false;
	while (/^-[neE]+$/.test(args[index]?.value ?? "")) {
		const flags = args[index]?.value ?? "";
		if (flags.includes("n")) newline = false;
		if (flags.includes("e")) escapes = true;
		index++;
	}
	const rest = args.slice(index);
	if (rest.some((arg) => arg.dynamic)) return undefined;
	const joined = rest.map((arg) => arg.value).join(" ");
	return `${escapes ? decodeEscapes(joined) : joined}${newline ? "\n" : ""}`;
}

function printfText(args: readonly Word[]): string | undefined {
	const [format, ...values] = args[0]?.value === "--" ? args.slice(1) : args;
	if (!format || format.dynamic || values.some((arg) => arg.dynamic))
		return undefined;
	let next = 0;
	const filled = format.value.replace(/%([%sbdi])/g, (_match, kind: string) => {
		if (kind === "%") return "%";
		const value = values[next++]?.value ?? "";
		return kind === "b" ? decodeEscapes(value) : value;
	});
	return decodeEscapes(filled);
}

function printedText(step: ShellStep): string | undefined {
	const [name, ...args] = step.words;
	switch (name?.value) {
		case "echo":
			return echoText(args);
		case "printf":
			return printfText(args);
		case "cat":
			return args.every(
				(arg) => arg.value === "-" || arg.value.startsWith("-"),
			) && step.simple.stdinDynamic !== true
				? step.simple.stdin
				: undefined;
		default:
			return undefined;
	}
}

function lineEnded(text: string): string {
	return text.endsWith("\n") ? text : `${text}\n`;
}

export function fileWrites(steps: readonly ShellStep[]): FileWrite[] {
	return steps.flatMap((step, index) => {
		const name = step.values[0];
		if (name === "tee") {
			const piped = step.simple.piped === true ? steps[index - 1] : undefined;
			const fed = piped ? printedText(piped) : undefined;
			const stdin =
				step.simple.stdinDynamic === true
					? undefined
					: (step.simple.stdin ?? fed);
			if (stdin === undefined) return [];
			return teeTargets(step.words.slice(1)).map((write) => ({
				step,
				...write,
				body: lineEnded(stdin),
			}));
		}
		const printed = printedText(step);
		if (printed === undefined) return [];
		const body = name === "cat" ? lineEnded(printed) : printed;
		return stdoutWrites(step.simple).map((write) => ({ step, ...write, body }));
	});
}

export type DiskText = string | undefined;

export type StagedText =
	| { readonly kind: "text"; readonly text: string }
	| { readonly kind: "unread"; readonly disk: string }
	| { readonly kind: "missing" };

type Effect =
	| { readonly kind: "none" }
	| { readonly kind: "unread" }
	| { readonly kind: "writes"; readonly writes: readonly FileWrite[] };

const NONE: Effect = { kind: "none" };
const UNREAD: Effect = { kind: "unread" };

const READERS = new Set([
	"cat",
	"head",
	"tail",
	"grep",
	"wc",
	"ls",
	"test",
	"[",
	"astack",
]);

function writeTargets(step: ShellStep): Word[] {
	const redirected = step.simple.redirects
		.filter((redirect) => redirect.op.includes(">"))
		.map((redirect) => redirect.target);
	const teed =
		step.values[0] === "tee"
			? teeTargets(step.words.slice(1)).map((write) => write.target)
			: [];
	return [...redirected, ...teed];
}

function isReader(step: ShellStep): boolean {
	return (
		READERS.has(step.values[0] ?? "") &&
		writeTargets(step).every(
			(target) => !target.dynamic && target.value === "/dev/null",
		)
	);
}

function hits(step: ShellStep, target: Word, path: string): boolean {
	if (target.dynamic) return false;
	return step.unreadable === "folder"
		? basename(target.value) === basename(path)
		: resolve(step.dir, target.value) === path;
}

function namesFile(step: ShellStep, name: string): boolean {
	const pattern = new RegExp(`(?<![\\w.-])${escapedName(name)}(?![\\w-])`);
	return [
		...step.simple.words.map((word) => word.value),
		...step.simple.redirects.map((redirect) => redirect.target.value),
		...(step.simple.stdinFrom === undefined ? [] : [step.simple.stdin ?? ""]),
	].some((text) => pattern.test(text));
}

function stepEffect(
	step: ShellStep,
	writes: readonly FileWrite[],
	path: string,
): Effect {
	if (isReader(step)) return NONE;
	const targets = writeTargets(step);
	if (targets.some((target) => target.dynamic)) return UNREAD;
	if (step.unreadable !== undefined && step.unreadable !== "folder")
		return UNREAD;
	const own = writes.filter((write) => write.step === step);
	const parsed = own.filter((write) => hits(step, write.target, path));
	const unparsed = targets.filter(
		(target) =>
			hits(step, target, path) && !own.some((write) => write.target === target),
	);
	if (unparsed.length > 0) return UNREAD;
	if (own.length === 0 && namesFile(step, basename(path))) return UNREAD;
	if (parsed.length === 0) return NONE;
	return step.unreadable === "folder"
		? UNREAD
		: { kind: "writes", writes: parsed };
}

function pipelineOf(
	steps: readonly ShellStep[],
	at: number,
): { readonly start: number; readonly end: number } {
	let start = at;
	while (start > 0 && steps[start]?.simple.piped === true) start--;
	let end = at;
	while (steps[end + 1]?.simple.piped === true) end++;
	return { start, end };
}

function isCertain(
	steps: readonly ShellStep[],
	at: number,
	body: ShellStep,
	bodyChain: number | undefined,
): boolean {
	const step = steps[at];
	const { start, end } = pipelineOf(steps, at);
	const head = steps[start]?.simple;
	if (step === undefined || head === undefined) return false;
	if (step.simple.nested === true || head.nested === true) return false;
	if (steps[end]?.simple.background === true) return false;
	if (head.andOr === undefined) return true;
	return (
		head.andOr === "&&" &&
		body.simple.nested !== true &&
		head.chain !== undefined &&
		head.chain === bodyChain
	);
}

export function stagedText(
	steps: readonly ShellStep[],
	at: number,
	path: string,
	disk: DiskText,
): StagedText {
	const body = steps[at];
	const pipeline = pipelineOf(steps, at);
	const bodyChain = steps[pipeline.start]?.simple.chain;
	const later =
		body?.simple.nested === true ||
		steps[pipeline.end]?.simple.background === true;
	const writes = fileWrites(steps);
	let text: string | undefined = disk;
	let unread = body === undefined || body.unreadable === "folder";
	steps.forEach((step, index) => {
		const concurrent =
			(index >= pipeline.start && index <= pipeline.end) ||
			(index > at && later);
		if (index === at || (index > at && !concurrent) || body === undefined)
			return;
		const effect = stepEffect(step, writes, path);
		if (effect.kind === "none") return;
		if (
			effect.kind === "unread" ||
			concurrent ||
			!isCertain(steps, index, body, bodyChain)
		) {
			unread = true;
			return;
		}
		for (const write of effect.writes) {
			if (!write.append) {
				text = write.body;
				unread = false;
			} else text = `${text ?? ""}${write.body}`;
		}
	});
	if (
		body !== undefined &&
		writeTargets(body).some(
			(target) => target.dynamic || hits(body, target, path),
		)
	)
		unread = true;
	if (!unread)
		return text === undefined ? { kind: "missing" } : { kind: "text", text };
	return disk === undefined ? { kind: "missing" } : { kind: "unread", disk };
}
