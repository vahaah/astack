# On-Call Responder Selection Specification

Implement `pickResponder` as a pure function that selects the best eligible responder for an incident, or reports that none is eligible.

```ts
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
export function pickResponder(
  responders: Responder[],
  incident: Incident,
): PickResult
```

Filter responders using all eligibility rules:

1. **Availability and exclusion**: Exclude anyone with `available` false or whose `id` is in `excludeIds`.
2. **Skill match**: Require `requiredSkill` in `skills`, except `"manager"` responders match any skill on `"sev1"` incidents.
3. **Shift requirement**: Require `onShift` true, except off-shift responders are allowed when `severity` is `"sev1"` or `allowOffShift` is true.
4. **Sev3 opt-out**: On `"sev3"`, exclude responders with `optOutSev3` true.
5. **Capacity limit**: Exclude responders with `activeIncidents` at or above their limit. Base limits are `2` for `"primary"` and `"secondary"`, and `1` for `"manager"`. On `"sev1"`, every limit increases by `1`.
6. **Cooldown**: Exclude responders with `hoursSinceLastPage < 4`, except `"sev1"` ignores cooldown.
7. **Manager restriction**: Never select a `"manager"` on `"sev3"`.

Select from the highest-priority non-empty tier in order: `"primary"`, then `"secondary"`, then `"manager"`. If none is eligible, return `{ assigned: false, reason: "none_eligible" }`.

Within the chosen tier, rank candidates by: `onShift` true first, then fewest `activeIncidents`, then largest `hoursSinceLastPage`, and finally lexicographically smallest `id` (standard code-unit `<` order). Set `escalated` to `true` if the chosen responder is a `"manager"` or has `onShift` false; otherwise `false`.
