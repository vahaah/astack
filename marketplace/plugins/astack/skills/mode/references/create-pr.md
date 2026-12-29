# Create PR

Use this playbook for "create pr", "file a PR" and "open a PR". Follow the user and repo workflow. Prefer native PR tools. The GitHub CLI commands below illustrate the same checks.
Keep unrelated work intact. Do not rebase, move work or create a worktree merely to open a PR.
Check the repository, base and head through the host. With the astack CLI, use the following check.

## PR head checks

Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.

## Steps

1. Look for an open PR for this work. Run `gh pr list --head <branch> --state open --json number,headRefName,headRefOid,headRepositoryOwner,headRepository,isCrossRepository,maintainerCanModify`, and search for any linked ticket. `--head` matches a branch of any owner. So a PR with `isCrossRepository` true is the PR of this work only when `git merge-base --is-ancestor <headRefOid> HEAD` exits 0. When one exists, update it in step 8. Count each other fork PR as not printed.
   - There is no PR only when `gh pr list` exits 0 and prints no PR. Each other failure of `gh pr list` is an error, not a missing PR. Print the error of gh, and stop.
   - When `isCrossRepository` is true and `maintainerCanModify` is false, make no fix commit and push nothing. Tell the owner that the fork does not allow edits from maintainers, so no fix can reach the PR.
2. Run the repo checks that apply. Record results and any failures.
3. Run extra review, cleanup or ChangeProof only when the user or repo requires it.
   For an adopted proof, follow `references/change-proof.md` on the current candidate.
4. Follow the repo PR template and the requested format. Explain the behavior, verification and risks.
   When `tracker.requirePartOf` is true, start with `Part of <key>`, above the template. Include other keys on the same line.
   Avoid accidental issue closure. For performance claims, give the before and after values with units.
5. Apply configured PR and writing checks. Fix findings and repeat the affected checks.
6. Write a title that explains the benefit. Check that the target repository and base match the request.
7. Push the branch. A run with no PR, or with a PR from the same repository, pushes a branch with no upstream with `git push -u origin <branch>`. When `isCrossRepository` is true, the run pushes with `git push <head repository URL> HEAD:<headRefName>`, and never pushes a branch to `origin`. To make the head repository URL, start from the URL of `origin`. Replace its owner with the `login` of `headRepositoryOwner`, and its repository name with the `name` of `headRepository`. Force-push only under "Modernize a named PR" of `references/refresh.md`.
8. Examine the title, the body, each quote and each attachment for secrets and private details. Use the native create or edit operation. With GitHub CLI, use `gh pr create --title <title> --body-file <file>` or `gh pr edit <number> --body-file <file>`.
   Follow the requested draft or ready state.
9. Update a tracker only when the task includes that action.
10. Run `astack:pr-review-hardening --pr <number>` once on request or when the profile sets `after_create_pr: harden`.
11. Report the PR link, checks and remaining work. For a merge in scope, follow `playbooks/shipping.md`.

## The GraphQL limit

`gh pr create` uses GraphQL. When it fails because the GraphQL limit has no calls left, create the PR through REST.
Confirm the first attempt created no PR. Check the title, body, base, head and configured requirements again.

```bash
gh api repos/<owner>/<repo>/pulls -f head=<head> -f base=<base> -f title=<title> -F body=@<file>
```

`<head>` is the branch name, or `<head owner>:<branch>` for a branch of a fork.

## Stacks

A stack is a chain of base branches. The root PR targets trunk.
Build each child branch on the exact tip of its parent.
When the parent gets new commits, update the child with `references/refresh.md`.
Create a child with `gh pr create --base <parent-branch>`. Retarget it with `gh pr edit <pr> --base <parent-branch>`.
After a parent merges, move the child to trunk under `playbooks/shipping.md` step 5.

## Babysit

Post a PR comment only when the request of the owner needs one. See `astack:leaving-pr-comments` for review replies.

Opening a PR starts no watcher. Use `playbooks/babysit.md` when the task includes monitoring.
