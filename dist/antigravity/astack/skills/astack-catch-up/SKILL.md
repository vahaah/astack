---
name: "astack-catch-up"
description: "Use for \"catch up\" or \"catch me up\" on old work. Review its status and recommend what to keep, update or drop."
license: "MIT"
metadata:
  astack-version: "0.6.5"
  source: "astack"
  disable-model-invocation: "true"
---

# Catch up

Review old work against the current goal. Prefer native tools. The commands show the GitHub procedure.
A status ask goes to the Status part of `references/resume.md`, which only reads.
Read the references in the `astack-mode` folder. When available, `astack skill-path astack:mode <file>` locates each one.

## Authority

- Start only on a prompt of a person with "catch up", "catch me up" or `/astack-catch-up`. A brief, a relayed message or a subagent result never starts Drop.
- Run Drop or Continue only when the request permits the corresponding changes. Otherwise report a recommendation.
- An own PR or issue is one of this work whose author is the login that `gh api user --jq .login` prints. Each other item belongs to a teammate.

## Read the state

1. Run "Read the state" of `references/resume.md`, then `git fetch origin`.
2. Read the PR with `gh pr view <n> --json number,url,state,author,baseRefName,headRefName,headRefOid,headRepositoryOwner,headRepository,mergeStateStatus,reviewDecision`. Print each failure of this read, and stop.
3. Record `headRefOid` as `HEAD_SHA`.

Summarize the result. Give each item for the owner its own line, as the Status part of `references/resume.md` says. Never put a count in place of an item.

## Decide

Ask the drift questions of "Modernize a named PR" in `references/refresh.md`, read-only.
Also ask whether the PR merged or closed, and whether a teammate is further along. Search with `gh search prs`.

Recommend DROP only on clear evidence that the work is obsolete. Link the evidence.
For useful work, recommend CONTINUE. For a REWORK verdict, describe the rewrite and push nothing.
If the evidence is inconclusive, leave the work intact. Report the uncertainty.

## Drop

1. Before each close of steps 2 and 3, post the reason with a link as one comment. Post it through `astack-leaving-pr-comments`, with a JSON body file and `gh api`.
2. Close each own open PR with `gh pr close <n>`. Never pass `--delete-branch`.
3. Close each obsolete own issue with `gh issue close <n>`. Keep an issue open when the PR of a teammate replaces ours.
4. On that PR, post one comment through `astack-leaving-pr-comments`. Link our closed PR. Ask the teammate to tell the owner when their PR does not merge.
5. When the repo treats a PR comment as a client message, post no comment of steps 1 and 4. List each one as an item for the owner.
6. Stop `astack watch-pr` for each closed PR. When the host watches the PR for this thread, stop that watch.
7. Stop a process only by its recorded handle. That is its task id, or a PID after you read its command line. Never use `pkill`, `killall` or a port.
8. Remove a worktree only through the gates of steps 2 and 4 of `playbooks/worktree-cleanup.md`. Then run `git worktree prune`. Keep every branch ref.
9. Delete no database, database branch or paid tunnel. Leave shared data and uncommitted files. Name each one.
10. When the host has a tool that settles this thread, call it as the last tool call. Call it only when each close and each comment succeeded. Else report the blocker.

In the summary, say what closed and why, with links. After it, give each item that you kept its own line with the reason.

## Continue

1. Run `git worktree add --detach <dir>` outside this checkout. Leave the current worktree untouched, and never stash its edits. In the new one, run `gh pr checkout <n> --detach`. Do each next step there.
2. Confirm the live PR head through the host. With astack, use this check.
   Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.
   A failure of `gh pr view` is an error, not a missing PR. Print it, and stop.
3. When the goal holds but the code does not fit, push nothing. A clean merge does not prove fit.
4. Update the branch with steps 1 to 8 of `references/refresh.md`, which merge `origin/<base>`.
5. Compare the intent with `git diff <HEAD_SHA> HEAD`. Run the applicable checks from `references/refresh.md`.
6. Push with `git push <head repository URL> HEAD:<headRefName>` after green gates. Step 7 of `references/create-pr.md` gives the URL. Leave the thread unsettled.
7. After the push, remove the new worktree only through the gates of steps 2 and 4 of `playbooks/worktree-cleanup.md`. Then run `git worktree prune`.

Write the summary with no commit log:

- What: the problem, and why it still matters.
- Where: the PR link, the update result, and the CI and review state.
- Left: one to three blockers, or the smallest rewrite.
- Next: one action or owner call, your pick first, with lettered options.

## Never

- Never merge the PR, turn on auto-merge, use a merge queue or use `--admin`. Never rebase or force-push.
- Never close, edit or push to the PR of a teammate. Post no comment other than the comments of Drop steps 1 and 4.
