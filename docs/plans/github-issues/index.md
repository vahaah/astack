---
plan: github-issues
tier: programme
status: active
home: repo
tracker: [6, 7, 8, 9, 11, 21, 22, 24, 60, 61, 62, 63, 64, 65]
delegate: off
checkpoints: report
owner-gates: [production merge, hosted migration, money, legal, accounts, secrets, client messages, destructive resets]
execute: none
reviewed: 2026-12-01
---

# All 14 open GitHub issues close through 7 grouped PRs and 1 already-fixed issue close

Audit on `main` shows 13 open issues across `CONTEXT.md` contexts and 1 issue (`#21`) already fixed in PR #42.
Each code block owns one primary context, one 15-line `domain` block, and one PR.
M1 unblocks daily guard friction first, and M2 hardens proof, ADR, plan, session, review, and companion checks.

## Context

- `gh issue list --state open` on `vahaah/astack` started with 14 issues (`#6`, `#7`, `#8`, `#9`, `#11`, `#21`, `#22`, `#24`, `#60`, `#61`, `#62`, `#63`, `#64`, `#65`) and 0 open PRs.
- Issue `#21` was fixed on `main` in PR #42 (ADR 0016 D5 and D6) and is now closed. Thirteen issues remain open.
- Issues `#6`, `#24`, and `#61` are partially fixed by PR #37, PR #47, and PR #51.
- `docs/plans/review-roadmap/index.md` holds 5 unmerged stubs (`B11`, `B17`, `B32`, `B34`, `B36`).
- `scripts/lib/budget.json` has 0 word headroom in `code-review` (1,709), `pr-review-hardening` (21,600), `plan` (7,509), and total (104,899).

## Goal

Goal. Close all 14 open GitHub issues in `vahaah/astack` through grouped, verified PRs that keep each gate and model green.
Decision. Which issues stay in scope, how do we group them into PRs, and which ADR policies change?
Done when. `gh issue list --state open` returns 0 issues in scope, and `bun run check` passes on `main`. Today 13 issues remain open.

## Scope

- In. Issues `#6`, `#7`, `#8`, `#9`, `#11`, `#21`, `#22`, `#24`, `#60`, `#61`, `#62`, `#63`, `#64`, and `#65`, plus their ADR amendments and formal model updates.
- In. Close each block's issues via `gh issue close` after its PR merges and checks pass. PR bodies use `Part of #n` and never closing keywords. [criterion:PROGRAMME-ISSUE-CLOSE]
- Out. The 5 unmerged blocks of `docs/plans/review-roadmap/index.md` (`B11`, `B17`, `B32`, `B34`, `B36`).
- Out. New GitHub map or sub-issue tracker objects, and changes inside CoCode itself.
- Out. Allowing MCP merge tools such as CoCode `pull_request_merge`, which stays denied per ADR 0011 D4.

## Lanes

- a. Guards. Files. src/astack/hook/handlers/, src/astack/shell.ts, src/astack/git-command.ts, src/astack/pr/, src/astack/paths.ts, src/astack/outbound.ts, src/astack/attended.ts, src/astack/ste/session.ts, src/astack/hook/decode/.
- b. Proof. Files. src/astack/change-proof/, src/astack/adr.ts, src/astack/cli/commands/check/proof.ts, src/astack/cli/commands/check/adr.ts, formal/.
- c. Plan. Files. src/astack/plan/, src/astack/cli/commands/session.ts, src/astack/hook/handlers/plan-file.ts.
- d. Review and Companion. Files. marketplace/plugins/astack/skills/code-review/, marketplace/plugins/astack/skills/pr-review-hardening/, tests/profile-paths.ts, tests/profile-shell.test.ts, tests/check-companion.test.ts.

## Decisions

| # | Kind | Decision | Rejected | Door | Settled | Record |
|---|---|---|---|---|---|---|
| D1 | goal | Use programme tier at `docs/plans/github-issues/index.md` with 2 milestones and 7 grouped blocks (1 PR per block), with briefs written at most 2 sessions ahead | 13 single-issue PRs. One standard plan across 4 contexts | two-way | user R1 | plan |
| D2 | rule | Amend ADR 0010 D4 for `#60` so unframed prompts in interactive CoCode sessions grant `gh pr merge` and add the attended note. Keep `pull_request_merge` denied per ADR 0011 D4 | Exclude `#60`. Allow MCP merge tools under a grant | two-way | user R1 | ADR 0010 D4 |
| D3 | rule | Amend ADR 0029 D6 for `#61` and `#64` to allow proven read-only commands (`df`, `du`, `file`, `test`, `[`, `realpath`, `echo`, `cd`, `export`, non-writing `find`, read-only `grep`, `cat`, `head`) and narrow record-folder text matches | Keep `find` and dynamic `grep` blocked | two-way | user R1 | ADR 0029 D6 |
| D4 | decision | Build M1 Guards first and M2 Proof, Plan, and Review next. Keep `review-roadmap` separate, and trim equal words in `code-review` and `pr-review-hardening` for `#7` | Move `#7` into `B32`. Build Proof before Guards | two-way | user R1 | plan |
| D5 | tech | Add optional `base:` frontmatter and `--base <ref>` on `astack session start` for `#8`. Read `record.branch` directly from git for `#9`, exiting 2 only if absent | Flag only for `#8`. Refuse `HEAD` mismatch for `#9` | two-way | user R1 | plan |
| D6 | decision | Close `#21` now citing PR #42 and ADR 0016, and give `#22` its own M2 block accepting one object or a nonempty array in `negative` | Keep `#21` open. Defer `#22` | two-way | user R1 | ADR 0016 D6 |
| D7 | decision | Keep `checkpoints: report`, `delegate: off`, and no new GitHub tracker objects | New map and sub-issues | two-way | user R1 | plan |
| D8 | tech | Keep `PLAN_CAPS` unchanged for `#63` and strip outer table alignment padding in one shared helper for `check-plan` and `plan-file.ts` | Raise the 32768-byte cap | two-way | user R1 | plan |
| D9 | tech | Scan test files across the full repo for `#62` while skipping docs, ADRs, plans, and `dist/` | Require a `spec-drift` matrix file | two-way | user R1 | ADR 0031 D11 |
| D10 | tech | Probe `refs/remotes/origin/HEAD` with `historyGit` for `#65` and print a warning with both bases and `--base <ref>`, keeping the ADR 0012 D1 diff base and `stop:` line | Switch the diff base without `--base` | two-way | user R1 | ADR 0012 D1 |
| D11 | tech | Check base profiles and branch overlays per companion in the 5 reverse checks of `tests/profile-shell.test.ts` for `#11` | Split `profile-scan.json` per branch | two-way | user R1 | plan |
| D12 | tech | Ratify `sketch/github-issues-b01` for `B01`: `stepWrites` in `shell.ts`, consumer policy in `destructive.ts`, `dynamic` `Arg` GET in `outbound.ts` | Private 3-level classifier in `destructive.ts` | two-way | user R2 | sketch/github-issues-b01 |
| D13 | rule | Hold `B02` (`#60`) on `Unresolved questions` until CoCode signals are verified. Add a dated note to ADR 0028 D8 and update 3 `sg-gate-folder` controls in `B01` | Guess CoCode signal now. Leave ADR 0028 D8 stale | two-way | user R2 | ADR 0028 D8 |
| D14 | rule | Close each block's GitHub issues via `gh issue close` after its PR merges and checks pass. Keep `Blocks. B02.` on Unresolved question 1 | Manual cleanup after programme. `Binds.` alone | two-way | user R3 | plan |

## Milestones

### M1 Unblock daily guard sessions and close bypass gaps

State. now
Demo. Read-only shell commands and interactive CoCode owner merges pass the guards, while wrapped destructive commands and untrusted bypasses stay blocked.
Proof. `bun test tests/astack/guards.test.ts tests/astack/merge-guard.test.ts tests/astack/outbound-hook.test.ts tests/astack/dispatch.test.ts tests/astack/session-guards-model.test.ts && bun run check`
Depends on. None.
Blocks.
- B01 Command and record-folder guards pass read-only commands (`#61`, `#64`). Lane. a. Brief. B01.md.
- B02 Interactive CoCode sessions grant owner `gh pr merge` and emit the attended turn note (`#60`). Lane. a. Depends on. B01. Brief. stub.
- B03 Destructive guard, shell parser, merge grant, and scratch path close remaining bypasses (`#6`, `#24`). Lane. a. Depends on. B01. Brief. stub.

### M2 Harden proof, ADR, plan, session, review, and companion checks

State. next
Demo. Proof, ADR, plan, session, review, and companion gates close the remaining 8 issues (`#65`, `#62`, `#22`, `#63`, `#8`, `#9`, `#7`, `#11`).
Proof. `bun test tests/astack/change-proof-cli.test.ts tests/astack/adr-cli.test.ts tests/astack/plan-check.test.ts tests/astack/plan-session.test.ts tests/check-companion.test.ts && bun run check`
Depends on. M1.
Blocks.
- B04 `astack check proof` warns on a stale manifest base and `astack check adr` finds controls outside root `tests/` (`#65`, `#62`). Lane. b. Brief. stub.
- B05 Proof manifest `negative` accepts one object or an array of mutants (`#22`). Lane. b. Depends on. B04. Brief. stub.
- B06 Plan size checks ignore table padding, and session commands use target branch and `record.branch` (`#63`, `#8`, `#9`). Lane. c. Brief. stub.
- B07 Review lenses check type-guard escapes and echoed input in errors, and profile scan checks branch overlays (`#7`, `#11`). Lane. d. Brief. stub.

## Not yet specified

- How CoCode signals distinguish an interactive owner thread from a scheduled task or delegated child when `CLAUDE_CODE_SESSION_ATTENDED=0` and `source` is absent (`B02`).
- Exact word trims in `code-review` and `pr-review-hardening` to keep both skills at or below their word caps for `#7` (`B07`).
- Whether `#22` updates `formal/models.json` registry entries to allow array `negative` as well as manifests (`B05`).
- Exact recursive depth and cycle guard for nested package scripts in `#6` and index-carry scope in `#24` (`B03`).

## Premises

- `B01` read-only additions to `GATE_READERS` do not break `touchesRepo` session-repo protection in `destructive.ts`. Falsifier. A session-repo control test fails or lets an outside-path write preserve a bound record.
- Interactive CoCode sessions can be distinguished from CoCode scheduled tasks and delegated children without a child-inherited override variable. Falsifier. A scheduled task or delegated child in CoCode sends an unframed prompt with identical environment variables and payload fields.
- Trimming equal words from `code-review` and `pr-review-hardening` keeps every pinned test in `tests/review-lessons.test.ts` and `tests/hardening-consistency.test.ts` green. Falsifier. Either test suite fails after trimming.

## Risks

- Every block in M1 edits files under `SessionGuards` in `formal/models.json`, so each M1 PR runs R4 TLC and conformance checks.
- Loosening `namesRecordFolder` or adding `find` in `B01` can miss `find -delete`, `find -exec`, or dynamic writes to `gates` or `session-repos`. `B01` also updates `[control:sg-gate-folder]` cases in `tests/astack/guards.test.ts` alongside ADR 0029 D6.
- `B02` changes attended detection under ADR 0010 D4 and `SessionGuards.tla`. A weak signal can let an automated CoCode child grant itself a merge.
- `B04` edits `src/astack/adr.ts` (amending ADR 0031 D11) and `proof.ts`, running R4 for `PlanBoundary`, `ProofAdmission`, `ProofLadder`, and `CiProofRecords`. The `#65` stale-base warning prints to stderr so stdout `stop:` lines stay exact.
- `B05` (`#22`) amends ADR 0015 D5, updates `ProofAdmission` and `ProofLadder`, and runs multiple TLC mutant copies per manifest within the 60 s suite budget.
- `B06` (`#63`, `#8`, `#9`) runs R4 for `PlanBoundary` and `SessionGuards`, and updates 5 existing tests in `tests/astack/plan-session.test.ts` that run `checkpoint` without `record.branch`.
- `B07` (`#7`) trims equal words in `code-review` and `pr-review-hardening/references/typescript.md` without editing pinned lines in `SKILL.md` or `gate.md`.

## Unresolved questions

1. Which signal separates an interactive CoCode thread from a scheduled task or child when `CLAUDE_CODE_SESSION_ATTENDED=0` and `source` is absent? Recommended. Confirm the CoCode framing or environment signal first. Treat unframed prompts under `CLAUDE_CODE_ENTRYPOINT=cocode` as interactive only if automated prompts stay framed (principle fix-root-causes). Rejected. A child-inherited environment override. Binds. B02/S1. Blocks. B02. Decide by. M1. [criterion:PROGRAMME-B02-HOLD]
