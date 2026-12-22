import { hookPolicy } from "../hook-profile.ts";
import { todayIso } from "../plan/files.ts";
import { type Ports, processPorts } from "../ports.ts";
import type { Env } from "../process.ts";
import { sectionOf } from "../profile.ts";
import { chainSteps } from "../shell.ts";
import { decode } from "./decode/index.ts";
import type { Decoded } from "./decode/types.ts";
import type { HookOutput } from "./encode/base.ts";
import { encode } from "./encode/index.ts";
import {
	ALLOW,
	type Context,
	combineAll,
	deny,
	type Handler,
	type HookEvent,
	type HookEventName,
	message,
	projectDirOf,
	type Tool,
	type Verdict,
} from "./events.ts";
import { HANDLERS } from "./handlers/index.ts";

export type HookDeps = {
	readonly cwd: string;
	readonly today: string;
	readonly ports: () => Ports;
	readonly handlers: readonly Handler[];
};

export function processHookDeps(): HookDeps {
	return {
		cwd: process.cwd(),
		today: todayIso(),
		ports: processPorts,
		handlers: HANDLERS,
	};
}

export type Judgment = {
	readonly handler: string;
	readonly event: HookEvent;
	readonly verdict: Verdict | undefined;
};

function failureVerdict(
	handler: Handler,
	event: HookEvent,
	error: unknown,
	context: Context,
): Verdict | undefined {
	try {
		return handler.failed?.(event, error, context);
	} catch (second) {
		if (handler.quality !== undefined) return undefined;
		const cause = second instanceof Error ? second.message : String(second);
		return deny(
			`astack blocked this call, because its ${handler.id} check failed with "${cause}" and could not examine it. Ask the owner to run it.`,
		);
	}
}

export function judgeEach(
	handlers: readonly Handler[],
	events: readonly HookEvent[],
	context: Context,
): readonly Judgment[] {
	const hooks =
		context.hooks ??
		hookPolicy(
			sectionOf(
				context.ports.profile.readProfile(projectDirOf(context)),
				"hooks",
			),
		);
	const checked = { ...context, hooks };
	return events.flatMap((event) =>
		handlers
			.filter(
				(handler) =>
					handler.on.includes(event.kind) &&
					(handler.quality === undefined || hooks[handler.quality]),
			)
			.map((handler) => {
				let verdict: Verdict | undefined;
				try {
					verdict = handler.run(event, checked);
				} catch (error) {
					verdict = failureVerdict(handler, event, error, checked);
				}
				return { handler: handler.id, event, verdict };
			}),
	);
}

function stepsOf(events: readonly HookEvent[]): readonly string[] {
	try {
		return events.flatMap((event) =>
			event.kind === "shell" ? chainSteps(event.command) : [],
		);
	} catch {
		return [];
	}
}

function chainLine(events: readonly HookEvent[]): string | undefined {
	const steps = stepsOf(events);
	return steps.length < 2
		? undefined
		: `Nothing in this command ran. It had ${steps.length} steps. ${steps.join(", ")}.`;
}

export function judge(
	handlers: readonly Handler[],
	events: readonly HookEvent[],
	context: Context,
): Verdict {
	const verdicts = new Map<string, Verdict>();
	for (const { verdict = ALLOW } of judgeEach(handlers, events, context)) {
		const key = `${verdict.kind} ${message(verdict)}`;
		if (!verdicts.has(key)) verdicts.set(key, verdict);
	}
	const verdict = combineAll([...verdicts.values()]);
	const line = verdict.kind === "deny" ? chainLine(events) : undefined;
	return line === undefined || verdict.kind !== "deny"
		? verdict
		: deny(`${line}\n${verdict.reason}`);
}

export function judgeDecoded(
	tool: Tool,
	event: HookEventName,
	decoded: Decoded,
	env: Env,
	deps: HookDeps,
	ports: Ports,
): Verdict {
	if (decoded.events.length === 0) return ALLOW;
	return judge(deps.handlers, decoded.events, {
		tool,
		event,
		cwd: decoded.cwd,
		projectDir: decoded.projectDir,
		env,
		today: deps.today,
		ports,
		hooks: hookPolicy(
			sectionOf(
				ports.profile.readProfile(decoded.projectDir ?? decoded.cwd),
				"hooks",
			),
		),
		...(decoded.session ? { session: decoded.session } : {}),
	});
}

function verdictFor(
	tool: Tool,
	event: HookEventName,
	stdin: string,
	env: Env,
	deps: HookDeps,
	ports: Ports,
): Verdict {
	const decoded = decode(tool, event, JSON.parse(stdin), {
		env,
		cwd: deps.cwd,
		readText: ports.files.readText,
		ownerInput: ports.files.ownerInput,
	});
	return decoded ? judgeDecoded(tool, event, decoded, env, deps, ports) : ALLOW;
}

export function runHook(
	tool: Tool,
	event: HookEventName,
	stdin: string,
	env: Env,
	deps: HookDeps = processHookDeps(),
): HookOutput {
	let verdict = ALLOW;
	try {
		verdict = verdictFor(tool, event, stdin, env, deps, deps.ports());
	} catch {
		verdict = ALLOW;
	}
	return encode(tool, event, verdict);
}
