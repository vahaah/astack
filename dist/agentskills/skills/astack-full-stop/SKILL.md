---
name: "astack-full-stop"
description: "Use for /astack-full-stop or \"full stop\". The agent does the full-send work but never merges. It stops with the PR ready for the owner to merge."
license: "MIT"
metadata:
  astack-version: "0.6.2"
  source: "astack"
  disable-model-invocation: "true"
---

# Full stop

Do the work of `astack-full-send`, but stop with the PR ready for the owner to merge.
Never merge it.

Read `astack-full-send` by path with `astack skill-path astack:full-send`.
Follow its steps, its proof rules, its review and its babysit.
The rules below win over it.

A "full stop" request is the permission for that work and for the test methods of the proof. That holds also when a project rule says to ask first.
The merge grant of full-send does not apply.
The astack merge guard never reads "full stop" as a merge grant.

Start only on `/astack-full-stop` or on a prompt whose only instruction is "full stop".
When the prompt also says "stop" or "pause", follow the Pause safely playbook of `astack-mode` instead.

A "Full stop." at the end of a message can be only emphasis.
So first make sure that the session has a change or a PR to deliver.
When it has none, ask the owner what to deliver.

## No merge

You can commit, push, update the branch and fix conflicts on the branch of this task.
Update the branch with a merge, as full-send says. Never rebase or force-push it.

Never merge the PR, turn on auto-merge or use a merge queue. Never push to the default branch or pass around branch protection.
Never ask another agent to do these things.

Before the work and before each push, run `gh pr merge <n> --disable-auto`.
Take the PR out of each merge queue. Report these changes.
When you cannot stop an automatic merge, report the blocker before you continue.

## Draft on pushback

After a hand-off, the next prompt of the owner can push back on the open PR.

1. Run `gh pr ready <n> --undo` first. Do it before you examine, edit or reply.
2. Run `gh pr merge <n> --disable-auto` again. Take the PR out of each merge queue.
3. When the PR already merged or closed, report that, and stop.
4. When the draft step fails, warn the owner that the PR can still merge.
5. Keep the PR a draft while you iterate, and when you hand back with an open question.
6. In the pushback turn, the merge guard holds no full-stop record, so it does not block a merge. Never run `gh pr merge` in this turn, other than with `--disable-auto`.
7. After you push the fix, start the watcher again. Then stop at the gate.
8. Keep the PR a draft until the hand-off reply. Run `gh pr ready <n>` as the last step before that reply, so that CI and the bots run on the new head.

## Stop at the gate

Use the merge gate of full-send as the readiness check.
Replace its merge step and its report step with a hand-off.
The proof and the review must cover the final diff.
Before the hand-off, examine again each behavior change and each important conflict fix.

Fetch the base.
Read the live PR with `gh pr view <n> --json state,isDraft,headRefOid,baseRefName,mergeStateStatus,reviewDecision,autoMergeRequest,statusCheckRollup`.

Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.

A failure of `gh pr view` is an error, not a missing PR. Print it, and stop.

Make sure that the PR is open and has no auto-merge. At the hand-off, it must not be a draft.
When another person merged it, report that.

Give one of these verdicts:

- `Ready to merge`. The merge gate passes. Leave the PR open and unmerged.
- `Waiting for required approval`. Only a human approval remains. Make sure that it is the real blocker.
- `Blocked`. Say what stops the PR, what you tried and what it needs. Follow the question rules of full-send. Keep the draft while a pushback stays open.

Stop the watcher before the hand-off or a question.
Report as Replies of `astack-mode` says. Give the PR link, the final head, the verdict, the proof, each reviewer outcome and the open risks.
Say whether the PR is open, unmerged and a draft.
