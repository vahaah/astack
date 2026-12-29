---
name: "astack-coding-guide"
description: "Read for the steps from a request to a verified change when the repo gives none."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Coding guide

Follow the user and repo instructions first. Prefer native tools and the existing branch, task and test workflows.
A clear change needs no separate plan, ticket, reviewer or worker.

## Work on the change

1. Identify the requested outcome and limits. Inspect the working tree and protect unrelated changes.
2. Trace the current behavior and nearby tests. Use `astack-coding-rules` as a reference.
   If a decision affects scope or user-visible behavior, resolve it from evidence or ask the user.
3. Choose a check at an observable interface. Reproduce a bug before fixing it.
   For test-first work, see `astack-tdd`.
4. Make the smallest change that meets the goal. Exercise relevant failures as well as success.
5. Run the repo checks that apply. Use ChangeProof only when the user or repo requires it.
   For that procedure, read `astack-mode references/change-proof.md` by path.
   Report what passed, failed or remained untested.

## Deliver within scope

Follow the repo commit rules. For requested astack hardening:

Run the failing check before the fix. Record its output. Then commit the test or script together with the fix, so every commit is green. The PR's Verification shows the failing run first, then the passing run. Each finding owns its commits. No commit holds two findings.

Follow the host workflow for publication. For PR creation, see `astack-mode references/create-pr.md`.
Use review, cleanup and hardening only on a user or repo request.
A profile requests hardening only with `after_create_pr: harden`.
In a configured hardening run, resolve blocking findings. Check for `stop_clean` on the current change.
For a merge in scope, apply `astack-mode playbooks/shipping.md` to the current PR base and head.

## Optional workflows

- For an existing astack session, use `astack session start <plan>` and `astack-plan references/sessions.md`.
- For requested parallel work, see `astack-mode references/subagents.md`. Give each worker a scope and expected result.
- For an assigned task, return evidence and outstanding issues to the parent. Keep external actions within the brief.
