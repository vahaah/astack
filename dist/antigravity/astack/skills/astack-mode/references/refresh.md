# Refresh

Use this playbook for "update from main". The goal is a branch that has every change from the base and still does what its ticket asks.

1. Record the state. Run `git status --porcelain`, `git stash list` and `git rev-parse HEAD`, each as its own Bash call. The working tree must be clean. Commit work in progress on the branch, or stop and ask the owner.
2. Run `git fetch origin`. The base is the base of the PR, else `main`.
3. Read what the base brought before you merge. Run `git log --oneline HEAD..origin/<base>` and `git diff --stat HEAD...origin/<base>`. Open each new ADR, each new migration, and each change to the glossary, `AGENTS.md`, `CLAUDE.md` and the repo rules. Open each changed file that a step of the plan lists in `Files.`.
4. Merge with `git merge origin/<base>`. Never rebase a branch that you pushed, and never force-push it. "Modernize a named PR" below is the one exception.
5. Resolve each conflict so that both intents stay. The behavior of the base stays, unless the ticket changes it on purpose. Write each choice in the merge commit body.
6. When the base added migrations, put our new migrations after them, as the repo rules say. Make generated files again with the repo commands. Never edit a generated file by hand.
7. Run all the repo gates. With a change-proof manifest, also run `astack check proof <manifest> --base origin/<base>`. Fix each failure that the merge caused at its root cause.
8. Compare the decision rows of the plan and the intent of the ticket with what the base changed.
   - When a new ADR or a change on the base goes against a decision row, it is an owner call. Ask it, or decide it under a delegation grant and record the row as `delegated`.
   - When the base already delivers part of the work, remove that part from the plan.
   - When the base moved a file region that a step lists, change the `Files.` line of that step.
9. Push with `git push`.
10. Reply in 6 lines or fewer. Give the merge commit, the number of resolved conflicts and the gate counts. Then give the changed decision rows and the next step.

## Modernize a named PR

Use this part when the owner asks to modernize or rebase a PR.
Git can rebase a PR with no conflict when the product no longer needs it.
The request in this turn must name the PR. It allows a rebase and a lease push of that PR branch only.
It allows no merge, close, new base, PR comment or more scope. A request to take over a PR is not such a request.

1. Run `git worktree add --detach <dir>` outside this checkout. Leave the current worktree untouched. In the new one, run `gh pr checkout <n> --detach`.
2. Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.
   A failure of `gh pr view` is an error, not a missing PR. Print it, and stop.
3. Read the PR with `gh pr view <n> --json baseRefName,headRefName,headRefOid,headRepositoryOwner,headRepository,isCrossRepository,maintainerCanModify`. Record `headRefOid` as `HEAD_SHA`.
4. When `isCrossRepository` is true and `maintainerCanModify` is false, push nothing. Tell the owner.
5. Read the body, the linked issues, the review threads and `gh pr diff <n>`. State the smallest goal of the PR.
6. Run `git fetch origin`. Record `git merge-base HEAD origin/<baseRefName>` as `BASE_SHA`.
7. Read what the base got with `git log --oneline <BASE_SHA>..origin/<baseRefName>`. Search for a replacement with `gh search prs`.

Ask the drift questions. A PR is not current only because git reports no conflict.

- Did the base already solve the same problem for the user?
- Did APIs, types, schemas, dependencies or the borders between modules change?
- Do both sides now own the same behavior or invariant?
- Did the base delete, move or simplify the code that the PR changes?
- Can the PR bring back an old behavior, or add a second way to do one thing?
- Is the benefit still larger than the cost of upkeep?

Choose a verdict before any push. Age alone is not evidence.

- `MODERNIZE`. The goal still helps, and the code still has the right shape.
- `REWORK`. The goal still helps, but a rebase keeps the wrong code. Explain the smallest rewrite. Push nothing.
- `CLOSE`. Another change replaced the PR, or the PR costs more than it gives. Cite the evidence. Never close the PR without the permission of the owner.

For `MODERNIZE`, run `git rebase origin/<baseRefName>` in the new worktree.
Resolve each conflict by the intent of the PR and the newer invariants of the base. A design conflict sends you back to the verdict.
Compare the series with `git range-diff <BASE_SHA>..<HEAD_SHA> origin/<baseRefName>..HEAD`.
Make sure that no intended behavior went away and no landed behavior came back.
Run the repo gates. With a manifest, also run `astack check proof <manifest> --base origin/<baseRefName>`.
Push with `git push --force-with-lease=refs/heads/<headRefName>:<HEAD_SHA> <head repository URL> HEAD:<headRefName>`. Step 7 of `references/create-pr.md` gives the URL of a fork.
When the lease fails, fetch again. Then choose the verdict again.

Report the verdict first. Then give the base changes, the conflicts of intent, the push result, the gate counts and the PR link.
