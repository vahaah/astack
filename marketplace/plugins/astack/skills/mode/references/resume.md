# Resume

Use this playbook for "resume" and for a new session on old work. A status ask uses only its Status part. The plan, the tracker and git hold the state. A transcript never does.

## Read the state

Use native tools to inspect the work. Run the relevant commands below when available.

```sh
astack check-plan --brief
git status --porcelain
git stash list
git worktree list
git log --oneline -10
astack check pr-head
```

Read the live PR head through the host. With the astack CLI, use this check.
Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.
When the branch has a PR, read `gh pr view --json number,url,state,isDraft,reviewDecision`.
A failure of `gh pr view` is an error, not a missing PR. Print it, and stop.

1. Read any active plan and its recorded decisions. Apply the latest user instructions.
2. If the work has a ticket, check its current state and last handoff.
3. Compare the remaining task with the code and test results.
4. When the working tree has changes, or a stash or a worktree belongs to this work, say what you found. Do not delete it.

## Status

Use this part for "status", "where are we" and "what waits on me". A status ask only reads and starts no work. It changes no file, branch, PR or ticket.

Run the commands of "Read the state". For a programme, also run `astack board <index>`. A waiting item is a call that only the owner can take. Examples are a PR that needs a required approval, an open question of the plan, a draft that `astack plan draft <plan>` prints and an owner gate.

- Open the reply with one sentence that names what waits, or says that nothing waits.
- Give each waiting item one line with its link, the call, your pick and its risk. Give the evidence for each pick.
- When items share one call, write the call and your pick once. Then give each item its own line, riskiest first.
- Give each failed read of gh or of the board its own line, in place of the stop of "Read the state".
- Never drop an item in silence. Never put a count or a link in place of an item. Write unknown for a fact that you cannot read.

## Run the steps

Continue the next step in scope. Use the existing workflow and repo checks.
For an explicit parallel request, use `references/subagents.md`. Preserve the work of each writer.

## The hand-off prompt

Give this prompt for "pause" and "prompt for next session". Omit fields that do not apply. When the plan has a session record, `astack session resume <plan>` prints the body of this prompt. Put the first line of the template in front of it.

```text
/astack:mode resume
Resume <plan path> on branch <branch>, PR <url>.
Read the plan, then the last hand-off comment on <ticket>.
The next step is <number and title>. Its Exit is <exit>.
delegate: <on or off>. checkpoints: <report or approve>.
```
