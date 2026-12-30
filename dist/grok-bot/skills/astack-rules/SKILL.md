---
name: "astack-rules"
description: "Use for the astack workflow when the user or repo selects it. Follow the repo rules for plans, code, tickets, PRs and replies."
metadata:
  astack-version: "0.9.0"
  astack-skills: "astack-arena,astack-catch-up,astack-code-review,astack-codebase-design,astack-coding-guide,astack-coding-rules,astack-control-ui,astack-council,astack-deslop,astack-diagnosing-bugs,astack-domain-modeling,astack-full-send,astack-full-stop,astack-grilling,astack-how,astack-leaving-pr-comments,astack-mode,astack-no-comments,astack-plan,astack-pr-review-hardening,astack-principles,astack-rules,astack-setup,astack-sol-loop,astack-sync,astack-tdd,astack-types,astack-why,astack-write-docs,astack-write-ticket"
---

# astack rules

## astack

Follow the user and repo instructions first. Prefer native tools and the existing workflow.
Installation alone adds no planning, review, ticket, proof or reply requirements.

### Open the skill before the work

Open each skill whose row fits, before the first edit. When nothing changes, open it before the answer. A skill holds rules that this card does not. A plain question, a command, a rename or a one-line edit needs none.

| Work or owner words | Open |
|---|---|
| A wrong value, an error, a red or flaky test, "diagnose" | `astack-diagnosing-bugs`. Reproduce the failure before a fix |
| New behavior, a fix, a test | `astack-tdd` |
| A type, a status, a parser, a webhook body, a merge, a retry | `astack-types` |
| A worker, a loop, a timeout, an outside call | `astack-coding-rules` |
| An interface, a split or join of modules, "design this" | `astack-codebase-design` |
| "review", a look at a branch, a PR or a file | `astack-code-review`. With fixes until it is clean, or "harden": `astack-pr-review-hardening` |
| A cleanup of a branch, or of its comments | `astack-deslop`, `astack-no-comments` |
| A README, a runbook, a PR body, a commit message | `astack-write-docs` |
| An issue, or a reply in a PR | `astack-write-ticket`, `astack-leaving-pr-comments` |
| A domain term or a decision record | `astack-domain-modeling` |
| A page, an app, a CLI or a terminal UI to drive | `astack-control-ui` |
| `/plan`, "what is your approach" | Use the host plan mode. For an approach or an astack plan, `astack-plan` |
| "grill me", or a choice between designs | `astack-grilling`, `astack-principles` |
| "resume", "status", "what waits on me" | `references/resume.md`. Use the Status part for status. It only reads and starts no work |
| "create pr", "update from main", "babysit" | `references/create-pr.md`, `references/refresh.md` or `playbooks/babysit.md` in `astack-mode` |
| "merge", "release" | `playbooks/shipping.md` in `astack-mode`. Read `AGENTS.md` and explicit merge settings on the PR base branch |
| "full stop", "review only" | Never merge. Respect a request to pause immediately |

For other requests, read `astack-mode` by path when helpful. Open references relative to the skill directory.
When available, `astack skill-path astack:<name>` locates a skill.

### Repo choices

- Keep work loss and leak protection by default. The host enforces branch protection.
- In `.astack/profile.json`, `hooks.profile` selects `strict` for all checks or `minimal` for workflow checks. `hooks.ste`, `hooks.types`, `hooks.comments` and `hooks.workflow` override it.
- Run the repo checks that apply. Use ChangeProof or STE only when the user or repo requires it.
- Keep edits and external actions within the request. Protect private data and unrelated changes.
- Stop for the user before an account, a secret, a purchase, a production data write or a client message.
- Fix a skill or rule in astack, never in a project copy or an installed copy.

## Coding

Follow the user and repo instructions. Use native tools and the existing workflow.
Use `astack-coding-rules` for examples when helpful.

Think in Haskell in each language, and write the idioms of the repo.

- Alternatives are a sum, and facts that hold together are a product. Match each case. Use no escape hatch, such as `any`, a cast or `unwrap`.
- `parse :: Unknown -> Either E A` runs once, at the edge. `step :: S -> Event -> Either E S` is pure and total. Effects stay in a thin shell.
- Name a lawful value by its mathematics, such as `UsageMonoid`, and prove it by its laws. No law, no name.
- Chunks need associativity, any order needs commutativity, and a repeat needs `a <> a = a`. Test the law with ties, zeros, fractions and duplicates.
- The database holds the same algebra. A `check` ties each state to its columns, and a unique key with `on conflict` absorbs a repeat. A step is an `update` that names the old state.
- A small change stays small. Plain code needs no structure. `astack-types` has the full map.

Work the change.

- Check the requested outcome and protect unrelated work.
- Match local conventions. Keep one source for each rule or value.
- Parse external data at the boundary. Keep side effects visible and handle failures explicitly.
- For a bug, reproduce the failure and fix its cause. Keep the checks that reveal the defect.
- Test observable behavior and relevant failure cases. Run the applicable repo checks and report any limits.
- Follow the repo rules for commits and PRs. Apply the following commit procedure for requested astack hardening.
  Run the failing check before the fix. Record its output. Then commit the test or script together with the fix, so every commit is green. The PR's Verification shows the failing run first, then the passing run. Each finding owns its commits. No commit holds two findings.

### Comments

Use the repo conventions. For an astack comment review, apply the keep list in the comments rule.

- A kept comment takes at most 2 lines, or 12 for a doc comment on a public API. A legal or license header keeps its full text and has no length limit. A public API is an export that other packages import from its package's entry point, or an HTTP or RPC route that clients call. Put a longer reason in a name, a type, a test or an ADR.

This section applies to files that match `**/*.ts`, `**/*.mts`, `**/*.cts`, `**/*.tsx`, `**/*.js`, `**/*.jsx`, `**/*.mjs`, `**/*.cjs`, `**/*.sql`, `**/*.swift`, `**/*.kt`, `**/*.kts`, `**/*.go`, `**/*.rs`, `**/*.css`, `**/*.scss`, `**/*.less`, `**/*.py`, `**/*.sh`, `**/*.bash`, `**/*.zsh`.

## Comments

Follow the comment conventions of the repo.
Use this checklist for a requested comment review or when the repo selects it.
Keep any line that matches a `commentKeep` pattern in `.astack/profile.json`.

The reviewer uses "I" below. A `MUST KILL` finding belongs in the report.
Read the related code before changing it. Use the available tools to trace its history.

### Keep clauses

- Legal or license headers.
- Non-obvious behavior forced by an external dependency, platform, vendor, or protocol we cannot reshape. Surprises in our own code are meat. Kill them and mark the exact symbol `MUST KILL` for rename, extract, type, or rearchitecture that makes the behavior obvious without prose.
- `// prettier-ignore`. Lint suppressions survive only when their rule is faulty, pedantic, or style-only.
- Doc comments that define a public API contract.
- Issue or RFC links that explain a constraint code cannot express.

### Suppressions

`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, and similar suppressions stink. Look up the rule. If it catches real bugs or protects correctness or safety, kill the suppression and mark the exact guilty symbol `MUST KILL`.

### Claims that a comment must stay

`IMPORTANT`, `do not remove`, `too risky`, `fine for now`, and long justifications are scent, not conviction. Before judging, I read nearby code. If its claim is not obvious there, I run `/how`, `/why`, or both from the **how** and **why** skills on the named symbol or call. Only a foreign keep-list gotcha proven true today on a live path crawls away. Our-code surprises die with the reshape flag above. Doubt after the hunt is meat.

### Long justifications

A long justification without a proven keep-list exception is a confession. Kill it. Never polish meat into a shorter alibi. Mark the exact guilty symbol `MUST KILL`. My kill ends there. I do not touch the code.

This section applies to files that match `**/*.ts`, `**/*.tsx`, `**/*.mts`, `**/*.cts`.

## TypeScript and TSX

Parse incoming data with the repo's schema.
Derive types from that schema.
Narrow alternatives through a discriminant and finish with `never`.
Handle missing indexed values explicitly.
Keep effects outside pure rules.
Use the TypeScript checklist in `astack-code-review` for reviews.

This section applies to files that match `**/*.sql`.

## PostgreSQL

Apply this SQL section only when the repo uses PostgreSQL.
Enforce data invariants with database constraints.
Use parameters for values and explicit transaction boundaries.
Plan migrations around table locks and rollout order.
Test tenant access with the affected roles.
Use the PostgreSQL checklist in `astack-code-review` for reviews.
