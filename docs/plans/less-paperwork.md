---
plan: less-paperwork
tier: standard
status: active
home: repo
tracker: none
delegate: on
checkpoints: report
owner-gates: [production merge, hosted migration, money, legal, accounts, secrets, client messages, destructive resets]
execute: [S1]
reviewed: 2026-12-22
---

# A proof record starts from a skeleton, each run shows all its gaps, and finished plans go

An agent writes each proof record by hand and finds its gaps one run at a time.
In a sample of 1,384 proof runs, 436 stopped, mostly on missing or wrong fields.
Merged roadmap blocks still show as live work in each new session.

## Context

- The gate returns at the first stop, so one fixture with seven gaps needed seven runs. A prototype needed two.
- The store of trails still has the name of the old plugin. Other projects run scripts from it now.
- 19 merged briefs show as live plans, because the board reads no git history when a plan has no tracker.

## Goal

Goal. An agent reaches an admitted proof in fewer runs, and the finished plans of this repo go.
Decision. Which parts of the paperwork can a command write, and which ones need judgment?
Done when. A fixture with gaps in several sections prints all of them in one run, and `astack check-plan --brief` names no merged block. Today it prints one gap and 19 merged blocks.

## Scope

- In. All stops in one run, `astack proof init`, the store path, the dead branches of validate and the finished briefs.
- Out. A weaker proof gate, a lighter form for docs, a move or deletion of store data, and a cut of playbooks.
- Out. The Settle rule for recorded resources and the exit step of an old orders file. Each one gets a ticket draft.

## Decisions

| # | Kind | Decision | Rejected | Door | Settled | Record |
|---|---|---|---|---|---|---|
| D1 | rule | A run prints each stop that it can find before the first model run, in stage order. The first one sets the exit code | One stop for each run | two-way | delegated | plan |
| D2 | rule | `astack proof init` writes only derived values. Each judgment field stays empty, so the gate stops | Placeholder text, which the gate accepts | two-way | delegated | plan |
| D3 | decision | New work writes to `~/.local/state/agent-store`. Reads fall back to the old path, and no data moves | A move with a link | two-way | user R0 | plan |
| D4 | decision | The 18 merged briefs and the finished issues plan go. The roadmap index stays with its four open blocks | Delete the index too | two-way | user R0 | plan |
| D5 | rule | A commit subject that names a block gives the mark `merged?`. The mark is advice and closes no dependency | Count it as done | two-way | delegated | plan |

## Domain and effects

```domain
context Proof
agg  ProofReading @ src/astack/change-proof/contract.ts: ProofReading
inv  PR1 ProofReading: a run with any stop starts no model run and admits nothing
inv  PR2 ProofReading: the skeleton of a change never passes the gate
step readChangeProof : string -> ProofReading
step proofSkeleton : SkeletonFacts -> Skeleton
law  L1 PR1 several gaps give several stops in stage order and zero Java starts   check: prop proof-all-stops
law  L2 PR2 each skeleton stops at the schema on its empty fields   check: prop proof-init-stops
rung R4
```

## Sessions

### S1 One run shows all gaps, and a new session sees only live plans

State. now
Depends on. None.
Exit.
- Given a record with gaps in several sections, when the check runs, then it prints each gap in stage order and starts no model.
- Given a change with no record, when `astack proof init` runs, then the record holds the base and the paths, and the check still stops.
- Given an old trail, when a session continues it, then it appends in place, and new work uses the new store.
- Given a merged block whose brief stays, when a person reads the board, then it shows `merged?` and gives no start line.
Proof. `bun run check`

| # | Step | Wave | Lane | Files | Covers | Exit | Proof | Checkpoint |
|---|---|---|---|---|---|---|---|---|
| 1 | Collect and print each stop | W1 | proof | src/astack/change-proof/contract.ts#readChangeProof, src/astack/change-proof/admission.ts, src/astack/cli/commands/check/proof.ts, tests/astack/change-proof-cli.test.ts | D1 | The stops keep the stage order | `bun test tests/astack/change-proof-cli.test.ts` | report |
| 2 | Write the skeleton command | W1 | proof | src/astack/change-proof/skeleton.ts#proofSkeleton, src/astack/cli/commands/proof.ts, tests/astack/proof-init.test.ts | D2 | A skeleton never passes | `bun test tests/astack/proof-init.test.ts` | report |
| 3 | Rename the store and delete the dead branches | W1 | store | scripts/lib/settings.ts, scripts/validate.ts, marketplace/plugins/astack/skills/mode/references/paths-and-wakeups.md, docs/adr/0024-orchestrate-supervises-and-a-status-ask-lists-each-waiting-item.md | D3 | The output of validate stays equal | `bun test tests/supervision-text.test.ts` | report |
| 4 | Close the merged blocks and mark new ones | W1 | roadmap | docs/plans/review-roadmap/index.md, src/astack/plan/merged.ts, src/astack/plan/board.ts, scripts/lib/upstreams.ts | D4, D5 | The brief prints no merged block | `bun run check` | report |

## Proof

- `bun run check` passes on Bun 1.4.3, the version that CI pins.
- The proof record of this change comes from `astack proof init`.

## Risks

- A wrong commit subject can mark a block that is not merged. The mark closes nothing, so the block stays in the plan.
- The owner settings hold only the old store rule. Until they hold the new one, a write there can ask.

## Unresolved questions

None.
