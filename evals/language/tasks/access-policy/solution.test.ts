import { expect, test } from "bun:test";
import { type AccessRequest, evaluateAccess } from "./solution.ts";

function request(overrides: Partial<AccessRequest> = {}): AccessRequest {
	return {
		userId: "u1",
		role: "member",
		suspended: false,
		mfaVerified: true,
		action: "read",
		visibility: "internal",
		isOwner: false,
		explicitAllow: false,
		explicitDeny: false,
		docLocked: false,
		requestsThisMinute: 0,
		...overrides,
	};
}

test("suspended denies before rate limit, explicit deny, lock, and even for admin owner", () => {
	expect(
		evaluateAccess(
			request({
				role: "admin",
				isOwner: true,
				suspended: true,
				requestsThisMinute: 500,
				explicitDeny: true,
				docLocked: true,
			}),
		),
	).toEqual({ allowed: false, reason: "suspended" });
});

test("enforces role-based per-minute rate limits and exempts admin", () => {
	expect(
		evaluateAccess(
			request({
				role: "guest",
				visibility: "public",
				requestsThisMinute: 30,
				explicitDeny: true,
			}),
		),
	).toEqual({ allowed: false, reason: "rate_limited" });
	expect(
		evaluateAccess(
			request({ role: "guest", visibility: "public", requestsThisMinute: 29 }),
		),
	).toEqual({ allowed: true, audit: false });
	expect(
		evaluateAccess(request({ role: "editor", requestsThisMinute: 120 })),
	).toEqual({ allowed: false, reason: "rate_limited" });
	expect(
		evaluateAccess(request({ role: "admin", requestsThisMinute: 10_000 })),
	).toEqual({ allowed: true, audit: false });
});

test("explicitDeny blocks non-admin and non-read admin actions, preceding locked and mfa", () => {
	expect(
		evaluateAccess(
			request({
				role: "editor",
				isOwner: true,
				explicitAllow: true,
				explicitDeny: true,
				docLocked: true,
				mfaVerified: false,
				action: "write",
			}),
		),
	).toEqual({ allowed: false, reason: "explicit_deny" });
	expect(
		evaluateAccess(
			request({ role: "admin", action: "write", explicitDeny: true }),
		),
	).toEqual({ allowed: false, reason: "explicit_deny" });
});

test("admin reading bypasses explicitDeny and sets audit true", () => {
	expect(
		evaluateAccess(
			request({
				role: "admin",
				action: "read",
				visibility: "public",
				explicitDeny: true,
			}),
		),
	).toEqual({ allowed: true, audit: true });
});

test("docLocked blocks comment, write, and delete for non-admins, but allows read and share", () => {
	expect(
		evaluateAccess(
			request({
				role: "editor",
				action: "comment",
				docLocked: true,
				mfaVerified: false,
			}),
		),
	).toEqual({ allowed: false, reason: "locked" });
	expect(
		evaluateAccess(
			request({
				role: "editor",
				isOwner: true,
				action: "delete",
				docLocked: true,
			}),
		),
	).toEqual({ allowed: false, reason: "locked" });
	expect(
		evaluateAccess(
			request({ role: "editor", action: "read", docLocked: true }),
		),
	).toEqual({ allowed: true, audit: false });
	expect(
		evaluateAccess(
			request({ role: "editor", action: "share", docLocked: true }),
		),
	).toEqual({ allowed: true, audit: true });
});

test("admin delete bypasses docLocked with audit true, while admin write is still locked", () => {
	expect(
		evaluateAccess(
			request({
				role: "admin",
				action: "delete",
				docLocked: true,
				mfaVerified: true,
			}),
		),
	).toEqual({ allowed: true, audit: true });
	expect(
		evaluateAccess(
			request({ role: "admin", action: "write", docLocked: true }),
		),
	).toEqual({ allowed: false, reason: "locked" });
});

test("requires mfa for delete, share, and any restricted action, preceding forbidden", () => {
	expect(
		evaluateAccess(
			request({
				role: "guest",
				action: "read",
				visibility: "restricted",
				mfaVerified: false,
			}),
		),
	).toEqual({ allowed: false, reason: "mfa_required" });
	expect(
		evaluateAccess(
			request({
				role: "member",
				action: "share",
				visibility: "public",
				mfaVerified: false,
			}),
		),
	).toEqual({ allowed: false, reason: "mfa_required" });
	expect(
		evaluateAccess(
			request({
				role: "admin",
				action: "delete",
				visibility: "public",
				mfaVerified: false,
			}),
		),
	).toEqual({ allowed: false, reason: "mfa_required" });
});

test("guest can read public, and can read internal only with explicitAllow", () => {
	expect(
		evaluateAccess(
			request({ role: "guest", action: "read", visibility: "public" }),
		),
	).toEqual({ allowed: true, audit: false });
	expect(
		evaluateAccess(
			request({ role: "guest", action: "read", visibility: "internal" }),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
	expect(
		evaluateAccess(
			request({
				role: "guest",
				action: "read",
				visibility: "internal",
				explicitAllow: true,
			}),
		),
	).toEqual({ allowed: true, audit: false });
});

test("guest ceiling blocks comment, write, and restricted even with isOwner and explicitAllow", () => {
	expect(
		evaluateAccess(
			request({
				role: "guest",
				action: "comment",
				visibility: "public",
				isOwner: true,
				explicitAllow: true,
			}),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
	expect(
		evaluateAccess(
			request({
				role: "guest",
				action: "read",
				visibility: "restricted",
				isOwner: true,
				explicitAllow: true,
				mfaVerified: true,
			}),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
});

test("member can read and comment on public and internal, but not write or read restricted", () => {
	expect(
		evaluateAccess(
			request({ role: "member", action: "comment", visibility: "internal" }),
		),
	).toEqual({ allowed: true, audit: false });
	expect(
		evaluateAccess(
			request({ role: "member", action: "write", visibility: "public" }),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
	expect(
		evaluateAccess(
			request({ role: "member", action: "read", visibility: "restricted" }),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
});

test("editor can write and share on internal and read restricted, but cannot delete or write restricted", () => {
	expect(
		evaluateAccess(
			request({ role: "editor", action: "write", visibility: "internal" }),
		),
	).toEqual({ allowed: true, audit: false });
	expect(
		evaluateAccess(
			request({ role: "editor", action: "share", visibility: "internal" }),
		),
	).toEqual({ allowed: true, audit: true });
	expect(
		evaluateAccess(
			request({ role: "editor", action: "read", visibility: "restricted" }),
		),
	).toEqual({ allowed: true, audit: true });
	expect(
		evaluateAccess(
			request({ role: "editor", action: "delete", visibility: "public" }),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
	expect(
		evaluateAccess(
			request({ role: "editor", action: "write", visibility: "restricted" }),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
});

test("explicitAllow grants non-guest read and comment on restricted and write on internal", () => {
	expect(
		evaluateAccess(
			request({
				role: "member",
				action: "comment",
				visibility: "restricted",
				explicitAllow: true,
			}),
		),
	).toEqual({ allowed: true, audit: true });
	expect(
		evaluateAccess(
			request({
				role: "member",
				action: "write",
				visibility: "internal",
				explicitAllow: true,
			}),
		),
	).toEqual({ allowed: true, audit: false });
});

test("explicitAllow does not grant write on restricted, share, or delete", () => {
	expect(
		evaluateAccess(
			request({
				role: "member",
				action: "write",
				visibility: "restricted",
				explicitAllow: true,
			}),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
	expect(
		evaluateAccess(
			request({
				role: "member",
				action: "share",
				visibility: "public",
				explicitAllow: true,
			}),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
	expect(
		evaluateAccess(
			request({
				role: "member",
				action: "delete",
				visibility: "public",
				explicitAllow: true,
			}),
		),
	).toEqual({ allowed: false, reason: "forbidden" });
});

test("non-guest isOwner allows all actions including delete on restricted with audit true", () => {
	expect(
		evaluateAccess(
			request({
				role: "member",
				isOwner: true,
				action: "delete",
				visibility: "restricted",
			}),
		),
	).toEqual({ allowed: true, audit: true });
});

test("audit is true for restricted read and for share on public, and false for normal writes", () => {
	expect(
		evaluateAccess(
			request({
				role: "admin",
				action: "read",
				visibility: "restricted",
			}),
		),
	).toEqual({ allowed: true, audit: true });
	expect(
		evaluateAccess(
			request({
				role: "admin",
				action: "write",
				visibility: "internal",
				docLocked: false,
				explicitDeny: false,
			}),
		),
	).toEqual({ allowed: true, audit: false });
});
