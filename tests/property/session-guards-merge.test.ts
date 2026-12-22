import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import fc from "fast-check";
import type { OwnerWake } from "../../src/astack/cocode.ts";
import { runHook } from "../../src/astack/hook/dispatch.ts";
import type { Handler } from "../../src/astack/hook/events.ts";
import { mergeGuard } from "../../src/astack/hook/handlers/merge-guard.ts";
import { processPorts } from "../../src/astack/ports.ts";
import type { Env } from "../../src/astack/process.ts";
import {
	AUTHORITY,
	coCodeMergeInput,
	lapse,
	loadSessionGuards,
	MERGE_START,
	type MergeState,
	merge,
	oneOf,
	orderedPrompts,
	PR_OF,
	prompt,
	promptPayload,
	pullRequest,
	toolPayload,
	wake,
} from "../astack/session-guards-model.ts";

const MODEL = loadSessionGuards(join(import.meta.dir, "../.."));
const TEMP = mkdtempSync(join(tmpdir(), "astack-model-merge-"));
afterAll(() => rmSync(TEMP, { recursive: true, force: true }));

const WORKING_PROFILE: Readonly<Record<string, object>> = {
	turn: { authority: "turn" },
	standing: { authority: "standing" },
	base: { standingBases: ["main"] },
};

type Model = {
	state: MergeState;
	readonly attended: boolean;
	readonly authority: string;
};

type Real = {
	readonly session: string;
	readonly project: string;
	readonly env: Env;
	readonly guard: Handler;
	readonly clock: Clock;
	messages: number;
	previous?: string;
	source?: string;
};

type Clock = { now: number; reopened?: number };

const COCODE_SOURCES = ["verified", "automatic", "notification"];

function wakeOf(real: Real, source: string | undefined): OwnerWake | undefined {
	const newest = real.messages === 0 ? undefined : `m${real.messages}`;
	if (source === "notification") return { active: "notification", newest };
	return source === "verified" && newest !== undefined
		? { active: "owner", message: newest, previous: real.previous, newest }
		: undefined;
}

function hosted(source: string | undefined): boolean {
	return source !== undefined && COCODE_SOURCES.includes(source);
}

function hook(
	real: Real,
	event: "UserPromptSubmit" | "PreToolUse",
	payload: string,
	source = real.source,
) {
	const env = hosted(source)
		? {
				...real.env,
				CLAUDE_CODE_ENTRYPOINT: "cocode",
				COCODE_THREAD_ID: "active",
			}
		: real.env;
	return runHook("claude-code", event, payload, env, {
		cwd: real.project,
		today: "2026-11-22",
		ports: () => {
			const ports = processPorts();
			return {
				...ports,
				files: {
					...ports.files,
					ownerInput: () => (source === "verified" ? "input" : undefined),
					ownerWake: () => wakeOf(real, source),
				},
				git: {
					...ports.git,
					gitRoot: () => real.project,
					gitOrigin: () => "o/r",
					gitBranch: () => "topic",
				},
			};
		},
		handlers: [real.guard],
	});
}

class Prompt implements fc.Command<Model, Real> {
	constructor(
		readonly clauses: readonly string[],
		readonly source: string,
	) {}
	check(): boolean {
		return true;
	}
	run(model: Model, real: Real): void {
		if (this.source === "verified") {
			real.previous = real.messages === 0 ? undefined : `m${real.messages}`;
			real.messages++;
			real.clock.now++;
		}
		hook(
			real,
			"UserPromptSubmit",
			promptPayload(real.session, real.project, this.clauses, this.source),
			this.source,
		);
		if (
			this.source === "verified" ||
			this.source === "automatic" ||
			this.source === "user" ||
			(this.source === "none" && model.attended)
		)
			real.source = this.source;
		model.state = prompt(
			MODEL,
			model.state,
			this.clauses,
			this.source,
			model.attended,
		);
	}
	toString(): string {
		return `prompt(${this.clauses.join("+")}, ${this.source})`;
	}
}

class Wake implements fc.Command<Model, Real> {
	check(): boolean {
		return true;
	}
	run(model: Model, real: Real): void {
		hook(
			real,
			"UserPromptSubmit",
			promptPayload(real.session, real.project, ["other"], "automatic"),
			"notification",
		);
		real.source = "notification";
		model.state = wake(model.state);
	}
	toString(): string {
		return "wake";
	}
}

const LAPSES = {
	unread: (real: Real) => {
		real.messages++;
	},
	day: ({ clock }: Real) => {
		clock.now += 24 * 3_600_000;
	},
	reopen: ({ clock }: Real) => {
		clock.reopened = clock.now;
	},
};

class Lapse implements fc.Command<Model, Real> {
	constructor(readonly cause: keyof typeof LAPSES) {}
	check(): boolean {
		return true;
	}
	run(model: Model, real: Real): void {
		LAPSES[this.cause](real);
		model.state = lapse(model.state);
	}
	toString(): string {
		return `lapse(${this.cause})`;
	}
}

class EditProfile implements fc.Command<Model, Real> {
	constructor(readonly working: string) {}
	check(): boolean {
		return true;
	}
	run(_model: Model, real: Real): void {
		mkdirSync(join(real.project, ".astack"), { recursive: true });
		writeFileSync(
			join(real.project, ".astack/profile.json"),
			JSON.stringify({ merge: oneOf(WORKING_PROFILE, this.working) }),
		);
	}
	toString(): string {
		return `editProfile(${this.working})`;
	}
}

class Merge implements fc.Command<Model, Real> {
	constructor(readonly n: number) {}
	check(): boolean {
		return true;
	}
	run(model: Model, real: Real): void {
		const { number } = oneOf(PR_OF, String(this.n));
		const passed =
			hook(
				real,
				"PreToolUse",
				toolPayload(real.session, real.project, "Bash", {
					command: `gh pr merge ${number}`,
				}),
			).exit === 0;
		expect(passed).toBe(
			merge(model.state, model.authority, this.n, "gh", false),
		);
	}
	toString(): string {
		return `merge(${this.n})`;
	}
}

class ToolMerge implements fc.Command<Model, Real> {
	constructor(readonly n: number) {}
	check(): boolean {
		return true;
	}
	run(model: Model, real: Real): void {
		new Merge(this.n).run(model, real);
		const { number } = oneOf(PR_OF, String(this.n));
		const { state, authority } = model;
		const allowed = merge(state, authority, this.n, "cocode", false);
		const passed =
			hook(
				real,
				"PreToolUse",
				toolPayload(
					real.session,
					real.project,
					"mcp__cocode__pull_request_merge",
					coCodeMergeInput(number),
				),
			).exit === 0;
		expect(passed).toBe(hosted(real.source) && allowed);
		if (passed && state.run === "wake") wakeMerges++;
	}
	toString(): string {
		return `toolMerge(${this.n})`;
	}
}

const PROMPTS = orderedPrompts(MODEL);

const commands = [
	fc
		.tuple(
			fc.oneof(
				fc.constantFrom(...PROMPTS.filter((clauses) => clauses.length === 1)),
				fc.constantFrom(...PROMPTS.filter((clauses) => clauses.length > 1)),
			),
			fc.constantFrom(...MODEL.sources),
		)
		.map(([clauses, source]) => new Prompt(clauses, source)),
	fc
		.constantFrom(...Object.keys(WORKING_PROFILE))
		.map((working) => new EditProfile(working)),
	fc.constantFrom(...MODEL.prs).map((n) => new Merge(n)),
	fc.constant(new Wake()),
	fc
		.constantFrom<keyof typeof LAPSES>("unread", "day", "reopen")
		.map((cause) => new Lapse(cause)),
];

const wakeCommands = [
	fc
		.constantFrom("mergeOne", "other", "negatedMerge", "fullStop", "merge")
		.map((clause) => new Prompt([clause], "verified")),
	fc.constant(new Prompt(["mergeOne"], "verified")),
	fc.constant(new Prompt(["mergeOne"], "automatic")),
	fc.constantFrom(...PROMPTS).map((clauses) => new Prompt(clauses, "verified")),
	fc.constant(new Wake()),
	fc.constant(new Wake()),
	fc
		.constantFrom<keyof typeof LAPSES>("unread", "day", "reopen")
		.map((cause) => new Lapse(cause)),
	fc.constantFrom(...MODEL.prs).map((n) => new ToolMerge(n)),
	fc.constant(new ToolMerge(1)),
	fc.constant(new ToolMerge(1)),
];

let runs = 0;
let wakeMerges = 0;

function start(attended: boolean, authority: string) {
	const id = runs++;
	const project = join(TEMP, `project-${id}`);
	mkdirSync(project, { recursive: true });
	const env: Env = attended
		? { ASTACK_STATE_DIR: join(TEMP, "state") }
		: {
				ASTACK_STATE_DIR: join(TEMP, "state"),
				CLAUDE_CODE_SESSION_ATTENDED: "0",
			};
	const base = oneOf(AUTHORITY, authority);
	const clock: Clock = { now: 1 };
	const guard = mergeGuard(
		({ selector }) => {
			const n = MODEL.prs.find(
				(pr) => String(oneOf(PR_OF, String(pr)).number) === selector,
			);
			return n === undefined ? undefined : pullRequest(n, base, clock.reopened);
		},
		undefined,
		() => clock.now,
	);
	const model: Model = { state: MERGE_START, attended, authority };
	const real: Real = {
		session: `model-merge-${id}`,
		project,
		env,
		guard,
		clock,
		messages: 0,
	};
	return { model, real };
}

describe("the merge guard beside the SessionGuards model", () => {
	test.each([1, 2, 3])(
		"[control:sg-model-merge] each merge after generated prompts and profile edits gives the verdict of the model, part %p of 3",
		() => {
			const before = runs;
			fc.assert(
				fc.property(
					fc.boolean(),
					fc.constantFrom(...MODEL.baseAuthorities),
					fc.commands(commands, { maxCommands: 6 }),
					(attended, authority, steps) =>
						fc.modelRun(() => start(attended, authority), steps),
				),
				{ numRuns: 1000 },
			);
			expect(runs - before).toBeGreaterThanOrEqual(1000);
		},
	);

	test("[control:sg-model-wake] each merge after generated wakes and lapses gives the verdict of the model, also through the CoCode tool", () => {
		fc.assert(
			fc.property(
				fc.constantFrom("turn", "base"),
				fc.commands(wakeCommands, { maxCommands: 9, size: "max" }),
				(authority, steps) => fc.modelRun(() => start(false, authority), steps),
			),
			{ numRuns: 600 },
		);
		expect(wakeMerges).toBeGreaterThan(20);
	});
});
