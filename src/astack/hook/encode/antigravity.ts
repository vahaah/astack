import type { AntigravityEvent } from "../decode/antigravity.ts";
import type { Verdict } from "../events.ts";
import type { HookOutput } from "./base.ts";
import { flatSkillNames } from "./cursor.ts";

function json(value: unknown): HookOutput {
	return { stdout: `${JSON.stringify(value)}\n`, stderr: "", exit: 0 };
}

const NO_OPINION = json({});

export function encodeAntigravity(
	event: AntigravityEvent,
	original: Verdict,
): HookOutput {
	const verdict = flatSkillNames(original);
	switch (event) {
		case "PreToolUse":
			return verdict.kind === "deny"
				? json({ decision: "deny", reason: verdict.reason })
				: NO_OPINION;
		case "SessionStart":
			return verdict.kind === "note"
				? json({
						injectSteps: [{ systemMessage: { systemMessage: verdict.text } }],
					})
				: NO_OPINION;
		case "Stop":
			return verdict.kind === "continue"
				? json({ decision: "continue", reason: verdict.prompt })
				: NO_OPINION;
	}
}
