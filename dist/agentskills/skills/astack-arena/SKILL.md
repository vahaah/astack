---
name: "astack-arena"
description: "Run parallel candidates on one task. Use for /astack-arena, \"arena this\", \"throw it in the arena\", or substantial work that needs alternative designs. Also use for \"swarm this\", parallel coverage, races and gauntlets. Choose a base, graft useful parts, and verify the result."
license: "MIT"
metadata:
  astack-version: "0.5.1"
  source: "astack"
  disable-model-invocation: "true"
---

# Arena

Principle references live at `../astack-principles/references/<title>.md`.
Read each principle in full when you apply it.

Before any launch, open a task list for Frame, Fan out, Cross-judge, Pick, Graft and Verify.

## Phase A: Frame

Every candidate receives the same prompt.
That prompt is the contract.

1. State the artifact that each candidate must produce.
2. Define 3 to 6 concrete, gradeable success criteria for this task. The picker uses them in Phase D. Candidates see only the task.
3. Pick runners from `arena runners` in `astack-models.md`. If the rule or line is missing, use one `opus` and one `codex`. A Claude entry, `opus`, `sonnet`, `haiku` or `fable`, runs through Agent with that `model`. For `auto` or `inherit-parent`, omit `model` to inherit the parent. This applies to runners and the cross-judge. Run external entries such as `codex` through Bash with [references/external-seats.md](references/external-seats.md). Run any other entry, such as another tool's model slug, on `opus`. Report that fallback. Add runners when the task has several design directions. Reuse one model N times for generation-bound work that does not need diverse judgment. Match effort to the job with the Subagents section of **mode** at `../astack-mode/SKILL.md`.
4. Give each candidate its own output location, per **separate-before-serializing-shared-state**. Give a Claude repo writer `isolation: "worktree"` on its Agent call. Give an external writer a worktree with `git worktree add`. A seat that writes only its own files can use `/tmp/arena-<slug>/candidate-<n>/`. Use the session scratchpad if the sandbox blocks `/tmp`.

## Phase B: Fan out

Spawn all N subagents in one message with `run_in_background: true`.
Give each seat the task, shared grounding path and its own output path.
Ask for the artifact and a short rationale.
The rationale names alternatives and rejected options.

If a candidate returns no output, continue with N-1.
Report the dropout.

## Phase C: Cross-judge

Wait for every Phase B candidate to finish.
Then read `arena cross-judge pool` in `astack-models.md`.
If the rule or line is missing, use `codex`, then `opus`.

Take the first entry of another family than the parent model.
The Claude aliases are one family, and [references/external-seats.md](references/external-seats.md) names the family of each external seat.
When you do not know the parent model, take the first entry.
Then report that the family check did not run.
When no entry of another family can run, skip the judge.
Report the skip.

Spawn one read-only judge on that model.
Use the read-only form for an external seat.
For a `general-purpose` subagent, forbid edits.
Give it the rubric and candidates labeled by path.
It scores each criterion and recommends a base with its rationale.
Run it in parallel with your Phase D reading.
Never start it while candidates still write.

## Phase D: Pick a base

Read every candidate in full.
Score each rubric criterion separately.
When Phase C ran a judge, compare your scores with it.
Agreement supports the base choice.
Disagreement can indicate bias or an unclear rubric.
Read both rationales before you decide.

Choose the base that a future maintainer can extend without breaking invariants.
For a tie, prefer the cleaner seam or smaller API, per Laziness Protocol.

## Phase E: Graft

Read each losing candidate again for useful parts.
Usually take one or two parts rather than most of the candidate.
Integrate each part by hand under one coherent design, per **redesign-from-first-principles**.
Do not paste the parts mechanically.

If candidates converge on one shape, report the agreement and use that shape.
No addition from another candidate is necessary.
If the shapes differ too widely, treat Phase A as underspecified.
Reframe the task and rerun it instead of averaging incompatible designs.

## Phase F: Verify

Verify the synthesized artifact directly, per **prove-it-works**.
If verification finds a missed problem, inspect its cause.
For a wrong Phase A, reframe and rerun.
For a useful candidate part missed during synthesis, return to Phase E.
Do not hide the problem with a local patch.

## Outputs

Return one synthesized artifact and a short synthesis note.
Name the base and its selection reason.
Include the cross-judge's verdict, or the reason that Phase C skipped it.
Name each addition and its source candidate.
Record rejected parts and their reasons, convergence, dropouts and the verification result.

## Coverage and race

Use this mode for "swarm this", parallel coverage, a race, a gauntlet or an exploration.
It uses Phase A steps 3 and 4 and Phase B, with `swarm workers` in place of `arena runners`.
It skips the same-prompt contract, the rubric, Phases C to F and Outputs.
Steps 1 to 7 below replace them, and step 2 below replaces the defaults of Phase A step 3.
Its task list holds the phases Frame, Fan out, Aggregate and Report, in place of the arena list.

1. Split the work into slices, race N identical briefs, or mix both. Before a race, declare `first pass`, `rank all` or `best-of`.
2. Read `swarm workers` from `astack-models.md`. If the line is missing, use `sonnet`. In a model race, name the model of each arm before launch. Use waves when the machine or a rate limit cannot run N workers at once.
3. Fan out as Phase B says. A worktree starts from the current commit, so commit what the workers need first. For another ref, tell the worker to run `git checkout --detach <ref>` in its worktree first.
4. Give each brief its goal, scope, slice or arm, verification and report. A measurement brief names the exact SHAs, the sample count, the sample and the order.
5. Each worker returns `PASS`, `BLOCKED`, or `ISSUES` with each proven issue, and gives its evidence.
6. Reject a result without its required SHAs or method, and respawn that worker once. After a second miss, record a gap. Coverage needs a result for each slice.
7. Return one table, one line for each issue, and each gap or dropout. Name the race rule. Give the worktree path and branch of each worker that left changes. Do not paste raw output.
