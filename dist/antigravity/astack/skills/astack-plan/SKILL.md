---
name: "astack-plan"
description: "Read when the user wants a plan or an approach before the code, or goes on with a plan."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Plan

`<skill-dir>` in a command below is the folder that holds this SKILL.md.

Start with the user goal, repo instructions and the requested output.
A ticket key or a code change alone does not require a plan.
For a native plan, use the host format. Identify the outcome, affected paths, ordered steps, checks and unresolved questions.
Use the existing workflow. Do not create files, tickets or commits for a chat-only plan.

Ask only about decisions the available evidence cannot settle. Use native question tools when helpful.
Work directly unless the user or repo requests subagents and the host permits them.
A planning request alone authorizes no implementation, publication or merge.

## Plans in astack

Use this procedure for an explicit astack plan or a repo that uses this format.
When `astack` is off PATH, use `"<skill-dir>/../../bin/astack"`.
If the CLI is unavailable, use `references/fallbacks.md`. Disclose any required check you could not run.
For a named plan, inspect the plan directory and `astack check-plan --brief`.
Follow `references/upkeep.md` to resume, pause, close, handle divergence or advance a session.
For `--afk`, read `references/unattended.md`.

| Tier | When to use it | Output |
|---|---|---|
| quick | One short, reversible task | A brief plan in chat |
| standard | A change that needs a durable plan | `<plan dir>/<slug>.md` |
| programme | Several milestones or dependent workstreams | `<plan dir>/<slug>/index.md` and briefs in `references/programme.md` |

Respect `--tier`. For quick work, state the steps and checks and stop there.

## Durable plan stages

Use `references/stages.md` and `references/template.md` for the detailed format.
In read-only plan mode, draft in memory. Check stdin with `astack check-plan --as docs/plans/<slug>.md -`.
Write the file only when the task permits it.

| Stage | Work |
|---|---|
| S0 Intake | Identify the goal, decision and completion check. See `references/sharpen.md` and `astack-write-docs` |
| S1 Facts | Trace current behavior, tests and prior decisions. Use `references/routing.md` to sort unknowns |
| S2 Choices | Resolve open user decisions. For an interview, see `astack-grilling` |
| S3 Language | For code plans, identify the owning context in `CONTEXT.md` or the repo glossary |
| S4 Design | Compare relevant alternatives. For code plans, draft the `domain` block under `## Domain and effects` with `astack check-plan --template=domain` |
| S5 Sequence | Link each domain step to a `Files` cell. Order steps by dependency and give each an observable exit |
| S6 Verification | Check behavior against the goal. Give each invariant and write capability a testable law. See `references/spec-review.md` |
| S7 Tracker | Use `references/tracker.md` only for requested tracker work |
| S8 Handoff | Name the next session, checks and remaining choices. End the plan with `## Unresolved questions` |

For a formal proof that the repo or user requires, see `astack-mode references/change-proof.md`.
Keep execution and delegation decisions separate. Record explicit delegation with `astack plan delegate <plan> on` and revoke it with `off`.
With `on`, settle each choice with a clear best option as `delegated`, but stop at `owner-gates`.
Respect current user limits on each resume. For session execution, see `references/sessions.md`.

## Recover after a compaction

During planning, after a compaction, read this file again, because a host can keep only part of it.
Run `astack check-plan --brief`.
Read the plan file and the last trail rows.

Select the mode from the request, plan, tracker, and Git with the existing route rules.
For an existing plan, follow Resume in `references/upkeep.md`.
Use the trail and current artifacts to recover unfinished planning work.
Read the skills of the recovered mode again, because earlier reads can be gone.

## Write the plan

Start from `astack check-plan --template`, `--template=programme` or `--template=brief`.
Run `astack check-plan <file>` after edits and `--strict` before setting `status: active`.
Keep unapproved work in draft. Set `execute:` only for sessions that the user has authorized.
Report the plan path, checks, material decisions and open questions.
