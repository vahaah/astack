import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { loadGateRecord, profileBlobs, sameProfile } from "../../gates.ts";
import { READ_ONLY_GIT } from "../../git.ts";
import {
	type GitInvocation,
	type GitRead,
	gitInvocation,
	HOOKS_PATH_KEY,
	isLongForm,
	isPlaceVariable,
	madeRepoTarget,
	movesPlace,
	readGit,
	VERB_VALUE_FLAGS,
} from "../../git-command.ts";
import { realFile, toPosix } from "../../paths.ts";
import type { FilePorts, GitPorts, Ports } from "../../ports.ts";
import type { Env } from "../../process.ts";
import {
	isSessionRepo,
	rememberRepos,
	type SessionRepos,
	saveSessionRepos,
	settledRepos,
} from "../../session-repos.ts";
import {
	literalVariables,
	SCRIPT_FLAG,
	type ShellStep,
	sedScripts,
	shellSteps,
	stepWrites,
	type Word,
	withoutNoteBodies,
} from "../../shell.ts";
import { stateDir } from "../../state.ts";
import {
	ALLOW,
	combineAll,
	defineHandler,
	deny,
	type Verdict,
} from "../events.ts";

const SHARED_BRANCH =
	/^(?:main|master|trunk|develop|dev|staging|stage|production|prod|release(?:[/-].*)?|hotfix\/.*)$/;
const RUNNERS = new Set(["npx", "bunx", "pnpx"]);
const PACKAGE_MANAGERS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
	[
		"bun",
		new Set(
			"a add audit build c create dedupe exec i info init link outdated patch pm prune r remove repl rm test unlink up update upgrade why x".split(
				" ",
			),
		),
	],
	[
		"pnpm",
		new Set(
			"add audit bin config create dlx exec help info init link list ls outdated patch prune remove rm store unlink update why".split(
				" ",
			),
		),
	],
	[
		"yarn",
		new Set(
			"add audit bin cache config create exec help info init link list node outdated remove unlink upgrade why workspace workspaces".split(
				" ",
			),
		),
	],
	["npm", new Set<string>()],
]);
const OWNER_GATE = "This is an owner gate, so stop and ask the owner.";

function denial(reasons: readonly string[]): Verdict {
	return reasons.length === 0
		? ALLOW
		: deny(
				[
					"astack blocked a destructive command:",
					...reasons.map((reason) => `- ${reason}`),
				].join("\n"),
			);
}

const SCRIPT_RUNTIMES = new Set(["node", "tsx", "ts-node", "bun"]);

function runsReset(values: readonly string[]): boolean {
	const tool = basename(values[0] ?? "");
	const runner = RUNNERS.has(tool) || PACKAGE_MANAGERS.has(tool);
	const runtime = SCRIPT_RUNTIMES.has(tool);
	let index = runner || runtime ? 1 : 0;
	if (tool === "bun" && values[index] === "run") index++;
	if (runner && ["exec", "dlx", "x"].includes(values[index] ?? "")) index++;
	while (
		runner &&
		["--yes", "-y", "--no-install", "--"].includes(values[index] ?? "")
	)
		index++;
	const program = basename(values[index] ?? "");
	if (
		program !== "supabase" &&
		!(runner && /^supabase@[^/]+$/.test(program)) &&
		!(runtime && /^supabase\.[cm]?[jt]s$/.test(program))
	)
		return false;
	const [command, action] = values
		.slice(index + 1)
		.filter((arg) => !arg.startsWith("-"));
	return command === "db" && action === "reset";
}

type Script = {
	readonly name: string;
	readonly base: string;
	readonly text: string;
};

function packageScript(step: ShellStep, ports: Ports): Script | undefined {
	const [first = "", ...args] = step.values;
	const tool = basename(first);
	const builtins = PACKAGE_MANAGERS.get(tool);
	if (!builtins) return undefined;
	let dir = step.dir;
	let run = false;
	for (let index = 0; index < args.length; index++) {
		const arg = args[index] ?? "";
		if (
			!run &&
			(arg === "run" ||
				(arg === "run-script" && (tool === "npm" || tool === "pnpm")))
		) {
			run = true;
			continue;
		}
		if (
			arg === "--cwd" ||
			arg === "--prefix" ||
			arg === "--dir" ||
			arg === "-C"
		) {
			const value = args[++index];
			if (!value) return undefined;
			if (tool === "bun" && arg === "--cwd") run = true;
			dir = resolve(dir, value);
			continue;
		}
		if (/^--(?:cwd|prefix|dir)=/.test(arg)) {
			dir = resolve(dir, arg.slice(arg.indexOf("=") + 1));
			continue;
		}
		if (arg.startsWith("-")) continue;
		if (run) return scriptText(ports, dir, arg);
		if (builtins.has(arg)) return undefined;
		if ((tool === "npm" || tool === "pnpm") && (arg === "t" || arg === "tst"))
			return scriptText(ports, dir, "test");
		if (tool === "npm" && !["test", "start", "stop", "restart"].includes(arg))
			return undefined;
		return scriptText(ports, dir, arg);
	}
	return undefined;
}

function scriptText(
	ports: Ports,
	dir: string,
	name: string,
): Script | undefined {
	const root = ports.git.gitRoot(dir) ?? dir;
	for (const base of [dir, root]) {
		const text = ports.files.readText(join(base, "package.json"));
		if (text === undefined) continue;
		try {
			const parsed: unknown = JSON.parse(text);
			const scripts =
				typeof parsed === "object" && parsed !== null
					? Reflect.get(parsed, "scripts")
					: undefined;
			const script =
				typeof scripts === "object" && scripts !== null
					? Reflect.get(scripts, name)
					: undefined;
			if (typeof script === "string") return { name, base, text: script };
		} catch {}
	}
	return undefined;
}

function packageReasons(step: ShellStep, shell: ShellState): readonly string[] {
	if (runsReset(step.values))
		return [`supabase db reset deletes the database data. ${OWNER_GATE}`];
	const script = packageScript(step, shell.ports);
	if (!script) return [];
	const seen = new Set<string>();
	const active = new Set<string>();
	function visit(current: Script): readonly string[] {
		const key = JSON.stringify([current.base, current.name]);
		if (active.has(key))
			return [`The script ${current.name} has a cycle. ${OWNER_GATE}`];
		if (seen.has(key)) return [];
		if (seen.size >= 64)
			return [`astack cannot check more than 64 scripts. ${OWNER_GATE}`];
		seen.add(key);
		active.add(key);
		for (const part of shellSteps(current.text, current.base, shell.env.HOME)) {
			if (runsReset(part.values))
				return [
					`The script ${current.name} runs supabase db reset, which deletes the database data. ${OWNER_GATE}`,
				];
			const read = readGit(part);
			if (read.kind === "plain" && read.git.sub === "push") {
				const reasons = gitReasons(
					part,
					read.git,
					placedShell(shell, read.git),
				);
				if (reasons.length) return reasons;
			}
			const next = packageScript(part, shell.ports);
			if (next) {
				const reasons = visit(next);
				if (reasons.length) return reasons;
			}
		}
		active.delete(key);
		return [];
	}
	return visit(script);
}

function pushTargets(
	refspecs: readonly string[],
	dir: string,
	git: GitPorts,
): readonly string[] {
	if (refspecs.length === 0) {
		const branch = git.gitBranch(dir);
		return branch === undefined ? [] : [branch];
	}
	return refspecs.map((spec) => {
		const plain = spec.replace(/^\+/, "");
		const target = plain.includes(":")
			? plain.slice(plain.indexOf(":") + 1)
			: plain;
		return target.replace(/^refs\/heads\//, "");
	});
}

export type LostChange = "unstaged" | "staged" | "tracked" | "untracked";

export interface WorkLoss {
	readonly lost: LostChange;
	readonly pathspecs: readonly string[];
	readonly indexLoss?: (path: string, lost: LostChange) => boolean | undefined;
	readonly excludes?: readonly string[];
	readonly keepsUntrackedFolders?: boolean;
	readonly removesNestedRepos?: boolean;
	readonly reachesNestedRepos?: boolean;
	readonly target?: string;
}

const WHOLE_TREE = [":/"];

interface Operands {
	readonly flags: readonly string[];
	readonly plain: readonly string[];
	readonly dashed: readonly string[] | undefined;
}

function operands(
	args: readonly string[],
	valueFlags: readonly string[],
): Operands {
	const flags: string[] = [];
	const plain: string[] = [];
	for (let i = 0; i < args.length; i++) {
		const arg = args[i] ?? "";
		if (arg === "--") return { flags, plain, dashed: args.slice(i + 1) };
		if (!arg.startsWith("-")) plain.push(arg);
		else {
			flags.push(arg);
			if (valueFlags.includes(arg)) i++;
		}
	}
	return { flags, plain, dashed: undefined };
}

function hasFlag(
	flags: readonly string[],
	long: string,
	letter: string,
): boolean {
	return flags.some(
		(flag) =>
			isLongForm(flag, long) ||
			(/^-[A-Za-z]+$/.test(flag) && flag.includes(letter)),
	);
}

function letterCount(flags: readonly string[], long: string, letter: string) {
	return flags.reduce(
		(count, flag) =>
			count +
			(isLongForm(flag, long)
				? 1
				: /^-[A-Za-z]+$/.test(flag)
					? flag.split(letter).length - 1
					: 0),
		0,
	);
}

function dryRun(flags: readonly string[]): boolean {
	return flags.reduce(
		(dry, flag) =>
			isLongForm(flag, "--no-dry-run")
				? false
				: isLongForm(flag, "--dry-run") ||
						(/^-[A-Za-z]+$/.test(flag) && flag.includes("n"))
					? true
					: dry,
		false,
	);
}

export type Treeish = (name: string) => boolean;

function treeishIn(git: GitPorts, dir: string): Treeish {
	return (name) =>
		git.gitRun(dir, ["rev-parse", "--verify", "--quiet", `${name}^{tree}`]).ok;
}

function readsPathspecFile(args: readonly string[]): boolean {
	return args.some((arg) =>
		isLongForm(arg.split("=")[0] ?? "", "--pathspec-from-file"),
	);
}

function checkoutLoss(
	args: readonly string[],
	isTreeish: Treeish,
): WorkLoss | undefined {
	const { flags, plain, dashed } = operands(args, ["-b", "-B", "--orphan"]);
	const [first, ...rest] = plain;
	const hasSource =
		first !== undefined && (dashed !== undefined || isTreeish(first));
	const pathspecs = readsPathspecFile(args)
		? WHOLE_TREE
		: (dashed ?? (hasSource ? rest : plain));
	if (pathspecs.length > 0)
		return hasSource
			? { lost: "tracked", pathspecs, target: first }
			: { lost: "unstaged", pathspecs };
	return hasFlag(flags, "--force", "f")
		? {
				lost: "tracked",
				pathspecs: WHOLE_TREE,
				target: first ?? "HEAD",
			}
		: undefined;
}

function switchLoss(
	args: readonly string[],
	isTreeish: Treeish,
): WorkLoss | undefined {
	const { flags, plain } = operands(args, ["-c", "-C", "--orphan"]);
	const [first = "HEAD"] = plain;
	return hasFlag(flags, "--force", "f") ||
		flags.some((flag) => isLongForm(flag, "--discard-changes"))
		? {
				lost: "tracked",
				pathspecs: WHOLE_TREE,
				...(isTreeish(first) ? { target: first } : {}),
			}
		: undefined;
}

function restoreLoss(args: readonly string[]): WorkLoss | undefined {
	const { flags, plain, dashed } = operands(args, ["-s", "--source"]);
	const staged = hasFlag(flags, "--staged", "S");
	const worktree = !staged || hasFlag(flags, "--worktree", "W");
	const pathspecs = readsPathspecFile(args)
		? WHOLE_TREE
		: [...plain, ...(dashed ?? [])];
	return worktree && pathspecs.length > 0
		? {
				lost: staged ? "tracked" : "unstaged",
				pathspecs,
				target: restoreSource(args, flags) ?? (staged ? "HEAD" : undefined),
			}
		: undefined;
}

interface CleanOperands {
	readonly flags: readonly string[];
	readonly pathspecs: readonly string[];
	readonly excludes: readonly string[];
}

function cleanOperands(args: readonly string[]): CleanOperands {
	const flags: string[] = [];
	const pathspecs: string[] = [];
	const excludes: string[] = [];
	for (let i = 0; i < args.length; i++) {
		const arg = args[i] ?? "";
		const cluster = /^-([A-Za-z]*?)e(.*)$/.exec(arg);
		const [name = "", value] = arg.split(/=(.*)/s);
		if (arg === "--") {
			pathspecs.push(...args.slice(i + 1));
			break;
		} else if (isLongForm(name, "--exclude") && value !== undefined) {
			excludes.push(value);
		} else if (isLongForm(arg, "--exclude")) {
			i++;
			excludes.push(args[i] ?? "");
		} else if (cluster && !arg.startsWith("--")) {
			if (cluster[1]) flags.push(`-${cluster[1]}`);
			if (cluster[2]) excludes.push(cluster[2]);
			else {
				i++;
				excludes.push(args[i] ?? "");
			}
		} else if (arg.startsWith("-")) flags.push(arg);
		else pathspecs.push(arg);
	}
	return { flags, pathspecs, excludes };
}

function cleanLoss(
	args: readonly string[],
	requireForce: boolean,
): WorkLoss | undefined {
	const { flags, pathspecs, excludes } = cleanOperands(args);
	const removesUntracked =
		(!requireForce ||
			hasFlag(flags, "--force", "f") ||
			hasFlag(flags, "--interactive", "i")) &&
		!dryRun(flags) &&
		!hasFlag(flags, "-X", "X");
	return removesUntracked
		? {
				lost: "untracked",
				pathspecs: pathspecs.length > 0 ? pathspecs : ["."],
				excludes,
				keepsUntrackedFolders:
					pathspecs.length === 0 && !hasFlag(flags, "-d", "d"),
				removesNestedRepos: letterCount(flags, "--force", "f") >= 2,
			}
		: undefined;
}

function resetLoss(
	args: readonly string[],
	isTreeish: Treeish,
): WorkLoss | undefined {
	const { flags, plain } = operands(args, []);
	if (flags.some((flag) => isLongForm(flag, "--merge")))
		return { lost: "staged", pathspecs: WHOLE_TREE };
	if (!flags.some((flag) => isLongForm(flag, "--hard"))) return undefined;
	const [first = "HEAD"] = plain;
	return {
		lost: "tracked",
		pathspecs: WHOLE_TREE,
		...(isTreeish(first) ? { target: first } : {}),
	};
}

function rmLoss(args: readonly string[]): WorkLoss | undefined {
	const { flags, plain, dashed } = operands(args, []);
	if (
		!hasFlag(flags, "--force", "f") ||
		dryRun(flags) ||
		flags.some((flag) => isLongForm(flag, "--cached"))
	)
		return undefined;
	const pathspecs = readsPathspecFile(flags)
		? WHOLE_TREE
		: [...plain, ...(dashed ?? [])];
	return pathspecs.length > 0 ? { lost: "tracked", pathspecs } : undefined;
}

const STDIN_FILE = /^\/(?:dev\/stdin|dev\/fd\/\d+|proc\/self\/fd\/\d+)$/;

function applyLoss(args: readonly string[]): WorkLoss | undefined {
	const { flags, plain, dashed } = operands(args, ["-p", "-C", "--directory"]);
	const long = (name: string) => flags.some((flag) => isLongForm(flag, name));
	const indexOnly = long("--cached") && !long("--index");
	const patches = [...plain, ...(dashed ?? [])].filter(
		(patch) => !STDIN_FILE.test(patch),
	);
	return hasFlag(flags, "--reverse", "R") && !indexOnly && patches.length === 0
		? { lost: "tracked", pathspecs: WHOLE_TREE }
		: undefined;
}

function readTreeLoss(args: readonly string[]): WorkLoss | undefined {
	return args.includes("-u") && args.includes("--reset")
		? { lost: "tracked", pathspecs: WHOLE_TREE }
		: undefined;
}

function checkoutIndexLoss(args: readonly string[]): WorkLoss | undefined {
	const { flags } = operands(args, ["--stage"]);
	return hasFlag(flags, "--force", "f") &&
		(hasFlag(flags, "--all", "a") ||
			flags.some((flag) => isLongForm(flag, "--stdin"))) &&
		!flags.some((flag) => isLongForm(flag.split("=")[0] ?? "", "--prefix"))
		? { lost: "tracked", pathspecs: WHOLE_TREE }
		: undefined;
}

export function workLoss(
	git: GitInvocation,
	isTreeish: Treeish,
	requireForce = true,
): WorkLoss | undefined {
	switch (git.sub) {
		case "apply":
			return applyLoss(git.args);
		case "read-tree":
			return readTreeLoss(git.args);
		case "checkout-index":
			return checkoutIndexLoss(git.args);
		case "reset":
			return resetLoss(git.args, isTreeish);
		case "rm":
			return rmLoss(git.args);
		case "checkout":
			return checkoutLoss(git.args, isTreeish);
		case "switch":
			return switchLoss(git.args, isTreeish);
		case "restore":
			return restoreLoss(git.args);
		case "clean":
			return cleanLoss(git.args, requireForce);
		default:
			return undefined;
	}
}

function isLost(lost: LostChange, index: string, worktree: string): boolean {
	const untracked = index === "?";
	switch (lost) {
		case "staged":
			return !untracked && index !== " ";
		case "untracked":
			return untracked;
		case "tracked":
			return !untracked;
		case "unstaged":
			return !untracked && worktree !== " ";
	}
}

type PathStatus = {
	readonly path: string;
	readonly index: string;
	readonly worktree: string;
};

function pathStatuses(
	git: GitPorts,
	dir: string,
	pathspecs: readonly string[],
	keepFolders = false,
): readonly PathStatus[] {
	const status = git.gitRun(dir, [
		...READ_ONLY_GIT,
		"status",
		"--porcelain=v1",
		"-z",
		keepFolders ? "--untracked-files=normal" : "--untracked-files=all",
		"--",
		...pathspecs,
	]);
	if (!status.ok) return [];
	const entries = status.stdout.toString("utf8").split("\0");
	const paths: PathStatus[] = [];
	for (let i = 0; i < entries.length; i++) {
		const entry = entries[i] ?? "";
		if (entry.length < 4) continue;
		const index = entry.charAt(0);
		paths.push({ path: entry.slice(3), index, worktree: entry.charAt(1) });
		if (index === "R" || index === "C") i++;
	}
	return paths;
}

function changedPaths(
	git: GitPorts,
	dir: string,
	loss: WorkLoss,
): readonly string[] {
	const lost: string[] = [];
	const untracked: string[] = [];
	const statuses = pathStatuses(
		git,
		dir,
		loss.pathspecs,
		loss.keepsUntrackedFolders,
	);
	for (const { path, index, worktree } of statuses) {
		if (
			path.endsWith("/") &&
			(loss.keepsUntrackedFolders || !loss.removesNestedRepos)
		)
			continue;
		const matches = (kind: LostChange) =>
			loss.indexLoss?.(path, kind) ?? isLost(kind, index, worktree);
		if (matches(loss.lost)) lost.push(path);
		else if (loss.target !== undefined && matches("untracked"))
			untracked.push(path);
	}
	if (loss.target === undefined || untracked.length === 0) return lost;
	const paths = treePaths(git, dir, loss.target);
	return lost.concat(
		paths ? untracked.filter((path) => paths.has(path)) : untracked,
	);
}

const GLOB_CHARACTER = /[*?[\\]/;
const PATHSPEC_MAGIC = /^:(?!\/[^/!^:])/;

function isLiteral(pathspec: string): boolean {
	return !GLOB_CHARACTER.test(pathspec) && !PATHSPEC_MAGIC.test(pathspec);
}

function rootRelative(
	files: FilePorts,
	pathspec: string,
	dir: string,
	root: string,
): string {
	return pathspec.startsWith(":/")
		? pathspec.slice(2).replace(/\/+$/, "")
		: files.relativePath(root, resolve(dir, pathspec));
}

function excludedPaths(
	git: GitPorts,
	dir: string,
	loss: WorkLoss,
): ReadonlySet<string> {
	const patterns = loss.excludes ?? [];
	if (patterns.length === 0) return new Set();
	const listed = git.gitRun(dir, [
		...READ_ONLY_GIT,
		"ls-files",
		"--others",
		"--ignored",
		"--full-name",
		"-z",
		...patterns.map((pattern) => `--exclude=${pattern}`),
		"--",
		...loss.pathspecs,
	]);
	if (!listed.ok) return new Set();
	return new Set(listed.stdout.toString("utf8").split("\0").filter(Boolean));
}

function treePaths(
	git: GitPorts,
	dir: string,
	target: string,
): ReadonlySet<string> | undefined {
	if (target.startsWith("-")) return undefined;
	const listed = git.gitRun(dir, [
		...READ_ONLY_GIT,
		"ls-tree",
		"-r",
		"--name-only",
		"-z",
		"--full-tree",
		target,
	]);
	return listed.ok
		? new Set(listed.stdout.toString("utf8").split("\0").filter(Boolean))
		: undefined;
}

type SessionRepoTest = (root: string) => boolean;

const NO_SESSION_REPO: SessionRepoTest = () => false;

function lostPaths(
	ports: Ports,
	loss: WorkLoss,
	dir: string,
	sessionRepo: SessionRepoTest,
): readonly string[] {
	const { files, git } = ports;
	const root = git.gitRoot(dir);
	if (root === undefined) return [];
	const cwd = files.realPath(dir) ?? dir;
	const base = inFolder(files, root, cwd) ? cwd : root;
	const namedFiles = loss.pathspecs
		.filter(isLiteral)
		.map((pathspec) => rootRelative(files, pathspec, base, root));
	const excluded = excludedPaths(git, dir, loss);
	const changed = changedPaths(git, dir, loss);
	const session =
		(changed.length > 0 || loss.reachesNestedRepos === true) &&
		sessionRepo(root);
	const nested =
		session && loss.reachesNestedRepos === true
			? changedPaths(git, dir, {
					lost: "untracked",
					pathspecs: loss.pathspecs,
					removesNestedRepos: true,
				}).filter(
					(path) => path.endsWith("/") && extractionReaches(git, root, path),
				)
			: [];
	const lost = [...changed, ...nested].filter(
		(path) => !namedFiles.includes(path) && !excluded.has(path),
	);
	return session
		? lost.filter((path) => inUnboundRepo(files, root, path, sessionRepo))
		: lost;
}

function inUnboundRepo(
	files: FilePorts,
	root: string,
	path: string,
	sessionRepo: SessionRepoTest,
): boolean {
	const parts = path.replace(/\/$/, "").split("/");
	return parts.some((_, at) => {
		const folder = join(root, ...parts.slice(0, at + 1));
		return isRepoRoot(files, folder) && !sessionRepo(folder);
	});
}

function extractionReaches(
	git: GitPorts,
	root: string,
	nested: string,
): boolean {
	const path = nested.replace(/\/$/, "");
	const folder = `${path.toLowerCase()}/`;
	const held = git.gitRun(root, [
		...READ_ONLY_GIT,
		"ls-tree",
		"-r",
		"--name-only",
		"-z",
		"HEAD",
	]);
	const status = git.gitRun(join(root, path), [
		...READ_ONLY_GIT,
		"status",
		"--porcelain=v1",
		"-z",
		"--ignored",
	]);
	return (
		!held.ok ||
		held.stdout
			.toString("utf8")
			.split("\0")
			.some((tracked) => `${tracked.toLowerCase()}/`.startsWith(folder)) ||
		!status.ok ||
		status.stdout.length > 0
	);
}

function isRepoRoot(files: FilePorts, path: string): boolean {
	const kind = files.pathKind(path);
	if (kind === "unreadable") return true;
	return (
		kind === "directory" && files.pathKind(join(path, ".git")) !== "missing"
	);
}

const RECURSING_VERBS = new Set([
	"checkout",
	"read-tree",
	"reset",
	"restore",
	"switch",
]);

function hasSubmodules(git: GitPorts, dir: string): boolean {
	const staged = git.gitRun(dir, [
		...READ_ONLY_GIT,
		"ls-files",
		"--stage",
		"-z",
	]);
	return (
		!staged.ok ||
		staged.stdout
			.toString("utf8")
			.split("\0")
			.some((entry) => entry.startsWith("160000 "))
	);
}

function recursesSubmodules(ports: Ports, git: GitInvocation): boolean {
	return RECURSING_VERBS.has(git.sub) && hasSubmodules(ports.git, git.dir);
}

type IndexEffect = {
	readonly kind: "staged" | "unstaged" | "untracked" | "unknown";
	readonly certainFor: ShellStep | undefined;
};

function restoreSource(
	args: readonly string[],
	flags: readonly string[],
): string | undefined {
	const source = flags.findLast(
		(flag) =>
			flag.startsWith("-s") || isLongForm(flag.split("=")[0] ?? "", "--source"),
	);
	if (source === undefined) return undefined;
	if (source.startsWith("-s") && source.length > 2) return source.slice(2);
	const equal = source.indexOf("=");
	return equal >= 0 ? source.slice(equal + 1) : args[args.indexOf(source) + 1];
}

function indexKind(
	add: boolean,
	inTree: boolean | undefined,
): IndexEffect["kind"] {
	if (add) return "staged";
	if (inTree === undefined) return "unknown";
	return inTree ? "unstaged" : "untracked";
}

function rememberIndex(
	step: ShellStep,
	git: GitInvocation,
	shell: ShellState,
): void {
	if (
		shell.next === undefined ||
		!["add", "restore", "reset"].includes(git.sub)
	)
		return;
	const { flags, plain, dashed } = operands(git.args, [
		"--pathspec-from-file",
		"--chmod",
		"--source",
		"-s",
	]);
	if (dryRun(flags)) return;
	const add = git.sub === "add";
	const reset = git.sub === "reset";
	if (
		reset &&
		flags.some(
			(flag) =>
				!["--mixed", "-q", "--quiet", "--pathspec-file-nul"].includes(flag) &&
				!readsPathspecFile([flag]),
		)
	)
		return;
	if (
		git.sub === "restore" &&
		(!hasFlag(flags, "--staged", "S") || hasFlag(flags, "--worktree", "W"))
	)
		return;
	const unknown =
		readsPathspecFile(flags) || step.words.some((word) => word.dynamic);
	const [first, ...rest] = plain;
	const resetTree =
		reset &&
		first !== undefined &&
		(dashed !== undefined ||
			first === "HEAD" ||
			treeishIn(shell.ports.git, git.dir)(first))
			? first
			: undefined;
	const paths =
		resetTree === undefined ? [...plain, ...(dashed ?? [])] : (dashed ?? rest);
	const tracked = add && hasFlag(flags, "--update", "u");
	const all =
		reset ||
		hasFlag(flags, "--all", "A") ||
		flags.includes("--no-ignore-removal");
	if (paths.length === 0 && !unknown && !tracked && !all) return;
	const root = shell.ports.git.gitRoot(git.dir);
	if (root === undefined) return;
	const effects = shell.indexes.get(root) ?? new Map<string, IndexEffect>();
	const selected = unknown || paths.length === 0 ? WHOLE_TREE : paths;
	const target =
		git.sub === "restore" ? restoreSource(git.args, flags) : resetTree;
	const otherTree = target !== undefined && target !== "HEAD";
	const entries = otherTree
		? treePaths(shell.ports.git, git.dir, target)
		: undefined;
	const certain =
		!unknown &&
		!movesPlace(step) &&
		!movesPlace(shell.next) &&
		shell.next.simple.andOr === "&&" &&
		flags.every((flag) =>
			/^(?:-[AfuSvq]+|--all|--update|--force|--verbose|--staged|--mixed|--quiet)$/.test(
				flag,
			),
		);
	for (const { path, index } of pathStatuses(
		shell.ports.git,
		git.dir,
		selected,
	)) {
		if (path.endsWith("/") || (tracked && index === "?")) continue;
		const inTree = otherTree
			? entries?.has(path)
			: index !== "A" && index !== "?";
		effects.set(path, {
			kind: indexKind(add, inTree),
			certainFor: certain ? shell.next : undefined,
		});
	}
	shell.indexes.set(root, effects);
}

function cleanRequiresForce(
	step: ShellStep,
	git: GitInvocation,
	shell: ShellState,
): boolean {
	const config = envConfig([...shell.exported, ...step.env]);
	const settings = [...config.settings, ...git.config].filter((setting) =>
		/^clean\.requireforce(?:=|$)/i.test(setting),
	);
	return (
		!config.unread &&
		shell.ports.git.gitText(git.dir, [
			...READ_ONLY_GIT,
			...settings.flatMap((setting) => ["-c", setting]),
			"config",
			"--bool",
			"--get",
			"clean.requireForce",
		]) !== "false"
	);
}

function withIndex(
	loss: WorkLoss,
	step: ShellStep,
	dir: string,
	shell: ShellState,
): WorkLoss {
	if (shell.indexes.size === 0) return loss;
	const root = shell.ports.git.gitRoot(dir);
	const effects = root === undefined ? undefined : shell.indexes.get(root);
	if (effects === undefined) return loss;
	return {
		...loss,
		indexLoss: (path, kind) => {
			const effect = effects.get(path);
			if (!effect) return undefined;
			if (effect.kind === "unknown") return true;
			const lost =
				kind === "tracked" ? effect.kind !== "untracked" : effect.kind === kind;
			return lost || effect.certainFor === step ? lost : undefined;
		},
	};
}

function workLossReasons(
	step: ShellStep,
	git: GitInvocation,
	shell: ShellState,
): readonly string[] {
	rememberIndex(step, git, shell);
	const loss = workLoss(
		git,
		treeishIn(shell.ports.git, git.dir),
		git.sub !== "clean" || cleanRequiresForce(step, git, shell),
	);
	return loss === undefined
		? []
		: lossReasons(
				shell.ports,
				step.values.join(" "),
				withIndex(loss, step, git.dir, shell),
				git.dir,
				(root) =>
					shell.sessionRepo(root) && !recursesSubmodules(shell.ports, git),
			);
}

const TAR_LIST = /^(?:--list|-[A-Za-z]*t[A-Za-z]*|[A-Za-z]*t[A-Za-z]*)$/;
const TAR_EXTRACT =
	/^(?:--extract|--get|-[A-Za-z]*x[A-Za-z]*|[A-Za-z]*x[A-Za-z]*)$/;

function tarExtracts(step: ShellStep): boolean {
	const [program, ...args] = step.words;
	if (program === undefined || basename(program.value) !== "tar") return false;
	const lists = args.some((arg, at) =>
		at === 0
			? TAR_LIST.test(arg.value)
			: /^(?:--list|-[A-Za-z]*t)/.test(arg.value),
	);
	return (
		!lists ||
		step.env.length > 0 ||
		args.some((arg) => arg.dynamic || TAR_EXTRACT.test(arg.value))
	);
}

const TAR_HERE =
	/^(?:-|-?[fkmopvx]+|--(?:extract|get|verbose|keep-old-files|file(?:=-)?))$/;

function archivesHead(step: ShellStep, tar: ShellStep): boolean {
	return (
		step.env.length === 0 &&
		step.dir === tar.dir &&
		step.words.every((word) => !word.dynamic) &&
		step.values.join(" ") === "git archive HEAD"
	);
}

function extractsHere(step: ShellStep): boolean {
	return (
		step.env.length === 0 &&
		step.words.slice(1).every((word) => TAR_HERE.test(word.value))
	);
}

function statusFails(git: GitPorts, dir: string): boolean {
	return (
		git.gitRoot(dir) !== undefined &&
		!git.gitRun(dir, [...READ_ONLY_GIT, "status", "--porcelain=v1", "-z"]).ok
	);
}

function extractReasons(
	step: ShellStep,
	previous: ShellStep | undefined,
	shell: ShellState,
): readonly string[] {
	if (step.simple.piped !== true || previous === undefined) return [];
	const source = readGit(previous);
	if (
		source.kind !== "plain" ||
		source.git.sub !== "archive" ||
		!tarExtracts(step)
	)
		return [];
	const command = `${previous.values.join(" ")} | ${step.values.join(" ")}`;
	if (statusFails(shell.ports.git, step.dir))
		return [
			`${command} extracts files, and git status fails in ${step.dir}, so astack cannot see the uncommitted changes that it discards. ${OWNER_GATE}`,
		];
	const exempt = extractsHere(step) && archivesHead(previous, step);
	return lossReasons(
		shell.ports,
		command,
		{ lost: "tracked", pathspecs: WHOLE_TREE, reachesNestedRepos: exempt },
		step.dir,
		exempt ? shell.sessionRepo : NO_SESSION_REPO,
	);
}

function lossReasons(
	ports: Ports,
	command: string,
	loss: WorkLoss,
	dir: string,
	sessionRepo: SessionRepoTest,
): readonly string[] {
	const lost = lostPaths(ports, loss, dir, sessionRepo);
	if (lost.length === 0) return [];
	const effect =
		loss.lost === "untracked"
			? "deletes the untracked files"
			: "discards the uncommitted changes in";
	const more = lost.length > 3 ? ` and ${lost.length - 3} more` : "";
	return [
		`${command} ${effect} ${lost.slice(0, 3).join(", ")}${more}. ${OWNER_GATE}`,
	];
}

const SKIP_NAME = /^(?:HUSKY|LEFTHOOK)(?:=|$)/i;
const SKIP_VARIABLE = /^(?:HUSKY|LEFTHOOK)=(?:0|false)$/i;
const CONFIG_NAME = /^GIT_CONFIG(?:_\w+)?(?==|$)/;
const INCLUDE_KEY = /^include(?:if\..*)?\.path$/i;
const PUSHES_UNRECORDED = ["--all", "--branches", "--mirror", "--tags"];
const PUSH_VALUE_FLAGS = [
	"-o",
	"--exec",
	"--push-option",
	"--receive-pack",
	"--repo",
];

type ShellState = {
	readonly workflow: boolean;
	readonly exported: readonly Word[];
	readonly indexes: Map<string, Map<string, IndexEffect>>;
	readonly next: ShellStep | undefined;
	readonly env: Env;
	readonly sessionRepo: SessionRepoTest;
	readonly ports: Ports;
};

function isSkipVariable(word: Word): boolean {
	return (
		SKIP_NAME.test(word.value) &&
		(word.dynamic ||
			!word.value.includes("=") ||
			SKIP_VARIABLE.test(word.value))
	);
}

type EnvConfig = {
	readonly words: readonly Word[];
	readonly settings: readonly string[];
	readonly unread: boolean;
};

function envConfig(env: readonly Word[]): EnvConfig {
	const words = env.filter((word) => CONFIG_NAME.test(word.value));
	const latest = new Map<string, Word>();
	for (const word of words)
		latest.set(CONFIG_NAME.exec(word.value)?.[0] ?? "", word);
	const value = (name: string): string | undefined => {
		const word = latest.get(name);
		return word === undefined || word.dynamic || !word.value.includes("=")
			? undefined
			: word.value.slice(name.length + 1);
	};
	const count = value("GIT_CONFIG_COUNT");
	const pairs = count !== undefined && /^\d+$/.test(count) ? Number(count) : -1;
	const read = new Set(["GIT_CONFIG_COUNT"]);
	const settings: string[] = [];
	for (let at = 0; at < pairs && at * 2 < latest.size; at++) {
		const key = value(`GIT_CONFIG_KEY_${at}`);
		const setting = value(`GIT_CONFIG_VALUE_${at}`);
		if (key === undefined || setting === undefined) break;
		settings.push(`${key}=${setting}`);
		read.add(`GIT_CONFIG_KEY_${at}`).add(`GIT_CONFIG_VALUE_${at}`);
	}
	return {
		words,
		settings,
		unread:
			words.length > 0 &&
			(settings.length !== pairs ||
				[...latest.keys()].some((name) => !read.has(name))),
	};
}

const HOOK_NAMES = [
	"applypatch-msg",
	"commit-msg",
	"fsmonitor-watchman",
	"p4-changelist",
	"p4-post-changelist",
	"p4-pre-submit",
	"p4-prepare-changelist",
	"post-applypatch",
	"post-checkout",
	"post-commit",
	"post-index-change",
	"post-merge",
	"post-receive",
	"post-rewrite",
	"post-update",
	"pre-applypatch",
	"pre-auto-gc",
	"pre-commit",
	"pre-merge-commit",
	"pre-push",
	"pre-rebase",
	"pre-receive",
	"prepare-commit-msg",
	"proc-receive",
	"push-to-checkout",
	"reference-transaction",
	"sendemail-validate",
	"update",
];

type ActiveHooks = { readonly dir: string; readonly names: readonly string[] };

function activeHooks(ports: Ports, root: string): ActiveHooks | undefined {
	const folder = ports.git.gitText(root, [
		...READ_ONLY_GIT,
		"rev-parse",
		"--git-path",
		"hooks",
	]);
	if (folder === undefined) return undefined;
	const dir = resolve(root, folder);
	return {
		dir,
		names: HOOK_NAMES.filter((name) =>
			ports.files.isExecutable(join(dir, name)),
		),
	};
}

const EXECUTABLE_BLOB = /^100755 blob ([0-9a-f]+)\t([\s\S]*)$/;

function headHooks(
	git: GitPorts,
	root: string,
	path: string,
): ReadonlyMap<string, string> {
	const prefix = path === "" ? "" : `${path}/`;
	const listed = git.gitRun(root, [
		...READ_ONLY_GIT,
		"ls-tree",
		"-z",
		"--full-tree",
		"HEAD",
		"--",
		...HOOK_NAMES.map((name) => `:(literal)${prefix}${name}`),
	]);
	if (!listed.ok) return new Map();
	return new Map(
		listed.stdout
			.toString("utf8")
			.split("\0")
			.flatMap((entry): [string, string][] => {
				const [, blob, tracked] = EXECUTABLE_BLOB.exec(entry) ?? [];
				const name = tracked?.slice(prefix.length);
				return blob !== undefined &&
					tracked === `${prefix}${name}` &&
					name !== undefined &&
					HOOK_NAMES.includes(name)
					? [[name, blob]]
					: [];
			}),
	);
}

function blobIds(
	git: GitPorts,
	root: string,
	files: readonly string[],
): readonly string[] {
	if (files.length === 0) return [];
	const hashed = git.gitText(root, [
		...READ_ONLY_GIT,
		"hash-object",
		"--no-filters",
		"--",
		...files,
	]);
	return hashed === undefined ? [] : hashed.split("\n");
}

function changedUnder(git: GitPorts, root: string, path: string): boolean {
	const status = git.gitRun(root, [
		...READ_ONLY_GIT,
		"status",
		"--porcelain=v1",
		"-z",
		"--untracked-files=all",
		"--ignored",
		"--",
		`:(literal)${path === "" ? "." : path}`,
	]);
	return !status.ok || status.stdout.length > 0;
}

function hooksFolder(
	files: FilePorts,
	root: string,
	folder: string,
): string | undefined {
	if (folder === "" || folder.split(/[\\/]/).includes("..")) return undefined;
	const top = files.realPath(root) ?? root;
	const real = files.realPath(resolve(root, folder));
	if (real === undefined || real !== resolve(top, folder)) return undefined;
	const path = relative(top, real);
	return path.startsWith("..") || isAbsolute(path) ? undefined : toPosix(path);
}

function tracksHooks(ports: Ports, dir: string, folder: string): boolean {
	const { files, git } = ports;
	const root = git.gitRoot(dir);
	const path =
		root === undefined ? undefined : hooksFolder(files, root, folder);
	const active = root === undefined ? undefined : activeHooks(ports, root);
	if (root === undefined || path === undefined || active === undefined)
		return false;
	if (files.realPath(active.dir) === files.realPath(join(root, path)))
		return true;
	const tracked = headHooks(git, root, path);
	if (tracked.size === 0 || changedUnder(git, root, path)) return false;
	const ids = blobIds(
		git,
		root,
		active.names.map((name) => join(active.dir, name)),
	);
	return (
		ids.length === active.names.length &&
		active.names.every((name, at) => tracked.get(name) === ids[at])
	);
}

function turnsHooksOff(ports: Ports, setting: string, dir: string): boolean {
	const at = setting.indexOf("=");
	const key = at < 0 ? setting : setting.slice(0, at);
	return (
		INCLUDE_KEY.test(key) ||
		(HOOKS_PATH_KEY.test(key) &&
			!tracksHooks(ports, dir, at < 0 ? "" : setting.slice(at + 1)))
	);
}

function noVerify(git: GitInvocation, flags: readonly string[]): boolean {
	return flags.some(
		(flag) =>
			isLongForm(flag, "--no-verify") ||
			(git.sub === "commit" && /^-[A-Za-z]*n[A-Za-z]*$/.test(flag)),
	);
}

function skipForm(
	step: ShellStep,
	git: GitInvocation,
	flags: readonly string[],
	shell: ShellState,
): string | undefined {
	if (noVerify(git, flags)) return `git ${git.sub} --no-verify`;
	const env = [...shell.exported, ...step.env];
	const config = envConfig(env);
	const turnsOff = (setting: string) =>
		turnsHooksOff(shell.ports, setting, git.dir);
	const fromEnv = config.unread || config.settings.some(turnsOff);
	const shown = [
		...env.filter(isSkipVariable),
		...(fromEnv ? config.words : []),
	].map((word) => word.value);
	return shown.length > 0 || git.config.some(turnsOff)
		? [...shown, ...step.values].join(" ")
		: undefined;
}

function recorded(spec: string, dir: string, shell: ShellState): boolean {
	const source = spec.replace(/^\+/, "").split(":")[0] ?? "";
	if (source === "") return false;
	const sha = shell.ports.git.gitText(dir, [
		"rev-parse",
		"--verify",
		"--quiet",
		`${source}^{commit}`,
	]);
	const record = sha === undefined ? undefined : loadGateRecord(shell.env, sha);
	const blobs =
		sha === undefined || record === undefined
			? undefined
			: profileBlobs(shell.ports.git, dir, sha, record.baseSha);
	return (
		record !== undefined &&
		blobs !== undefined &&
		sameProfile(record, blobs.source, blobs.base)
	);
}

function skipPushReasons(
	form: string,
	git: GitInvocation,
	refspecs: readonly string[],
	shell: ShellState,
): readonly string[] {
	const skips = `${form} skips the git hooks of the repo`;
	if (git.args.some((arg) => PUSHES_UNRECORDED.includes(arg)))
		return [
			`${skips}, and it pushes refs that astack gates run cannot record. ${OWNER_GATE}`,
		];
	const sources = refspecs.length === 0 ? ["HEAD"] : refspecs;
	const missing = sources.filter((spec) => !recorded(spec, git.dir, shell));
	return missing.length === 0
		? []
		: [
				`${skips}. astack gates run has no green record for ${missing.join(", ")}, so this is an owner gate. Ask the owner, or run astack gates run --base <ref> on a clean tree, then push again.`,
			];
}

function hooksPathReasons(
	step: ShellStep,
	git: GitInvocation,
	ports: Ports,
): readonly string[] {
	const { flags, plain } = operands(git.args, [
		"-f",
		"--blob",
		"--comment",
		"--default",
		"--file",
		"--type",
		"--value",
	]);
	const verbs = ["get", "list", "set", "unset"];
	const action = verbs.includes(plain[0] ?? "") ? plain[0] : undefined;
	const [key, value] = action === undefined ? plain : plain.slice(1);
	if (key === undefined || !(HOOKS_PATH_KEY.test(key) || INCLUDE_KEY.test(key)))
		return [];
	const unsets =
		action === "unset" || flags.some((flag) => /^--unset(?:-all)?$/.test(flag));
	const reads =
		action === "get" ||
		action === "list" ||
		flags.some((flag) => /^(?:--get|--list|-l)/.test(flag)) ||
		(!unsets && value === undefined);
	if (
		reads ||
		(!unsets &&
			value !== undefined &&
			HOOKS_PATH_KEY.test(key) &&
			tracksHooks(ports, git.dir, value))
	)
		return [];
	return [
		`${step.values.join(" ")} skips the git hooks of the repo. ${OWNER_GATE}`,
	];
}

function gitReasons(
	step: ShellStep,
	git: GitInvocation,
	shell: ShellState,
): readonly string[] {
	if (!shell.workflow && git.sub !== "push") return [];
	if (git.sub === "config") return hooksPathReasons(step, git, shell.ports);
	const flags = git.args.filter((arg) => arg.startsWith("-"));
	const form = shell.workflow ? skipForm(step, git, flags, shell) : undefined;
	if (git.sub === "commit")
		return form === undefined
			? []
			: [`${form} skips the git hooks of the repo. ${OWNER_GATE}`];
	if (git.sub !== "push") return [];
	const refspecs = operands(git.args, PUSH_VALUE_FLAGS).plain.slice(1);
	const reasons: string[] =
		form === undefined ? [] : [...skipPushReasons(form, git, refspecs, shell)];
	const forced =
		flags.some(
			(flag) =>
				flag === "--force" ||
				flag.startsWith("--force-with-lease") ||
				flag === "--force-if-includes" ||
				/^-[A-Za-z]*f[A-Za-z]*$/.test(flag),
		) || refspecs.some((spec) => spec.startsWith("+"));
	if (!forced) return reasons;
	const shared = pushTargets(refspecs, git.dir, shell.ports.git).filter(
		(target) => SHARED_BRANCH.test(target),
	);
	if (shared.length > 0)
		reasons.push(
			`A force-push to the shared branch ${shared.join(", ")} rewrites the history of other people. ${OWNER_GATE}`,
		);
	return reasons;
}

const LOST_BY_VERB: ReadonlyMap<string, LostChange> = new Map([
	["apply", "tracked"],
	["checkout", "tracked"],
	["checkout-index", "tracked"],
	["clean", "untracked"],
	["read-tree", "tracked"],
	["reset", "tracked"],
	["restore", "tracked"],
	["rm", "tracked"],
	["switch", "tracked"],
]);

function shown(words: readonly Word[]): string {
	return words
		.map((word) => {
			if (!word.dynamic) return word.value;
			return word.value === "" ? "$(...)" : `$${word.value}`;
		})
		.join(" ");
}

function rewriteAs(part: string, form: string): string {
	return `astack did not run the command. Write ${part} as ${form} and run it again.`;
}

function rewriteWord(word: Word): string {
	if (!word.dynamic) return rewriteAs("the folder of cd", "an absolute path");
	return rewriteAs(
		/\s/.test(word.value) ? `the variable in "${word.value}"` : shown([word]),
		"a literal",
	);
}

function unreadPart(step: ShellStep): string {
	switch (step.unreadable) {
		case "stdin":
			return "the script of the shell";
		case "depth":
			return "the script below level 4";
		case "wrapper":
			return `the flags of ${step.values[0]}`;
		case "folder":
		case "body":
		case "program":
		case undefined:
			return shown(step.words);
	}
}

const FORCE_FLAG = /^(?:--force\S*|-[A-Za-z]*f[A-Za-z]*|\+\S+)$/;
const COMMIT_SKIP_FLAG = /^-[A-Za-z]*n[A-Za-z]*$/;

function showsSkipOrForce(
	step: ShellStep,
	verb: string | undefined,
	exported: readonly Word[],
): boolean {
	const valued = VERB_VALUE_FLAGS.get(verb ?? "") ?? [];
	const readable = step.unreadable === undefined && verb !== undefined;
	const words = readable
		? step.values.filter((_, at) => !valued.includes(step.values[at - 1] ?? ""))
		: step.values.flatMap((value) => value.split(/\s+/));
	const tokens = [
		...words,
		...(step.simple.substitutions ?? []).flatMap((body) => body.split(/\s+/)),
	];
	return (
		[...exported, ...step.env].some(
			(word) => isSkipVariable(word) || CONFIG_NAME.test(word.value),
		) ||
		tokens.some(
			(token) =>
				isLongForm(token, "--no-verify") ||
				HOOKS_PATH_KEY.test(token.split("=")[0] ?? "") ||
				INCLUDE_KEY.test(token.split("=")[0] ?? "") ||
				(verb === "commit"
					? COMMIT_SKIP_FLAG.test(token)
					: FORCE_FLAG.test(token)),
		)
	);
}

function unreadableReasons(
	step: ShellStep,
	read: Extract<GitRead, { kind: "unreadable" }>,
	shell: ShellState,
): readonly string[] {
	if (!shell.workflow && (read.verb === "commit" || read.verb === "config"))
		return [];
	const lost =
		read.verb === undefined ? undefined : LOST_BY_VERB.get(read.verb);
	if (
		lost !== undefined &&
		read.dir !== undefined &&
		lostPaths(
			shell.ports,
			withIndex({ lost, pathspecs: WHOLE_TREE }, step, read.dir, shell),
			read.dir,
			shell.sessionRepo,
		).length === 0
	)
		return [];
	const ending = showsSkipOrForce(step, read.verb, shell.exported)
		? OWNER_GATE
		: read.word === undefined
			? rewriteAs(unreadPart(step), "plain literal steps")
			: rewriteWord(read.word);
	return [
		`astack cannot read ${shown(step.words)}, because ${read.cause}. ${ending}`,
	];
}

function placedShell(shell: ShellState, git: GitInvocation): ShellState {
	const flags = [
		...git.placement,
		...git.config
			.filter((setting) => /^core\.worktree=/i.test(setting))
			.flatMap((setting) => ["-c", setting]),
	];
	if (flags.length === 0) return shell;
	const source = shell.ports.git;
	const placed: GitPorts = {
		...source,
		gitRun: (dir, args, input) =>
			source.gitRun(dir, [...flags, ...args], input),
		gitText: (dir, args) => source.gitText(dir, [...flags, ...args]),
		gitRoot: (dir) =>
			source.gitText(dir, [...flags, "rev-parse", "--show-toplevel"]),
		gitBranch: (dir) =>
			source.gitText(dir, [
				...flags,
				"symbolic-ref",
				"--quiet",
				"--short",
				"HEAD",
			]),
	};
	return { ...shell, ports: { ...shell.ports, git: placed } };
}

function stepReasons(
	step: ShellStep,
	previous: ShellStep | undefined,
	shell: ShellState,
): readonly string[] {
	const read = readGit(step, shell.exported);
	switch (read.kind) {
		case "none":
			return [
				...packageReasons(step, shell),
				...extractReasons(step, previous, shell),
			];
		case "unreadable":
			return [...unreadableReasons(step, read, shell)];
		case "plain": {
			const selected = placedShell(shell, read.git);
			return [
				...gitReasons(step, read.git, selected),
				...workLossReasons(step, read.git, selected),
			];
		}
	}
}

function isAllExport(option: string): boolean {
	return option.replaceAll("_", "").toLowerCase() === "allexport";
}

const ZSH_OPTIONS = /^options\[/;

function exportsVariables(step: ShellStep): boolean {
	const [name = "", ...args] = step.values;
	if (ZSH_OPTIONS.test(name)) return true;
	switch (name) {
		case "export":
			return true;
		case "declare":
		case "typeset":
			return args.some((arg) => /^-[A-Za-z]*x/.test(arg));
		case "set":
			return args.some(
				(arg, at) =>
					/^-[A-Za-z]*a/.test(arg) ||
					(arg === "-o" && isAllExport(args[at + 1] ?? "")),
			);
		case "setopt":
		case "unsetopt":
			return true;
		default:
			return false;
	}
}

function exportedWords(steps: readonly ShellStep[], index: number): Word[] {
	const earlier = steps.slice(0, index);
	const forms = earlier.filter(exportsVariables);
	if (forms.length === 0) return [];
	const hookWord = (word: Word) =>
		SKIP_NAME.test(word.value) ||
		CONFIG_NAME.test(word.value) ||
		isPlaceVariable(word);
	return [
		...forms.flatMap((step) => step.words.slice(1).filter(hookWord)),
		...earlier
			.filter((step) => step.words.length === 0)
			.flatMap((step) => step.env.filter(hookWord)),
	];
}

function placedLine(steps: readonly ShellStep[], env: Env): boolean {
	return (
		Object.entries(env).some(
			([key, value]) =>
				value !== undefined && isPlaceVariable({ value: key, dynamic: false }),
		) || steps.some(movesPlace)
	);
}

function sessionRepoTest(
	repos: SessionRepos,
	placed: boolean,
	ports: Ports,
): SessionRepoTest {
	return placed ? NO_SESSION_REPO : (root) => isSessionRepo(repos, root, ports);
}

type RecordFolder = {
	readonly path: string;
	readonly name: string;
	readonly writer: string;
};

function recordFolders(env: Env, files: FilePorts): readonly RecordFolder[] {
	const state = stateDir(env);
	return state === undefined
		? []
		: [
				{
					path: realFile(files.realPath, join(state, "gates")),
					name: "gate record folder",
					writer: "astack gates run writes a gate record",
				},
				{
					path: realFile(files.realPath, join(state, "session-repos")),
					name: "session repo record folder",
					writer: "the destructive hook writes a session repo record",
				},
			];
}

function inFolder(files: FilePorts, folder: string, path: string): boolean {
	const inside = relative(folder, realFile(files.realPath, path));
	return inside === "" || (!inside.startsWith("..") && !isAbsolute(inside));
}

function folderReason(what: string, folder: RecordFolder): string {
	return `${what} writes into the ${folder.name} ${folder.path}, and only ${folder.writer}. ${OWNER_GATE}`;
}

const GLOB_START = /[*?[{]/;

function globFolder(text: string): string {
	const head = text.slice(0, Math.max(0, text.search(GLOB_START)));
	return head.slice(0, head.lastIndexOf("/") + 1) || ".";
}

type Location = {
	readonly paths: readonly string[];
	readonly unknown: boolean;
};

function located(step: ShellStep, word: Word, env: Env): Location {
	if (word.dynamic) return { paths: [], unknown: true };
	const home = (text: string) =>
		word.tilde === true && env.HOME && (text === "~" || text.startsWith("~/"))
			? join(env.HOME, text.slice(1))
			: text;
	const texts = [word.value, word.value.slice(word.value.indexOf("=") + 1)]
		.filter((text) => text !== "")
		.map(home);
	const expanded = [
		...texts,
		...(word.expands === true ? texts.map(globFolder) : []),
	];
	if (step.unreadable === "folder") {
		const absolute = expanded.filter((text) => isAbsolute(text));
		return {
			paths: absolute.map((text) => resolve(text)),
			unknown: absolute.length < expanded.length,
		};
	}
	return {
		paths: expanded.map((text) => resolve(step.dir, text)),
		unknown: false,
	};
}

function isGit(word: Word | undefined): boolean {
	return word !== undefined && !word.dynamic && word.value === "git";
}

function operandLocations(
	step: ShellStep,
	words: readonly Word[],
	env: Env,
): readonly Location[] {
	const scripts = sedScripts(step.words).filter((word) => !word.dynamic);
	const git = isGit(step.words[0])
		? gitInvocation(step.values, step.dir)
		: undefined;
	const operands =
		git === undefined
			? []
			: step.words.slice(step.words.length - git.args.length);
	const place = step.words.slice(0, step.words.length - operands.length);
	const dir =
		git === undefined || place.some((word) => word.dynamic)
			? step.dir
			: git.dir;
	return words.map((word) =>
		scripts.includes(word)
			? { paths: [], unknown: false }
			: located(operands.includes(word) ? { ...step, dir } : step, word, env),
	);
}

function reaches(files: FilePorts, folder: string, path: string): boolean {
	return (
		inFolder(files, folder, path) ||
		inFolder(files, realFile(files.realPath, path), folder)
	);
}

const STATE_VARIABLE =
	/\$(?:\{(HOME|XDG_STATE_HOME|ASTACK_STATE_DIR)\}|(HOME|XDG_STATE_HOME|ASTACK_STATE_DIR)(?!\w))/g;
const PLAIN_PATH = /^[\w./@+-]+$/;
const TILDE_BEFORE = /[\s;|&(=:<>]/;
const TILDE_AFTER = /[\s;|&)/]/;

function expandTildes(command: string, home: string): string {
	let out = "";
	let single = false;
	let double = false;
	for (let i = 0; i < command.length; i++) {
		const ch = command[i] ?? "";
		if (!single && ch === "\\" && i + 1 < command.length) {
			out += command.slice(i, i + 2);
			i++;
			continue;
		}
		if (!double && ch === "'") {
			single = !single;
			out += ch;
			continue;
		}
		if (!single && ch === '"') {
			double = !double;
			out += ch;
			continue;
		}
		if (
			!single &&
			!double &&
			ch === "~" &&
			(i === 0 || TILDE_BEFORE.test(command[i - 1] ?? "")) &&
			(i + 1 === command.length || TILDE_AFTER.test(command[i + 1] ?? ""))
		) {
			out += home;
			continue;
		}
		out += ch;
	}
	return out;
}

function expandStatePaths(command: string, env: Env): string {
	const withVars = command.replace(
		STATE_VARIABLE,
		(match, braced: string | undefined, bare: string | undefined) => {
			const value = env[braced ?? bare ?? ""];
			return value !== undefined && PLAIN_PATH.test(value) ? value : match;
		},
	);
	return env.HOME !== undefined && PLAIN_PATH.test(env.HOME)
		? expandTildes(withVars, env.HOME)
		: withVars;
}

const RECORD_NAME = /(?<![\w.-])(?:gates|session-repos)(?![\w.-])/i;
function namesRecordFolder(
	command: string,
	env: Env,
	files: FilePorts,
): boolean {
	const state = stateDir(env);
	return (
		RECORD_NAME.test(withoutNoteBodies(command)) ||
		(state !== undefined &&
			(command.includes(state) ||
				command.includes(files.realPath(state) ?? state)))
	);
}

function unplacedEnding(
	step: ShellStep,
	words: readonly Word[],
	locations: readonly Location[],
): string {
	const unplaced = words.find((_, at) => locations[at]?.unknown === true);
	const word = unplaced?.dynamic === false ? step.folderWord : unplaced;
	return word === undefined
		? rewriteAs(
				`the script of ${step.values.find((value) => SCRIPT_FLAG.test(value))}`,
				"plain literal steps",
			)
		: rewriteWord(word);
}

function recordFolderReasons(
	command: string,
	cwd: string,
	folders: readonly RecordFolder[],
	env: Env,
	files: FilePorts,
): readonly string[] {
	if (folders.length === 0) return [];
	const expanded = expandStatePaths(command, env);
	const names = namesRecordFolder(expanded, env, files);
	const literals = literalVariables(expanded);
	return shellSteps(expanded, cwd, undefined, literals).flatMap((step) => {
		const writes = stepWrites(step);
		const words = [
			...writes.redirects,
			...(writes.operands.kind === "none" ? [] : step.words),
		];
		const runsScript =
			writes.operands.kind === "any" &&
			writes.operands.script &&
			!isGit(step.words[0]);
		const locations = operandLocations(step, words, env);
		const label = shown(step.words) || "A redirect";
		const paths = locations.flatMap((location) => location.paths);
		const reached = folders.filter((folder) =>
			paths.some((path) => reaches(files, folder.path, path)),
		);
		if (reached.length > 0)
			return reached.map((folder) => folderReason(label, folder));
		return names &&
			(runsScript || locations.some((location) => location.unknown))
			? [
					`astack cannot read where ${label} writes. The command names a record folder of astack, the gate record folder or the session repo record folder. ${unplacedEnding(step, words, locations)}`,
				]
			: [];
	});
}

function touchesRepo(
	steps: readonly ShellStep[],
	root: string,
	env: Env,
	files: FilePorts,
): boolean {
	const folder = realFile(files.realPath, root);
	const inside = (path: string) => inFolder(files, folder, path);
	return steps.some((step) => {
		const [program, ...args] = step.words;
		const writes = stepWrites(step);
		if (writes.operands.kind === "none" && writes.redirects.length === 0)
			return false;
		const unknown = step.unreadable === "folder";
		const here = unknown || inside(step.dir);
		if (
			here &&
			(program?.dynamic === true || (step.unreadable !== undefined && !unknown))
		)
			return true;
		if (isGit(program)) return false;
		const writeWords = [
			...writes.redirects,
			...(writes.operands.kind === "none" ? [] : args),
		];
		const words = [
			...args,
			...step.simple.redirects.map((redirect) => redirect.target),
		];
		const pathsOf = (list: readonly Word[]) =>
			list.flatMap((word) =>
				located(step, word, env).paths.filter(
					(path) => !basename(path).startsWith("-"),
				),
			);
		const writePaths = pathsOf(writeWords);
		const paths = pathsOf(words);
		const writesInside =
			writes.operands.kind === "none"
				? writePaths.some(inside) ||
					(here &&
						writes.redirects.some((word) => located(step, word, env).unknown))
				: here || writePaths.some(inside);
		return (
			writesInside &&
			(unknown
				? words.length > 0
				: words.some((word) => word.dynamic) ||
					paths.some((path) => !inside(path)))
		);
	});
}

export const handler = defineHandler({
	id: "destructive",
	on: ["shell", "write", "edit"],
	run: (event, context) => {
		const { ports } = context;
		const folders = recordFolders(context.env, ports.files);
		if (event.kind !== "shell")
			return denial(
				folders
					.filter((folder) =>
						inFolder(
							ports.files,
							folder.path,
							resolve(context.cwd, event.path),
						),
					)
					.map((folder) =>
						folderReason(
							`A ${event.kind === "write" ? "Write" : "Edit"} call to ${event.path}`,
							folder,
						),
					),
			);
		const records = denial(
			recordFolderReasons(
				event.command,
				event.cwd,
				folders,
				context.env,
				ports.files,
			),
		);
		const steps = shellSteps(event.command, event.cwd, context.env.HOME);
		const settled = settledRepos(context.env, context.session, ports);
		const repos = settled.filter(
			(repo) => !touchesRepo(steps, repo.path, context.env, ports.files),
		);
		if (repos.length !== settled.length)
			saveSessionRepos(context.env, context.session, repos);
		if (
			!/\b(?:supabase|git|npm|pnpm|yarn|bun|gates|session-repos)\b/i.test(
				event.command,
			)
		)
			return records;
		const placed = placedLine(steps, context.env);
		const sessionRepo = sessionRepoTest(repos, placed, ports);
		const environment = ["GIT_DIR", "GIT_WORK_TREE"].flatMap((name) =>
			context.env[name] === undefined
				? []
				: [{ value: `${name}=${context.env[name]}`, dynamic: false }],
		);
		const indexes: ShellState["indexes"] = new Map();
		const verdict = combineAll([
			...steps.map((step, index) =>
				denial(
					stepReasons(step, steps[index - 1], {
						workflow: context.hooks?.workflow !== false,
						exported: [...environment, ...exportedWords(steps, index)],
						indexes,
						next: steps[index + 1],
						env: context.env,
						sessionRepo,
						ports,
					}),
				),
			),
			records,
		]);
		if (verdict.kind !== "deny" && !placed)
			rememberRepos(
				context.env,
				context.session,
				repos,
				steps.flatMap((step) => {
					const target = madeRepoTarget(step);
					return target === undefined ||
						touchesRepo(steps, target, context.env, ports.files)
						? []
						: [target];
				}),
				ports.files,
			);
		return verdict;
	},
});
