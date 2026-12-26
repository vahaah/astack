---
name: "astack-arena"
description: "Compare candidate solutions on request. Also use for \"swarm this\", parallel coverage, races and gauntlets."
license: "MIT"
metadata:
  astack-version: "0.6.5"
  source: "astack"
  disable-model-invocation: "true"
---

# Arena

Use this specialist comparison only when the user requests it.
Prefer native tools and the host model. Follow user and repo limits on delegation and external services.
If workers are unavailable, compare alternatives in sequence. Disclose any missing independent or parallel comparison.

## Phase A: Frame

Every candidate receives the same prompt.
That prompt is the contract.

1. State the artifact that each candidate must produce.
2. Define 3 to 6 concrete, gradeable success criteria for this task. The picker uses them in Phase D. Candidates see only the task.
3. Use requested runners or configured roles. Do not substitute a named model or send code to an unrequested provider.
   For an authorized external CLI, see [references/external-seats.md](references/external-seats.md).
4. Give each candidate its own output location and the same starting point. Isolate concurrent writers.

## Phase B: Fan out

Use the host scheduling tools when parallel work is available and permitted.
Give each candidate the task, starting material and output location.
Ask for a result and a short rationale. Report missing results and continue with usable candidates.

## Phase C: Cross-judge

When the task includes a separate judge, wait for the candidate outputs.
Give the judge read-only access to the candidates and the same rubric.
Ask for a score on each criterion and the reason for its recommendation.
Report any unavailable judge.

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
Use the following steps.

1. Split the work into slices, race N identical briefs, or mix both. Before a race, declare `first pass`, `rank all` or `best-of`.
2. For a model race, identify the requested runners before launch. Report any missing runner.
3. Give each worker the same revision and relevant local changes. Do not commit solely to share the input.
4. Give each brief its goal, scope, slice or arm, verification and report. A measurement brief names the exact SHAs, the sample count, the sample and the order.
5. Each worker returns `PASS`, `BLOCKED`, or `ISSUES` with each proven issue, and gives its evidence.
6. Reject a result without its required SHAs or method, and request the missing evidence once. After a second miss, record a gap. Coverage needs a result for each slice.
7. Return one table, one line for each issue, and each gap or dropout. Name the race rule. Give the worktree path and branch of each worker that left changes. Do not paste raw output.
