---
name: "astack-sol-loop"
description: "Iterate on verified findings with one reviewer, a bounded number of rounds and a stable scope."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
  disable-model-invocation: "true"
---

# Sol loop

Use this loop to make a change more correct before you file a PR, or after.
Keep fixes within scope. For review only, report findings without editing, pushing, commenting or merging.
Watch for scope growth, and push back with evidence.

## The reviewer

Use one native reviewer when permitted, or review the diff directly. State when the review lacks independence.
Use a particular model or provider only on request or under an explicit repo setting.
The following selection rules apply only to a requested external cross-family review.

- Follow the user choice first. Otherwise consult the configured `sol-loop reviewer` line.
- Take the first value of that line whose family is not the family of the session model.
- For the optional two-provider preset only, use the allowed pair as follows.
  With no line, take `claude` under an OpenAI model and `codex` otherwise.
- For an approved external CLI, use the read-only form of `../astack-arena/references/external-seats.md`.
- With no listed value of another family, report the blocker and stop.
- When the CLI is missing or signed out, report the blocker and stop. Never put another model in its place.
- Use one reviewer only. The reviewer never starts subagents or other reviewers.
- Make no edit to the scoped files while a round runs. Do not poll. Use native completion events.
- A timeout, an error or no reply is not an approval.
- On a failure, stop the process and make sure that it stopped. Then start the round again with the ledger.

## Budget

- The default is 3 rounds. Round 1 is a full review. Later rounds examine only the changed code and the open findings.
- Go up to 5 rounds when the owner asks. Also go up to 5 while a `blocker` or `should` stays open with evidence in a high-risk area.
- The high-risk areas are security, permissions, auth, data loss, state and concurrency.
- Stop early when a round returns only nits.
- A declined nit needs no new round. Nor does a fix that only changes a comment, a doc or the format, or deletes or trims a low-value test.
- Keep a ledger with the id, the severity, the outcome and the usage of each finding. Record the usage only when the CLI reports it. Never guess it.

## 1. Set the scope

1. Run `git status --short`. Do not stash, discard or include unrelated changes.
2. Limit the review to the paths of the change when they separate cleanly. Else stop and ask the owner.
3. For a remote base, run `git fetch origin`. Prefer native PR tools. GitHub commands below are examples.
4. For a PR, read `gh pr view <n> --json baseRefName,headRefOid`. Work in the checkout of the PR, as `playbooks/babysit.md` of `astack-mode` says.
5. `HEAD` must be the head of the PR, or ahead of it only by this change. Then the base is `git merge-base HEAD origin/<baseRefName>`.
6. Without a PR, the base is `git merge-base HEAD origin/<default branch>`.
7. Without a remote, use a base that the owner names, or `HEAD` for uncommitted changes only.
8. Record `git rev-parse <base commit>` as `BASE_SHA`, so that it holds a full SHA.

With the astack CLI, use this check.
Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.

A failure of `gh pr view` is an error, not a missing PR. Print it, and stop.

The change runs from `BASE_SHA` to the working tree in the scoped paths, with the untracked files.
`<out>` is a new folder from `mktemp -d`, outside the checkout.
Use one diff command for all rounds, `git diff <BASE_SHA> -- <paths> > <out>/diff.txt`. Write `git status --short` to `<out>/status.txt`.

State the intent and what is out of scope in 1 or 2 sentences.
Run the checks that cover the change.
Do not send code that this change breaks.
Name each missing check and each check that failed before the change in the brief.

## 2. Start a round

Before round 1, record `git rev-parse HEAD` as `FIRST_REVIEWED`.
Write the brief to `<out>/brief.md`.
Use the host review tools or apply the brief directly.
For round 1, the brief is this text with the values filled in:

```text
Review only. Do not edit, commit, push, comment on PRs or start subagents.
Repo: <absolute path>  Base: <BASE_SHA>  Intent: <intent>  Out of scope: <scope>  Checks: <results>
Read: <out>/diff.txt and <out>/status.txt. Read the untracked files too.
Read the code around the change. Find bugs, broken callers and gaps against the intent.
Skip style unless it hides a bug. Hold the change to the smallest form.
Flag code, tests or guards that the intent does not need. Name the fix: delete, trim or fold.
Ask for no test on a rare case, a UI polish or a nit. Ask for a test only when you name the realistic regression and why the current checks miss it.
Other paths, rare cases, small performance costs and extra compatibility are nits.
blocker = the intended case is wrong. should = a real bug that callers hit, inside the intent. nit = the rest.
Reply:
VERDICT: APPROVE or CHANGES
S1 [blocker|should|nit] <file>:<line> <claim>. Fix: <suggestion>
Keep each id stable across rounds.
```

## 3. Answer the findings

Examine each finding and its severity yourself.
Another path, a rare case, a small cost or an ask for a test that names no realistic defect is a nit, whatever its label.

- Agree. Reproduce a `blocker` or a `should` before you fix it. The Authority rule of `astack-pr-review-hardening` applies.
- Make the smallest fix. Prefer to delete or narrow code over a new lock, cache, helper or option. Fix the case that happened.
- When the task includes commits, commit each fix with its regression check. Add no test for a nit or an optional ask.
- Disagree. Say why, with evidence such as a `file:line`, a test or an output.
- Out of scope, or a nit. Decline it in one line, and list it as a follow-up.

Update the ledger. Run the checks again, and run `git diff --shortstat <BASE_SHA>`. Do not agree only to end the loop.

When the review made the diff larger, cut it first.
For a configured growth check, run `astack check review-growth --base <BASE_SHA> --first-reviewed <FIRST_REVIEWED> --head HEAD`. For uncommitted round 1 work, compare the shortstat before and after.
When it still warns, stop. Ask the owner the scope call with a recommendation and lettered options.

## 4. Start the next round

Start a next round only when budget remains and one of these is true:

- A `blocker` or a `should` is open.
- Behavior code changed.
- The approval does not cover the current behavior diff.

Write `<out>/diff.txt` and `<out>/status.txt` again with the commands of step 1.
Send the round 1 brief and the ledger.
Mark each ledger item `fixed:`, `disagree:` or `declined:` with its evidence.
Add the change since the last round.
Tell the reviewer to examine only the open ids and the changed code.
Tell it to mark each old id `resolved` or `still open: <reason>`.

## 5. Stop

- Agreed. The reviewer says `APPROVE` on the current behavior diff. No `blocker` or `should` is open, and you have no concern of your own.
- Stuck. An item stays disputed after two replies, or the budget ends. Show both sides in 2 or 3 lines each. The owner decides.
- The end of the budget is not an approval.

Push nothing while the loop runs.
After the loop, publish only within the user request.
Report the review scope, number of rounds, verified fixes and unresolved findings.
