# PR recipe requirements

These criteria hold the PR recipes of the GitHub tracker seed and of the mode playbooks.
[The head check requirements](pr-head-check.md) still apply to each text that reads a PR with gh.

## Acceptance criteria

- [criterion:GH-READ] The GitHub tracker seed reads a PR with `gh pr view <number> --json number,title,body,comments,reviews,headRefOid`, never with `--comments`. The seed and the flow-config render run `gh repo set-default --view` first. If it does not print the repo of `origin`, they pass `--repo` with the owner and name of `origin` to each gh command except `gh api`. `gh api` has no `--repo` flag.
- [criterion:FORK-LINK] create-pr holds each fork rule. These are the stop on a fork with no edits from maintainers, the push to the head repository and its URL. Each other mode playbook that pushes to a PR holds those rules or links to steps 1 and 7 of create-pr. A text with neither fails.
- [criterion:UP-recipes] The GitHub tracker texts post the reason before they close an issue, and their frontier query keeps only open, unassigned and unblocked children. The commands of the code review skill show committed, staged, unstaged and untracked work. The full-stop watcher after a pushback accepts a draft. A session writes and checks the final PR body before it marks the PR ready.
- [criterion:RS-scan] In CoCode, the reflect scan of all projects starts only on the exact owner words. Elsewhere, it needs a person in a terminal with no agent variable. It runs at most once in 14 days. The scan prints counts and ids, and no path, command or message text. It counts a copied record once, skips a request copy and gives an error for zero calls.

## Claim boundary

The controls examine the words of the texts.
No model reads them, and no control runs gh against a fork.
Review makes sure that the link sends the reader to the rules that apply to the run.
