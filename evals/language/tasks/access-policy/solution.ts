export type Role = "guest" | "member" | "editor" | "admin";
export type Action = "read" | "comment" | "write" | "delete" | "share";
export type Visibility = "public" | "internal" | "restricted";
export type AccessRequest = {
	userId: string;
	role: Role;
	suspended: boolean;
	mfaVerified: boolean;
	action: Action;
	visibility: Visibility;
	isOwner: boolean;
	explicitAllow: boolean;
	explicitDeny: boolean;
	docLocked: boolean;
	requestsThisMinute: number;
};
export type AccessDecision =
	| { allowed: true; audit: boolean }
	| {
			allowed: false;
			reason:
				| "suspended"
				| "rate_limited"
				| "explicit_deny"
				| "locked"
				| "mfa_required"
				| "forbidden";
	  };

const LOCK_ACTIONS: ReadonlySet<Action> = new Set([
	"comment",
	"write",
	"delete",
]);

function rateLimitFor(role: Role): number {
	switch (role) {
		case "guest":
			return 30;
		case "member":
		case "editor":
			return 120;
		case "admin":
			return Infinity;
	}
}

function nonGuestAllowed(req: AccessRequest): boolean {
	if (req.role === "admin" || req.isOwner) return true;
	if (req.explicitAllow) {
		if (req.action === "read" || req.action === "comment") return true;
		if (req.action === "write" && req.visibility !== "restricted") return true;
	}
	if (req.role === "editor") {
		if (req.visibility !== "restricted") {
			return req.action !== "delete";
		}
		return req.action === "read";
	}
	if (req.role === "member") {
		return (
			req.visibility !== "restricted" &&
			(req.action === "read" || req.action === "comment")
		);
	}
	return false;
}

export function evaluateAccess(req: AccessRequest): AccessDecision {
	if (req.suspended) {
		return { allowed: false, reason: "suspended" };
	}

	if (req.requestsThisMinute >= rateLimitFor(req.role)) {
		return { allowed: false, reason: "rate_limited" };
	}

	const adminBypassDeny =
		req.explicitDeny && req.role === "admin" && req.action === "read";
	if (req.explicitDeny && !adminBypassDeny) {
		return { allowed: false, reason: "explicit_deny" };
	}

	const lockApplies = req.docLocked && LOCK_ACTIONS.has(req.action);
	const adminBypassLock =
		lockApplies && req.role === "admin" && req.action === "delete";
	if (lockApplies && !adminBypassLock) {
		return { allowed: false, reason: "locked" };
	}

	const mfaNeeded =
		req.action === "delete" ||
		req.action === "share" ||
		req.visibility === "restricted";
	if (mfaNeeded && !req.mfaVerified) {
		return { allowed: false, reason: "mfa_required" };
	}

	if (req.role === "guest") {
		const guestOk =
			req.action === "read" &&
			(req.visibility === "public" ||
				(req.visibility === "internal" && req.explicitAllow));
		if (!guestOk) {
			return { allowed: false, reason: "forbidden" };
		}
		return { allowed: true, audit: false };
	}

	if (!nonGuestAllowed(req)) {
		return { allowed: false, reason: "forbidden" };
	}

	const audit =
		req.visibility === "restricted" ||
		req.action === "delete" ||
		req.action === "share" ||
		adminBypassDeny ||
		adminBypassLock;
	return { allowed: true, audit };
}
