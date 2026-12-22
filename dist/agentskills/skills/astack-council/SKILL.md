---
name: "astack-council"
description: "Use for /astack-council or \"council\". One reviewer from each entry of the council members role reviews the work. The agent acts on the findings and loops until each reviewer agrees or the round cap ends."
license: "MIT"
metadata:
  astack-version: "0.6.5"
  source: "astack"
  disable-model-invocation: "true"
---

# Council

The council gets reviews or feedback on the request of the owner from several model families.
It loops until each seat agrees, and it keeps the scope small.

## 1. Prepare the code

- Before the review, answer the open PR comments with `playbooks/babysit.md` of `astack-mode`.
- Fix the known issues. Run the relevant gates. Skip the fixes to code that the owner wants to replace.

## 2. Seat the council

- Read the `council members` role in `astack-models.md`, which `astack-setup` writes.
- Each entry is one seat. Use the members that the owner names, when the owner names them.
- When the role is missing, use `opus` and `codex`.
- The best council has one seat from each of three model families. Report a council with fewer families.
- Run an alias entry, such as `opus`, as a subagent with that model.
- Run an external entry, such as `codex:<model>` or `gemini:<model>`, through Bash.
- Use the read-only form of `../astack-arena/references/external-seats.md` for an external entry.
- A harness that runs models of other providers can run a seat with its own tools.
- Run each seat at the effort of the `# budget` line in `astack-models.md`, else `xhigh`, as `astack-setup` says.
- When a seat cannot run, report it. Never put another model in its place.
- The fallback of the external-seats reference does not apply to the council.

## 3. Brief each seat

Give each seat the request of the owner and the context that it needs.
Give the checkout path, `BASE_SHA`, the head SHA and the diff file.
Run `git fetch origin`.
Record the base with `git merge-base HEAD origin/<base>` as `BASE_SHA`.
`<out>` is a new folder from `mktemp -d`, outside the checkout.
Write the diff with `git diff <BASE_SHA> > <out>/diff.txt` before the seats start, and again after each round of fixes.
A seat in plan mode, such as a `gemini` seat, cannot run git.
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

- Start all seats in one message.
- When a result arrives, examine its findings against the code while the other seats run.
- Make no edit while a seat still reads the same checkout.
- Each finding is a candidate. Reproduce it before you fix it, as the Authority rule of `astack-pr-review-hardening` says.
- Give each fix its own commit with the check that fails without it, as `astack-coding-rules` says.
- The owner can mark a seat as non-blocking. Do not wait for that seat.
- Treat a late result of a non-blocking seat as feedback. Record no score for it.

## 5. Loop and keep the scope small

- `council N` sets the target score N. A seat agrees when it gives N/10 or more, or says that it has no open finding.
- One full review pass of all seats is one round. A new review after fixes starts a new round.
- Make each change that you agree with. Then ask for a new review, until each seat agrees.
- The default cap is 3 rounds. The owner can set a different cap.
- At the cap, report each disputed item to the owner. Show both sides in 2 or 3 lines each.
- Add no test or helper only to clear a nit or to raise a score.
- Before round 1, record `git rev-parse HEAD` as `FIRST_REVIEWED`.
- After each round of fixes, run `astack check review-growth --base <BASE_SHA> --first-reviewed <FIRST_REVIEWED> --head HEAD`. For uncommitted work, compare `git diff --shortstat <BASE_SHA>` before and after.
- On a warning, cut first. When the warning stays, stop. Ask the owner the scope call with a recommendation and lettered options.
- Decline other growth with a reason, and list it as a follow-up.

## 6. Report the rounds

Write the results as this table:

```markdown
## Council review

Rounds: 2

| Seat | Round 1 | Round 2 |
| --- | --- | --- |
| opus | 7/10 | 9/10 |
| codex:<model> | 8/10 | 10/10 |
```

When a seat gives no score, write `no score`. Never invent a score.
Name each seat by its configured value. Add the model name that the harness or the CLI reports, also a name that is new to you. Never guess a name.

- When the work has a PR, post the table as one PR comment through `astack-leaving-pr-comments`.
- In the PR body, add one bullet to `## Verification` with the final scores and the link of that comment.
- Keep the rounds out of the PR body, as `astack-write-docs` says.
- When the work has no PR, put the table in the final reply only.
