# Refresh

Use this playbook for "update from main". The goal is a branch that has every change from the base and still does what the task asks. Prefer native tools for PR and worktree operations. The commands illustrate the GitHub workflow.

1. Record the state with `git status --porcelain`, `git stash list` and `git rev-parse HEAD`. When the tree has changes, run `git worktree add --detach <dir>` outside this checkout, and refresh there. Never stash or commit those changes for a refresh.
2. Run `git fetch origin`. Use the PR base or the repo default branch.
3. Read what the base brought before you merge. Run `git log --oneline HEAD..origin/<base>` and `git diff --stat HEAD...origin/<base>`. Open each new ADR, each new migration, and each change to the glossary, `AGENTS.md`, `CLAUDE.md` and the repo rules. Open each changed file that a step of the plan lists in `Files.`.
4. Merge with `git merge origin/<base>`. Never rebase a branch that you pushed, and never force-push it. "Modernize a named PR" below is the one exception.
5. Resolve each conflict so that both intents stay. The behavior of the base stays, unless the ticket changes it on purpose. Write each choice in the merge commit body.
6. When the base added migrations, put our new migrations after them, as the repo rules say. Make generated files again with the repo commands. Never edit a generated file by hand.
7. Run the relevant repo checks. For a required proof, run `astack check proof <manifest> --base origin/<base>`. Fix failures that the merge caused.
8. Compare the result with the user goal and any existing plan or ticket.
   Report conflicts with recorded decisions. Update the plan only within scope.
9. After a refresh in that worktree, run `git merge --ff-only <merge commit>` in the original tree. When it fails, keep the worktree and report it. Push only within the request.
10. Give the merge commit, the number of resolved conflicts and the gate counts. Then give the changed decision rows and the next step.

## Modernize a named PR

Use this part when the owner asks to modernize or rebase a PR.
The request in this turn must name the PR. Rebase and push with a lease only when the task permits both.
It allows no merge, close, new base, PR comment or more scope. A request to take over a PR is not such a request.

1. Run `git worktree add --detach <dir>` outside this checkout. Leave the current worktree untouched. In the new one, run `gh pr checkout <n> --detach`.
2. Confirm the live PR head. With the astack CLI, use this check.
   Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.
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
Run the relevant repo checks. For a required proof, run `astack check proof <manifest> --base origin/<baseRefName>`.
Push with `git push --force-with-lease=refs/heads/<headRefName>:<HEAD_SHA> <head repository URL> HEAD:<headRefName>`. Step 7 of `references/create-pr.md` gives the URL of a fork.
When the lease fails, fetch again. Then choose the verdict again.

Report the verdict first. Then give the base changes, the conflicts of intent, the push result, the gate counts and the PR link.
