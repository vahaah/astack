# astack

Follow the user and repo instructions first. Prefer native tools and the existing workflow.
Use astack skills for the requested task. Installation alone adds no planning, review, ticket, proof or reply requirements.

## Routes

| Owner words | Route |
|---|---|
| `/plan` | Use the host plan mode. For an astack plan, see `astack-plan` |
| "resume", "status", "what waits on me" | `references/resume.md`. Use the Status part for status. It only reads and starts no work |
| "diagnose", "fix a bug" | `astack-diagnosing-bugs`. Reproduce the failure before a fix |
| "review", "harden" | `astack-code-review` for findings or `astack-pr-review-hardening` for a requested review and fix loop |
| "create pr", "update from main", "babysit" | See `references/create-pr.md`, `references/refresh.md` or `playbooks/babysit.md` in `astack-mode` |
| "merge", "release" | Follow `playbooks/shipping.md` in `astack-mode`. Read `AGENTS.md` and explicit merge settings on the PR base branch |
| "full stop", "review only" | Never merge. Respect a request to pause immediately |

For other requests, read `astack-mode` by path when helpful. Open references relative to the skill directory.
When available, `astack skill-path astack:<name>` locates a skill.

## Repo choices

- Keep work loss and leak protection by default. The host enforces branch protection.
- In `.astack/profile.json`, `hooks.profile` selects `strict` for all checks or `minimal` for workflow checks only.
- Each `hooks` boolean, `ste`, `types`, `comments` or `workflow`, overrides `hooks.profile` for its own group.
- Run the repo checks that apply. Use ChangeProof or STE only when the user or repo requires it.
- Keep edits and external actions within the request. Protect private data and unrelated changes.
- Stop for the user before an account, a secret, a purchase, a production data write or a client message.
- Fix a skill or rule in astack, never in a project copy or an installed copy.
