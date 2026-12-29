# Routes

These examples help locate specialist procedures.
A request to stop, limit writes or avoid a merge applies to every route.

## Route table

| Owner words | Route | How it runs |
|---|---|---|
| "status", "where are we", "what waits on me" | Status part of `references/resume.md` | It only reads and starts no work |
| "pause", "stop", "prompt for next session" | `playbooks/pause-safely.md` | Stop work and prepare the requested handoff |
| "review only", "do not merge", "full stop" | Respect the limit | Never merge. For review only, keep the whole task read-only. For full stop, see `astack-full-stop` |
| "full send" | `astack-full-send` | Continue through delivery within the task and base branch rules |
| "merge when ready", "ship the stack" | `playbooks/shipping.md` | Check the target base, user limits and host protection for each PR |
| "comments", "fix CI", "monitor this PR" | `playbooks/babysit.md` | Distinguish a single inspection from a request to watch |
| "open a PR", "file a PR" | `references/create-pr.md` | Create or update the PR for this change |
| "sync with main", "modernize", "rebase this PR" | `references/refresh.md` | Rebase only the named PR on a rebase request |
| "take over" | `playbooks/session-pickup.md` | Keep the original authorship and credit |
| "catch up", "catch me up" | `astack-catch-up` | Inspect the work. Change items only within scope |
| "sync upstream" | `playbooks/fork-sync.md` | Compare upstream commits with local behavior |
| "migrate this repo" | `playbooks/migrate-repo.md` | Small PRs. Ask which steps to do |
| "continue the board" | `playbooks/orchestrate.md` | Read the programme with `astack board` |
| "reflect", "correct", "shift left" | `playbooks/reflect.md` | Record lessons. Edit a skill only in its source checkout. "correct" also fixes the cause with a check |
| "no prose", "audit the skills" | `playbooks/authoring-a-skill.md` | Turn text into checks, then prove what stays with `playbooks/eval.md` |
| "model this state machine", "statechart", "prove this" | `references/formal-subsystem.md` | One promise for each subsystem, and a chart for the owner |
| "recall", "what did we do before" | `astack-why` | Check the history and the state of each finding |
| "sharpen", "reframe", "in your own words" | `astack-plan references/sharpen.md` | For a restatement, run only step 1. Restate the goal and the problem, then stop |
| "grill me" | `astack-grilling` | Ask about unresolved choices |
| "figure it out" | `playbooks/autonomous-run.md` | Define a check for completion |
| "architect this", "design this" | `astack-codebase-design references/architect.md` | Compare designs against the same criteria |
| "swarm this", "race" | `astack-arena` | Use the Coverage and race section |
| "interrogate" | `astack-pr-review-hardening references/interrogate.md` | Test specific failure claims |
| "setup models" | `astack-setup references/models.md` | Configure only requested roles |
| "control a CLI", "test this UI" | `astack-control-ui` | Use a supported driver for the target |
| "clean worktrees" | `playbooks/worktree-cleanup.md` | Protect active work |

## Fallbacks

Use the tools of the host for a missing optional skill or command.
Report missing required evidence, access or a requested capability. Keep working on independent steps.
