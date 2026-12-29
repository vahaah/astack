# Document Access Policy

Implement `evaluateAccess` as a pure function returning an allow decision with an audit flag or the first matching denial reason.

```ts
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
export function evaluateAccess(req: AccessRequest): AccessDecision
```

Evaluate blocking rules strictly in order:

1. **Suspended**: If `suspended` is true, deny `"suspended"`.
2. **Rate limit**: Per-minute limits are `30` (`"guest"`), `120` (`"member"`, `"editor"`), and unlimited (`"admin"`). Deny `"rate_limited"` if `requestsThisMinute >= limit`.
3. **Explicit deny**: If `explicitDeny` is true, deny `"explicit_deny"`, except `"admin"` performing `"read"` bypasses it.
4. **Locked**: If `docLocked` is true and `action` is `"comment"`, `"write"`, or `"delete"`, deny `"locked"`, except `"admin"` performing `"delete"` bypasses it.
5. **MFA**: If `mfaVerified` is false, deny `"mfa_required"` for `"delete"`, `"share"`, or `"restricted"` visibility.
6. **Guest ceiling**: A `"guest"` may only `"read"` `"public"` documents, or `"read"` `"internal"` documents with `explicitAllow` true. Deny all other guest requests `"forbidden"`, even with `isOwner` or `explicitAllow`.

For other non-guest requests, allow if: `role` is `"admin"`; or `isOwner` is true; or `explicitAllow` is true for `"read"` or `"comment"` (any visibility) or `"write"` (`"public"` or `"internal"`); or `"editor"` for `"read"`, `"comment"`, `"write"`, or `"share"` (`"public"` or `"internal"`) or `"read"` (`"restricted"`); or `"member"` for `"read"` or `"comment"` (`"public"` or `"internal"`). Else deny `"forbidden"`.

When allowed, set `audit` to `true` if `"restricted"`, `"delete"`, `"share"`, or an `"admin"` bypassed `explicitDeny` or `docLocked`; else `false`.
