# Routes

A request to stop, limit writes or avoid a merge applies to every route.

## Route table

| Owner words | Route |
|---|---|
| "status", "where are we", "what waits on me" | Status part of `references/resume.md`. It only reads and starts no work |
| "pause", "stop", "prompt for next session" | `playbooks/pause-safely.md` |
| "review only", "do not merge", "full stop" | Never merge. For review only, keep the whole task read-only. For full stop, see `astack:full-stop` |
| "full send" | `astack:full-send`. Continue through delivery within the task and base branch rules |
| "merge when ready", "ship the stack" | `playbooks/shipping.md` |
| "comments", "fix CI", "monitor this PR" | `playbooks/babysit.md`. Distinguish a single inspection from a request to watch |
| "open a PR", "file a PR" | `references/create-pr.md` |
| "sync with main", "modernize", "rebase this PR" | `references/refresh.md`. Rebase only the named PR on a rebase request |
| "take over" | `playbooks/session-pickup.md`. Keep the original authorship and credit |
| "catch up", "catch me up" | `astack:catch-up` |
| "sync upstream" | `playbooks/fork-sync.md` |
| "migrate this repo" | `playbooks/migrate-repo.md` |
| "continue the board" | `playbooks/orchestrate.md` |
| "reflect", "correct", "shift left" | `playbooks/reflect.md`. Record lessons. Edit a skill only in its source checkout. "correct" also fixes the cause with a check |
| "no prose", "audit the skills" | `playbooks/authoring-a-skill.md`. Turn text into checks, then prove what stays with `playbooks/eval.md` |
| "model this state machine", "statechart", "prove this" | `references/formal-subsystem.md` |
| "recall", "what did we do before" | `astack:why` |
| "sharpen", "reframe", "in your own words" | `astack:plan references/sharpen.md`. For a restatement, run only step 1. Restate the goal and the problem, then stop |
| "figure it out" | `playbooks/autonomous-run.md` |
| "architect this", "design this" | `astack:codebase-design references/architect.md` |
| "swarm this", "race" | `astack:arena`. Use the Coverage and race section |
| "interrogate" | `astack:pr-review-hardening references/interrogate.md` |
| "setup models" | `astack:setup references/models.md` |
| "clean worktrees" | `playbooks/worktree-cleanup.md` |

## Fallbacks

Use the tools of the host for a missing optional skill or command.
Report missing required evidence, access or a requested capability. Keep working on independent steps.
