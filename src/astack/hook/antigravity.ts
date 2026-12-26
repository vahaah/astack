import type { Env } from "../process.ts";
import {
	type AntigravityEvent,
	decodeAntigravity,
	type Unread,
} from "./decode/antigravity.ts";
import {
	type HookDeps,
	hookSettings,
	judgeDecoded,
	processHookDeps,
} from "./dispatch.ts";
import { encodeAntigravity } from "./encode/antigravity.ts";
import type { HookOutput } from "./encode/base.ts";
import { ALLOW, deny, type Verdict } from "./events.ts";

export const UNREADABLE =
	"astack blocked this call, because it cannot read the Antigravity event, so no guard examined the call. Ask the owner to update astack, or to disable the astack plugin in Antigravity.";

export const UNMATCHED =
	"astack blocked this edit, because Target is not in the file exactly one time, so no guard examined the result. Read the file again, and give the exact text.";

const REASONS = {
	unreadable: UNREADABLE,
	unmatched: UNMATCHED,
} as const satisfies Record<Unread, string>;

function verdictFor(
	event: AntigravityEvent,
	stdin: string,
	env: Env,
	deps: HookDeps,
): Verdict {
	const ports = deps.ports();
	const decoded = decodeAntigravity(event, JSON.parse(stdin), {
		env,
		cwd: deps.cwd,
		readText: ports.files.readText,
		hooks: (cwd, workspace) => hookSettings(ports, cwd, workspace).hooks,
	});
	return decoded.ok
		? judgeDecoded("antigravity", event, decoded.value, env, deps, ports)
		: deny(REASONS[decoded.error]);
}

export function runAntigravityHook(
	event: AntigravityEvent,
	stdin: string,
	env: Env,
	deps: HookDeps = processHookDeps(),
): HookOutput {
	let verdict: Verdict;
	try {
		verdict = verdictFor(event, stdin, env, deps);
	} catch {
		verdict = event === "PreToolUse" ? deny(UNREADABLE) : ALLOW;
	}
	return encodeAntigravity(event, verdict);
}
