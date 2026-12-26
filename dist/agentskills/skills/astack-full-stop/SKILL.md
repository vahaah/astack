---
name: "astack-full-stop"
description: "Prepare an open PR for handoff without merging it."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
  disable-model-invocation: "true"
---

# Full stop

Use this procedure when the user wants delivery up to a merge.
For a request to pause or stop work, follow `playbooks/pause-safely.md` of `astack-mode` instead.
For review only, report findings without edits.

## No merge

Never merge the PR, enable auto-merge, enter a merge queue or ask another agent to do so.
This limit applies even when the base branch permits merges.
Before work and before each push, check auto-merge and queue membership through the host.
Disable automatic landing within your authority. If you cannot prevent a merge, withhold the push and report the risk.

Follow the build, PR and check steps of `astack-full-send` within the user and repo limits.
Skip landing and release. Protect the default branch.

## Draft on pushback

1. Check the live PR before a follow-up fix.
2. If the PR already merged or closed, report its state and stop.
3. If permitted, mark the PR as a draft before edits. Check automatic landing again.
4. If draft conversion fails, report any remaining risk of a merge.
5. Reproduce the concern and verify each fix against the new head.
6. Never merge during follow-up work. Leave the PR in draft while a question remains open.
7. After you push the fix, use the native watcher. With the astack watcher, use `astack watch-pr --pr <n> --allow-draft`.
8. Keep the PR a draft until the hand-off reply. Restore ready status only within scope. List checks that skip drafts.

## Hand off

Confirm the final base, head, draft state and automatic merge settings.
Give the PR link and one verdict. Use `Ready to merge`, `Waiting for required approval` or `Blocked`.
Name any checks or risks that remain. Leave the PR open and unmerged.
