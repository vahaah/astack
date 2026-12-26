# Fallbacks

Use the repo workflow and native tools for missing optional skills. Report missing required checks.

| Missing skill | Fallback |
|---|---|
| `astack-grilling` | Grill the design tree in rounds across the frontier with one recommendation per question. Look up facts yourself and stop when the owner agrees |
| `astack-domain-modeling` | Challenge fuzzy terms and write `**Term**:` with a one- or two-sentence definition and `_Avoid_:` to the glossary. Offer an ADR only when the three tests hold |
| `astack-codebase-design` | Use module, interface, public API, depth and deletion test definitions from `astack-coding-rules` |
| `astack-explorer` | Inspect the relevant files without edits |
| `astack-how` | Locate entry points, data flow and owners as pointers |
| `astack-why` | Read `git log -S`, blame, tickets and ADRs for Preserve, Change and Avoid. For prior attempts, search the tracker and `git log` |
| `astack-codebase-design` architect reference | Sketch two different interfaces. Compare depth and ratify one |
| `astack-pr-review-hardening` interrogate reference | Reproduce scoped findings in isolation. Keep only rerun-confirmed failures |
| `astack-principles` | Use the nine-gate table in `stages.md` |
| `astack-mode` decision trail | Use the trail rules in `template.md` |

Without the CLI, provide a native draft. Do not report an astack check that did not run.
