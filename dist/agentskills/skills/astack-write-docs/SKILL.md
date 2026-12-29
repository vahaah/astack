---
name: "astack-write-docs"
description: "Read before you write prose for the repo or a PR: a README, a runbook, AGENTS.md, an ADR, a PR body or a commit message."
license: "MIT"
metadata:
  astack-version: "0.8.0"
  source: "astack"
---

# Write docs

Follow the user request and the repo templates. Prefer native tools.
Use the examples below where the repo has no convention.
Apply STE or other writing checks only when requested or configured.

Read the relevant references.

- For decisions (ADRs) and reversals, see [ADR-FORMAT.md](../astack-domain-modeling/ADR-FORMAT.md).
- `AGENTS.md`, `CLAUDE.md` or another instruction file: `references/instruction-files.md`.
- Any prose: `references/technical-writing.md`, then `references/unslop.md`.
- PR bodies and commit messages: this file holds the rules, and `references/pr-and-commits.md` holds a worked example and the first-line rules.

## Write plainly

- Use actual symbols, files and commands with ordinary developer vocabulary.
- State one thought per sentence. Use active voice, present tense and "you".
- Remove filler, hedges and adverbs. Exclude long dashes, bold labels that repeat their sentence, emoji and title-case headings.
- Verify each count at the landing commit. Otherwise link its source instead of copying the count.

## Put each doc where readers look

| Doc | Location | Content | Excluded content |
|---|---|---|---|
| README | `README.md` | Project purpose, local setup and document index | Status and unstable counts |
| Agent instructions | `AGENTS.md`, imported by `CLAUDE.md` | Commands, hard rules with pointers and measured traps | Status, dates, plans and delivery history |
| Glossary | Existing `CONTEXT.md` or `GLOSSARY.md`, otherwise `CONTEXT.md` | Bold domain terms with one or two definition sentences, `_Avoid_:` and optional `_Code_:` symbols | Ticket sections and implementation details |
| Context map | `CONTEXT-MAP.md` for several contexts | Links to one glossary per context | Duplicate glossary definitions |
| Decisions | `docs/adr/DECISIONS.md` | One entry per decision, in astack language | Prose, review logs, PR history and status |
| Runbooks | `docs/runbooks/<task>.md` | Steps to deploy, operate or recover one system | File names based on tickets or dates |
| Reference | `docs/reference/<system>.md` | Subsystem facts | Instructions and opinion |
| Tutorial or explanation | `docs/<topic>.md` | One lesson or one why question | Runbook steps and reference facts |
| Plans | `docs/plans/<slug>.md`, written and checked by `/astack-plan` | Decisions, sessions, premises and open questions for current work | Status, checkboxes, dates and citations from code |
| Status and progress | The tracker or PR | Work ownership and completion | Copies in repo files |

Follow the repo retention policy for plans.

## Change docs with the code

Update documents in the same PR as the behavior they describe:

| Change | Document |
|---|---|
| Add or rename a domain term | Glossary |
| Make a choice that passes the ADR test | New log entry |
| Reverse or replace a decision | New entry, `gone` line for the old one |
| Leave an entry stale or misleading | Edit the entry |
| Change an env var, deployment step or operations procedure | Runbook and env inventory |
| Change a command or hard rule | `AGENTS.md` |
| Change local setup | `README.md` |
| Change visible user behavior | User documentation |

Encode an enforceable constraint in a type or test.
If it also needs words, apply the three ADR tests of `ADR-FORMAT.md`.
If it fails those tests, put the reason in the commit body.
A code comment can state a constraint only when a keep clause covers it, such as a vendor or protocol requirement.

## Record decisions in the log

`ADR-FORMAT.md` of `astack-domain-modeling` holds the three ADR tests, the entry and its changes.

## Keep instruction files lean

Keep one source of shared instructions. Preserve the existing host configuration.
Keep the shared source under about 300 lines or 6,000 tokens, because every session loads it.
Keep status, dates, phases, session IDs and delivery history out of it.
Read `references/instruction-files.md` for their places, the rules, the skeleton and the reduction process.

## Write the PR body

Write for a reviewer who has the diff open and less than one minute.
Explain the problem, behavior change, proof and failure risks.
Keep the body under about 40 lines, because it becomes the commit body on squash merge.

Use an existing repo template.
Look for `PULL_REQUEST_TEMPLATE.md` or `pull_request_template.md` in `.github/`, the root or `docs/`.
Also inspect `.github/PULL_REQUEST_TEMPLATE/` for multiple templates.
Copy the selected template's headings into the body file.
Never pass `--template` with `gh pr create`.
GitHub CLI refuses it beside `--body` or `--body-file`.
When enabled, the workflow hook checks the template headings.
With multiple templates, it checks only their shared headings.
For an adopted PR check, run `astack check-pr <file>` before creation.
Use `astack check-pr <file> --template <name>` to check all headings of one selected template.

Without a repo template, adapt this example.

```md
Part of ABC-123

## Why

## What changes

## Acceptance criteria and evidence

## Verification

## Risk and rollback

## Deploy notes

## Follow-ups
```

When enabled, the workflow hook requires `Why`, `What changes`, `Verification` and `Risk and rollback`.
`Acceptance criteria and evidence`, `Deploy notes` and `Follow-ups` are optional.
Delete empty optional sections instead of writing "n/a".

- When a ticket applies, name it on the first line as `Part of ABC-123`. Multiple tickets can share that line, as in `Part of ABC-123, ABC-124`. The line is mandatory when `.astack/profile.json` sets `tracker.requirePartOf`.
- Never put a ticket key or `#n` after a closing word such as `Closes`, `Fixes` or `Resolves`. That form triggers tracker completion at merge, so the workflow hook refuses it when enabled. The reference explains GitHub issue and branch-name cases.
- Describe behavior. Call out schema, API and migration changes rather than listing files.
- Describe the final state. Keep review rounds, commit SHAs and owner rulings out of headings and body. Link logs and long tables. A local walk log or a table of each run has no link. If the user wants a PR comment, post the record once and link it from Verification.
- Explain internal code and abbreviations in plain words, or omit them.
- Always state rollback. Name the revert, flag or reversible migration that undoes the change.
- Keep Why to one to three short sentences covering the problem, impact and approach. Start with the problem in the words of the owner's request, then the approach. Never start with a list of changed files, functions or entry points.
- In the title, say why the change matters and name a benefit that a user sees. Write `fix(watch): keep watching a PR when GitHub returns a 502`, not `fix(watch): retry the GraphQL read on HTTP 502`.
- Keep only the attribution line of the harness. Add no second line that names a model or a harness.
- Keep What changes to one to three behavior bullets, followed by excluded work. Add a small call tree or screenshot only when prose cannot explain the change.
- Keep Verification to one to three gates or run paths with counts or outcomes. For defects and review findings, show the failing run before the passing run.
- Keep Risk and rollback to one or two sentences. State what can fail, the affected systems, reversibility and the rollback step.

## Write commit messages

- Use `type(scope): imperative summary` with at most 72 characters and no final period. Types are `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci` and `chore`.
- Put the keys of all linked tickets in one trailer, as in `Refs: ABC-123, ABC-124`. Exclude them from the subject.
- Explain the reason, behavior change and rejected alternatives in the body. Do not repeat the subject. Put discovery history, review rounds and earlier attempts in the bodies of the branch commits, not in code comments.
- Keep agent-added trailers such as `Co-Authored-By` and session links.
- For a requested commit, use the existing repo workflow.
- Apply the subject rules to PR titles, because a squash merge uses that title on the main branch.
- Small ordered branch commits are valid. Put a fix and its test or script together so every commit passes its checks.

Follow a repo's commitlint configuration or local commit rules when present.
