export const OWNER_WORDS = "reflect across all projects";
export const SCAN_DAYS = 14;
const DAY_MS = 86_400_000;

const AGENT_VARIABLES =
	/^(?:CLAUDECODE|CLAUDE_CODE_(?:SESSION_ID|ENTRYPOINT)|COCODE_THREAD_ID|(?:CODEX|GROK)_(?!(?:HOME|API_KEY)$).+|CURSOR_AGENT|GEMINI_CLI|OPENCODE|AI_AGENT)$/;

export function agentShell(
	env: Readonly<Record<string, string | undefined>>,
): boolean {
	return Object.entries(env).some(
		([name, value]) =>
			value !== undefined && value !== "" && AGENT_VARIABLES.test(name),
	);
}

export type GrantFacts = {
	readonly allProjects: boolean;
	readonly coCode: boolean;
	readonly ownerSaid: boolean;
	readonly person: boolean;
	readonly lastScan: number | undefined;
};

export type ScanGrant =
	| { readonly kind: "workspace" }
	| { readonly kind: "all" }
	| { readonly kind: "refused"; readonly reason: string };

export function scanGrant(facts: GrantFacts, now: Date): ScanGrant {
	if (!facts.allProjects) return { kind: "workspace" };
	if (facts.coCode && !facts.ownerSaid)
		return {
			kind: "refused",
			reason: `The newest input is not the owner message "${OWNER_WORDS}". Ask the owner to send exactly these words.`,
		};
	if (!facts.coCode && !facts.person)
		return {
			kind: "refused",
			reason:
				"Outside CoCode, only a person in a terminal with no agent can start a scan of all projects.",
		};
	const next =
		facts.lastScan === undefined
			? undefined
			: facts.lastScan + SCAN_DAYS * DAY_MS;
	return next !== undefined && now.getTime() < next
		? {
				kind: "refused",
				reason: `The last scan of all projects is less than ${SCAN_DAYS} days old. The next one can start on ${new Date(next).toISOString().slice(0, 10)}.`,
			}
		: { kind: "all" };
}
