---
name: "astack-council"
description: "Collect requested review perspectives, verify findings and resolve issues within scope."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
  disable-model-invocation: "true"
---

# Council

Use the reviewers the user names or the configured `council members`.
Prefer native tools and host defaults. Run reviewers in sequence if needed.
For a requested review only, make no edits, publish nothing and never merge.
If independent reviewers are unavailable, identify the gap and give a local review without claiming consensus.

## 1. Prepare the code

Read the user goal and the current diff. Collect existing checks and unresolved concerns.

## 2. Seat the council

Use one reviewer per requested role. Keep the scope and starting revision identical.
For an explicitly authorized external role, see `../astack-arena/references/external-seats.md`.
Report an unavailable reviewer. Never replace a named model without permission.

## 3. Brief each seat

Give each seat the request of the owner and the context that it needs.
Give the checkout path, `BASE_SHA`, the head SHA and the diff file.
For a remote base, fetch the branch and use `origin/<base>`. Otherwise use the supplied local base.
Record `git merge-base HEAD <base ref>` as `BASE_SHA`. For local edits alone, use the full SHA of `HEAD`.
`<out>` is a new folder from `mktemp -d`, outside the checkout.
Write the diff with `git diff <BASE_SHA> > <out>/diff.txt` before the seats start, and again after each round of fixes.
Include scoped untracked files separately for reviewers who cannot run Git.
For review or feedback, keep the seats read-only.

```text
Review only. Do not edit, commit, push, comment on PRs or start subagents.
Repo: <absolute path>  Base: <BASE_SHA>  Head: <head SHA>  Request: <request of the owner>
Read: <out>/diff.txt. Read the code around the change.
Find bugs, broken callers and gaps against the request. Flag code that the request does not need.
Flag a low-value or redundant test, and name the fix: delete, trim or fold.
Take no points off for a missing test on a narrow fix or a UI polish. That holds when the Verification shows the proof.
For a code review or `council N`, reply with a score out of 10. Then give one line for each finding:
S1 [blocker|should|nit] <file>:<line> <claim>. Fix: <suggestion>
```

## 4. Act on each result

- When a result arrives, examine its findings against the code while the other seats run.
- Make no edit while a seat reads the same checkout, unless it is non-blocking.
- Each finding is a candidate. Reproduce it before you fix it, as the Authority rule of `astack-pr-review-hardening` says.
- When the task includes commits, commit each fix with its regression check.
- The owner can mark a seat as non-blocking. Do not wait for that seat.
- Treat a late result of a non-blocking seat as feedback. Record no score for it.

## 5. Loop and keep the scope small

- `council N` sets the target score N. A seat agrees when it gives N/10 or more, or says that it has no open finding.
- One full review pass of all seats is one round. A new review after fixes starts a new round.
- In fix mode, make each verified change in scope. Then ask for a new review, until each seat agrees or its last review has no proved finding.
- The default cap is 2 rounds. The owner can set another cap.
- Only a finding with a live reproduction or a failed check blocks. A low score with no proved finding is an opinion, so report it and go on.
- At the cap, report each disputed item to the owner. Show both sides in 2 or 3 lines each.
- Add no test or helper only to clear a nit or to raise a score.
- Before round 1, record `git rev-parse HEAD` as `FIRST_REVIEWED`.
- For a configured growth check, run `astack check review-growth --base <BASE_SHA> --first-reviewed <FIRST_REVIEWED> --head HEAD`. For uncommitted work, compare `git diff --shortstat <BASE_SHA>` before and after.
- For a configured limit, cut excess scope first. When the warning stays, stop. Ask the owner the scope call with a recommendation and lettered options.
- Decline other growth with a reason, and list it as a follow-up.

## 6. Report the rounds

Report each reviewer, score if supplied, verified findings and unresolved disagreements.
Give the checks for each fix. Never infer a missing score or approval.
Post a PR comment only when the user requests one.
