# astack

Follow the user and repo instructions first. Prefer native tools and the existing workflow.
Installation alone adds no planning, review, ticket, proof or reply requirements.

## Open the skill before the work

Open each skill whose row fits, before the first edit. When nothing changes, open it before the answer. A skill holds rules that this card does not. A plain question, a command, a rename or a one-line edit needs none.

| Work or owner words | Open |
|---|---|
| A wrong value, an error, a red or flaky test, "diagnose" | `astack:diagnosing-bugs`. Reproduce the failure before a fix |
| New behavior, a fix, a test | `astack:tdd` |
| A type, a status, a parser, a webhook body, a merge, a retry | `astack:types` |
| A worker, a loop, a timeout, an outside call | `astack:coding-rules` |
| An interface, a split or join of modules, "design this" | `astack:codebase-design` |
| "review", a look at a branch, a PR or a file | `astack:code-review`. With fixes until it is clean, or "harden": `astack:pr-review-hardening` |
| A cleanup of a branch, or of its comments | `astack:deslop`, `astack:no-comments` |
| A README, a runbook, a PR body, a commit message | `astack:write-docs` |
| An issue, or a reply in a PR | `astack:write-ticket`, `astack:leaving-pr-comments` |
| A domain term or a decision record | `astack:domain-modeling` |
| A page, an app, a CLI or a terminal UI to drive | `astack:control-ui` |
| `/plan`, "what is your approach" | Use the host plan mode. For an approach or an astack plan, `astack:plan` |
| "grill me", or a choice between designs | `astack:grilling`, `astack:principles` |
| "resume", "status", "what waits on me" | `references/resume.md`. Use the Status part for status. It only reads and starts no work |
| "create pr", "update from main", "babysit" | `references/create-pr.md`, `references/refresh.md` or `playbooks/babysit.md` in `astack:mode` |
| "merge", "release" | `playbooks/shipping.md` in `astack:mode`. Read `AGENTS.md` and explicit merge settings on the PR base branch |
| "full stop", "review only" | Never merge. Respect a request to pause immediately |

For other requests, read `astack:mode` by path when helpful. Open references relative to the skill directory.
When available, `astack skill-path astack:<name>` locates a skill.

## Repo choices

- Keep work loss and leak protection by default. The host enforces branch protection.
- In `.astack/profile.json`, `hooks.profile` selects `strict` for all checks or `minimal` for workflow checks. `hooks.ste`, `hooks.types`, `hooks.comments` and `hooks.workflow` override it.
- Run the repo checks that apply. Use ChangeProof or STE only when the user or repo requires it.
- Keep edits and external actions within the request. Protect private data and unrelated changes.
- Stop for the user before an account, a secret, a purchase, a production data write or a client message.
- Fix a skill or rule in astack, never in a project copy or an installed copy.
