export type Severity = "sev1" | "sev2" | "sev3";
export type Responder = {
	id: string;
	tier: "primary" | "secondary" | "manager";
	skills: string[];
	available: boolean;
	onShift: boolean;
	activeIncidents: number;
	hoursSinceLastPage: number;
	optOutSev3: boolean;
};
export type Incident = {
	severity: Severity;
	requiredSkill: string;
	allowOffShift: boolean;
	excludeIds: string[];
};
export type PickResult =
	| { assigned: true; responderId: string; escalated: boolean }
	| { assigned: false; reason: "none_eligible" };

const TIER_ORDER: readonly Responder["tier"][] = [
	"primary",
	"secondary",
	"manager",
];

function isEligible(responder: Responder, incident: Incident): boolean {
	if (!responder.available || incident.excludeIds.includes(responder.id)) {
		return false;
	}
	if (incident.severity === "sev3" && responder.tier === "manager") {
		return false;
	}
	const skillMatches =
		responder.skills.includes(incident.requiredSkill) ||
		(responder.tier === "manager" && incident.severity === "sev1");
	if (!skillMatches) {
		return false;
	}
	if (
		!responder.onShift &&
		incident.severity !== "sev1" &&
		!incident.allowOffShift
	) {
		return false;
	}
	if (incident.severity === "sev3" && responder.optOutSev3) {
		return false;
	}
	const baseLimit = responder.tier === "manager" ? 1 : 2;
	const limit = incident.severity === "sev1" ? baseLimit + 1 : baseLimit;
	if (responder.activeIncidents >= limit) {
		return false;
	}
	if (incident.severity !== "sev1" && responder.hoursSinceLastPage < 4) {
		return false;
	}
	return true;
}

function compareCandidates(a: Responder, b: Responder): number {
	if (a.onShift !== b.onShift) return a.onShift ? -1 : 1;
	if (a.activeIncidents !== b.activeIncidents)
		return a.activeIncidents - b.activeIncidents;
	if (a.hoursSinceLastPage !== b.hoursSinceLastPage)
		return b.hoursSinceLastPage - a.hoursSinceLastPage;
	return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function pickResponder(
	responders: Responder[],
	incident: Incident,
): PickResult {
	const eligible = responders.filter((r) => isEligible(r, incident));
	for (const tier of TIER_ORDER) {
		const inTier = eligible.filter((r) => r.tier === tier);
		if (inTier.length === 0) continue;
		const winner = [...inTier].sort(compareCandidates)[0];
		if (winner !== undefined) {
			return {
				assigned: true,
				responderId: winner.id,
				escalated: winner.tier === "manager" || !winner.onShift,
			};
		}
	}
	return { assigned: false, reason: "none_eligible" };
}
