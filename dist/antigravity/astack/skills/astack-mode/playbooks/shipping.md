# Shipping

## Merge policy

For each PR, read the base branch copies of `AGENTS.md` and `.astack/profile.json` if present.
Use the actual target repository and base revision. A PR cannot relax its own rules.
Respect the user's limits. For "full stop", "review only" or any no-merge request, never merge, queue or enable auto-merge.
The host enforces branch protection. Never bypass it.

- `merge.authority: turn` needs user approval in the current turn unless `merge.standingBases` lists the target base.
- `merge.authority: standing` permits a merge within the task without further approval.
- `merge.requireChecks: true` requires passing checks on the current head. Pending, missing or failed checks do not pass.
- Omitted settings add no conditions. Without a merge policy, follow the task and the host.
- An unreadable policy is a lookup failure. Report it and resolve the failure before relying on the policy.

## What the merge starts

Check the repo workflows before reporting readiness.
Trace pushes to the base, PR closure, merge queues, downstream runs, tags and releases.
Name each publish, deploy or build submission job that can run.
Respect the release and deployment rules of the repo and the user.

## Steps

1. Confirm the target repository, PR number, base and current head with the native PR tools.
   Check for conflicts and apply the merge policy above. Read the host requirements for this PR.
   Run the checks that the task or repo requires. For required verification, use a verifier that did not write the code.
   It runs the user journey on the base and on the head. Green CI or a bot review is no verdict.
   When the repo requires ChangeProof, check the current candidate under `references/change-proof.md`.
2. For a stack, start at the lowest unmerged PR. Stop at the first blocked dependency.
   Consider independent PRs separately. A PR based on the branch of another open PR is not independent.
3. Read the base and head again before each merge. Apply the policy again if either moved.
   Review changes to shared files, callers, dependencies and checks. Repeat affected checks for the new result.
   A matching `git patch-id` can identify an unchanged patch. It cannot transfer a host approval or CI result.
4. For a release or deployment, verify the scope of permission for that action. Report any missing approval.
5. Merge through the host with the repo method. Pin the expected head where supported.
   Confirm the merged state, commit and actual base. Queue acceptance alone does not confirm a merge.
   After a parent lands, check where its child now points. Retarget or restack only within scope.
   Protect other writers and rerun the relevant checks before continuing.
6. Use the host watcher for pending work when the task includes waiting. Diagnose a blocked queue before changing the branch.
7. Stop at the requested PR or the first unresolved requirement. Report the remaining work.
8. For a requested release, follow the repo release procedure. Check the outcome and link the run or the failed job.
9. Settle. After the last confirmed merge and release, stop only processes that this run started.
   Follow `playbooks/worktree-cleanup.md` for temporary worktrees when cleanup is in scope.
   Keep active sessions, branch refs, uncommitted work and any files the user wants to retain.

Report what landed and how you confirmed it. Distinguish pending jobs from completed jobs.
