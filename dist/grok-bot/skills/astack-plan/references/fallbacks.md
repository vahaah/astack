# Fallbacks

When `astack skill-path` fails or a skill is absent, name it once. State the fallback and suggest updating `astack`.

| Missing skill | Fallback |
|---|---|
| `astack-grilling` | Grill the design tree in rounds across the frontier with one recommendation per question. Look up facts yourself and stop when the owner agrees |
| `astack-domain-modeling` | Challenge fuzzy terms and write `**Term**:` with a one- or two-sentence definition and `_Avoid_:` to the glossary. Offer an ADR only when the three tests hold |
| `astack-codebase-design` | Use module, interface, public API, depth and deletion test definitions from `astack-coding-rules` |
| `astack-explorer` | Use a read-only `general-purpose` subagent |
| `astack-how` | Read-only subagent returns entry points, data flow and owners as pointers |
| `astack-why` | Read-only subagent reads `git log -S`, blame, tickets and ADRs for Preserve, Change and Avoid. For prior attempts, search the tracker and `git log` |
| `astack-codebase-design` architect reference | Two subagents sketch compiling types independently. Compare depth and ratify one |
| `astack-pr-review-hardening` interrogate reference | Reviewers reproduce findings in isolated worktrees. Keep only rerun-confirmed failures |
| `astack-principles` | Use the nine-gate table in `stages.md` |
| `astack-mode` decision trail | Use the trail rules in `template.md` |

The plan file, checker, trail and session CLI belong to `astack` and never need a fallback.
