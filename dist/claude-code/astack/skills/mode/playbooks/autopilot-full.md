# Autopilot-full

Use this procedure for a requested queue of independent PRs.
Follow the user and repo instructions for each item. A request for a plan stops at the plan.
Keep reserved items open. For a stack, use `playbooks/autopilot-stack.md`.

1. Record the scope, branch, base and requested result of each item.
   Use the host task list or the existing board.
2. Keep one writer per branch. Work directly or use native delegates when requested and permitted.
   Follow `references/subagents.md` for separate writers.
   Before any authorized history rewrite, check the remote tip and pin the lease to the expected SHA.
   Stop on an unexpected push.
3. Build and test each change on its target base. Open or update its PR through `references/create-pr.md`.
   Record the head and relevant checks. Use `playbooks/babysit.md` for requested monitoring.
4. Check the real behavior on the final diff. Run independent review or hardening only when requested or configured.
   Report findings with evidence to the branch writer. Reproduce each defect and verify the fix.
   Separate pre-existing failures from failures that the change introduces.
5. For each merge in scope, apply `playbooks/shipping.md` to the current base and head.
   Do not merge a reserved PR. Never merge during a review-only or full-stop task.
   When the base changes, recheck affected callers, dependencies and checks.
   Resolve conflicting work in order. Wait for any required checks on the new head.
6. Use native notifications for pending work. Before replacing a writer, confirm it stopped and preserve its changes.
   Keep working on independent items while an approval or dependency blocks one item.
7. On a stop request, stop writes and pass the stop to each active worker.

Report each PR, its tested head, the merge result and any unresolved decision or failure.
