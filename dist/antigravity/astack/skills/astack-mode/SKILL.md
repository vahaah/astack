---
name: "astack-mode"
description: "Find the relevant astack playbook for a request or resume current work."
license: "MIT"
metadata:
  astack-version: "0.6.5"
  source: "astack"
  disable-model-invocation: "true"
---

# astack mode

Follow the user and repo instructions first. Prefer native tools, the current checkout and the existing workflow.
Read `references/card.md` for the defaults. Use only the parts of a playbook that fit the task.
A skill name does not authorize writes, delegation, publication or a merge.

## Route the request

Start with the goal and the requested limits. Use `references/routes.md` for specialist requests.
Read a referenced file relative to this skill. Use `astack skill-path astack:<name>` if available.
With no matching playbook, do the task directly.

- For a status request, read only the Status part of `references/resume.md`. For a pause, use `playbooks/pause-safely.md`.
- For a bug, reproduce it and trace the cause with `playbooks/bug-fix.md`. For other code, see `playbooks/feature.md` or `playbooks/refactoring.md`.
- For an explicit planning request, use the host plan or `astack-plan` as requested. A ticket alone starts no planning session.
- For PR work, see `references/create-pr.md`, `references/refresh.md`, `playbooks/babysit.md` and `playbooks/shipping.md`.
- For review only, give findings. Make no edits, publish no comments and never merge.
- For delegates, use `references/subagents.md` and `references/worker.md`. Work directly unless delegation fits the request and the host permits it.

## Playbooks

Choose a file under `playbooks/` only when it helps.

| Task | Files |
|---|---|
| Build | `feature.md`, `bug-fix.md`, `refactoring.md`, `prototype.md`, `visual-parity.md`, `authoring-a-skill.md` |
| Investigate | `investigation.md`, `runtime-forensics.md`, `trace-forensics.md`, `perf-issue.md`, `hillclimb.md`, `eval.md` |
| Deliver | `review-bot-triage.md`, `babysit.md`, `shipping.md`, `fork-sync.md`, `autopilot-full.md`, `autopilot-stack.md` |
| Coordinate | `session-pickup.md`, `pause-safely.md`, `worktree-cleanup.md`, `reflect.md`, `orchestrate.md`, `autonomous-run.md` |

## Continue current work

Read the latest request and check the branch and working tree. Read a relevant plan or tracker when one exists.
For a PR, confirm the repository, base and head through the host. Report a failed lookup.
Continue the next step in scope. When the goal is unclear, ask only for the decision that changes the work.

| State | Next step |
|---|---|
| The user wants a status report | Describe completed work, pending checks and open decisions |
| The open PR is green and clean | Read what the merge starts in Shipping. Report it as ready to merge and name each publish or deploy job, or say that there is none |
| The task includes landing a PR | Apply Shipping to the actual base and current head |
| The user wants an existing plan session | Read `references/resume.md` and the selected plan |

## Checks and replies

Run the relevant repo checks. Use [ChangeProof](references/change-proof.md) only when the user or repo requires it.
Keep the user format. Report results, evidence and remaining risks. Use STE only on request or under repo rules.

For a programme checkpoint, give the result, next step and each waiting item.
Past 3 waiting items, give their count and say that "status" lists them.

## Principles

Read the relevant file in `../astack-principles/references/` when a decision needs more detail.

- `laziness-protocol`. Use when sizing a diff. Ship the smallest change.
- `foundational-thinking`. Use before logic. Define core types and state first.
- `redesign-from-first-principles`. Use on a new requirement. Reshape as if designed first.
- `attack-the-premise`. Use after repeated gate failures. Question the premise first.
- `subtract-before-you-add`. Use before adding. Delete dead code first.
- `minimize-reader-load`. Use on complex code. Cut wrappers and mutable state.
- `outcome-oriented-execution`. Use on a planned rewrite. Move directly without temporary shims.
- `experience-first`. Use on a UX or scope call. Put users first.
- `exhaust-the-design-space`. Use on a novel design. Compare two or three options.
- `build-the-lever`. Use on repetitive work. Build a script that proves it.
- `model-the-domain`. Use on repeated shape checks. Use types or state machines.
- `boundary-discipline`. Use on adapters and I/O. Parse at edges and keep core pure.
- `type-system-discipline`. Use when designing types. Make invalid states unrepresentable.
- `make-operations-idempotent`. Use on retryable steps. Repeated runs reach one state.
- `migrate-callers-then-delete-legacy-apis`. Use on API replacement. Move callers and delete the old API.
- `separate-before-serializing-shared-state`. Use with concurrent writers. Separate state before locking.
- `prove-it-works`. Use before calling done. Verify the real artifact directly.
- `fix-root-causes`. Use when debugging. Reproduce first and fix the root cause.
- `sequence-verifiable-units`. Use on multi-step work. Split into small green commits.
- `test-behavior-not-implementation`. Use when writing tests. Call public interfaces and assert exact results.
- `explain-the-number`. Use before reporting metrics. State bounds and rule out confounders.
- `guard-the-context-window`. Use on large sweeps. Keep focused notes.
- `never-block-on-the-human`. Use on reversible work. Check facts before you ask.
- `encode-lessons-in-structure`. Use on a repeating mistake. Enforce via lint, type or test.
