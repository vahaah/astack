---
plan: reflect-session
tier: standard
status: active
home: repo
tracker: none
delegate: off
checkpoints: report
owner-gates: [production merge, hosted migration, money, legal, accounts, secrets, client messages, destructive resets]
execute: [S1]
reviewed: 2026-12-22
---

# A reflect run finds repeated mistakes and sends each one to a check, a deletion or a skill

The reflect playbook reads one session, and almost nobody starts it.
A read of the whole machine found 45 problems that no single session shows.
That read used loose scripts, and their secret filter missed 8 of 10 test secrets.

## Context

- The upstream repos have nothing new after the last review.
- The skill words are at their cap, so each new word needs an equal cut in the same skill.
- `reflect.md` holds the only rule about transcripts of other projects. No ADR holds it.
- `ownerInput` compares the full text of a message, so a grant needs a message with only the exact words.
- The `CLAUDE_SESSION_ID` recipe in three mode files finds no file. The shell sets `CLAUDE_CODE_SESSION_ID`.

## Goal

Goal. One owner-started run shows the repeated problem classes of all sessions, with no private text in the model context.
Decision. Which findings of a run change astack, and which ones go away?
Done when. `bun scripts/reflect.ts scan --all-projects` prints the class table after the exact words, and refuses without them. Today the script does not exist.

## Scope

- In. The accepted upstream changes in skills, setup templates and the tracker renderer, and the origin registry.
- In. The reflect playbook, a repo script with a scan, one ADR and the session id fix.
- Out. A hook, a schedule, a shipped CLI command, a replay command and an eval suite.
- Out. The full-stop guard change and the glossary choice of `astack init`. Each one gets a ticket draft.

## Decisions

| # | Kind | Decision | Rejected | Door | Settled | Record |
|---|---|---|---|---|---|---|
| D1 | goal | A scan of all projects runs only on `reflect across all projects`, at most once in 14 days | Only the astack workspace | two-way | user R1 | plan |
| D2 | rule | An agent sees counts and ids, never text. The owner reads excerpts in a terminal | Short excerpts for the agent | two-way | user R1 | plan |
| D3 | decision | The scan script is a repo script that the plugin does not ship, and we build it now | Wait for the second run | two-way | user R1 | plan |
| D4 | rule | An agent offers reflect in one line after a correction, a workaround or lost work, and never starts it | Only on request | two-way | user R1 | plan |
| D5 | decision | S1 and S2 are two PRs | One PR | two-way | user R1 | plan |
| D6 | rule | A finding needs 2 sessions, or 1 for an owner correction, lost data or a leaked secret | 2 sessions for each finding | two-way | user R0 | plan |
| D7 | rule | The scan leaves out STE and comment counts, because ADR 0022 D3 gives them to doctor | A second counter | two-way | user R0 | plan |

## Domain and effects

```domain
context Guards
agg  ScanGrant @ scripts/lib/reflect-grant.ts: ScanGrant
inv  RS1 ScanGrant: a scan of all projects starts only on the exact owner words or in a terminal, and not twice in 14 days
inv  RS2 ScanGrant: the output of a scan holds no path, no command and no message text
step scanGrant : (GrantFacts, Date) -> ScanGrant
step classTable : ToolCall[] -> ClassRow[]
law  L1 RS1 other words, a wake, a missing thread and a run 13 days ago each refuse the scan   check: prop reflect-scan-grant
law  L2 RS2 planted paths, commands and secrets never reach the output   check: prop reflect-no-text
rung R4
```

## Sessions

### S1 The skills hold each accepted upstream change

State. now
Depends on. None.
Exit.
- Given a closed GitHub issue, when an agent follows the close recipe, then the agent posts the comment before the close.
- Given uncommitted work, when an agent runs the code review skill, then the review includes tracked and untracked edits.
- Given a pushback on a draft PR, when an agent follows full-stop, then the watcher accepts the draft.
- Given the registry, when a reader looks for an adopted change, then each path names its upstream commit.
Proof. `bun run check`

| # | Step | Wave | Lane | Files | Covers | Exit | Proof | Checkpoint |
|---|---|---|---|---|---|---|---|---|
| 1 | Correct the tracker recipes in the templates and the renderer | W1 | integrator | marketplace/plugins/astack/skills/setup/issue-tracker-github.md, marketplace/plugins/astack/skills/setup/issue-tracker-gitlab.md, marketplace/plugins/astack/skills/setup/issue-tracker-linear.md, marketplace/plugins/astack/skills/setup/issue-tracker-local.md, scripts/lib/flow-config.ts, tests/apply/flow-config.test.ts | none | The recipe tests fail first and then pass | `bun test tests/apply/flow-config.test.ts` | report |
| 2 | Change the review, setup, glossary, delivery and thinking skills | W1 | integrator | marketplace/plugins/astack/skills/code-review/SKILL.md, marketplace/plugins/astack/skills/setup/SKILL.md, marketplace/plugins/astack/skills/domain-modeling/GLOSSARY-FORMAT.md, marketplace/plugins/astack/skills/full-stop/SKILL.md, marketplace/plugins/astack/skills/mode/playbooks/eval.md, tests/skill-consolidation.test.ts, tests/plan-skill-text.test.ts | none | The budget passes with no higher cap | `bun run budget` | report |
| 3 | Record each adopted commit | W1 | integrator | scripts/lib/upstreams.ts, tests/upstreams.test.ts, docs/adr/0038-astack-keeps-28-skills-and-catch-up-drops-or-updates-old-work.md | none | The registry names each held change and no other one | `bun test tests/upstreams.test.ts` | report |

### S2 The owner starts one run and sees the repeated classes

State. next
Depends on. S1.
Exit.
- Given the exact words in CoCode, when the scan runs, then it prints classes with sessions, calls and ids.
- Given other words or a second run in 14 days, when the scan runs, then it reads no transcript and exits 1.
- Given a session file with a planted path and secret, when the scan runs, then neither reaches the output.
- Given a correction or lost work, when the session ends, then the agent offers reflect in one line.
Proof. `bun run check`

| # | Step | Wave | Lane | Files | Covers | Exit | Proof | Checkpoint |
|---|---|---|---|---|---|---|---|---|
| 1 | Write the ADR for the grant, the output and the removal date | W1 | integrator | docs/adr/0040-a-reflect-scan-of-all-projects-needs-the-exact-owner-words.md, docs/adr/README.md | D1, D2, D3 | The ADR check passes | `bun run check:adr` | report |
| 2 | Add the grant rule | W1 | integrator | scripts/lib/reflect-grant.ts#scanGrant, tests/reflect-grant.test.ts | D1 | Each refusal has a row that failed first | `bun test tests/reflect-grant.test.ts` | report |
| 3 | Read the sessions of the three clients and count the classes | W2 | integrator | scripts/lib/reflect-scan.ts#classTable, scripts/reflect.ts, tests/reflect-scan.test.ts | D2, D7 | Planted text never reaches the output | `bun test tests/reflect-scan.test.ts` | report |
| 4 | Change the playbook and the session id recipe | W3 | integrator | marketplace/plugins/astack/skills/mode/playbooks/reflect.md, marketplace/plugins/astack/skills/mode/references/routes.md, marketplace/plugins/astack/skills/mode/references/decision-trail.md, marketplace/plugins/astack/skills/mode/references/paths-and-wakeups.md | D4, D6 | The mode skill stays at its cap | `bun run budget` | report |

## Proof

- `bun run check` passes on Bun 1.4.3, the version that CI pins.
- One real scan on this machine gives the same main classes as that read.

## Risks

- A client can change its session format. The scan then counts unknown records, and zero parsed files is an error.
- The script is a mistake guard. An agent can still open a transcript with its own tools, and the playbook forbids that.

## Unresolved questions

None.
