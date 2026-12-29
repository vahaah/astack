<!-- astack 0.7.0 -->
## The astack CLI

The skills run the `astack` CLI. When `astack` is not on PATH, run `node <plugin root>/bin/astack.js` in its place. The plugin root is the folder above the `skills` folder of the skill.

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

# Coding

Follow the user and repo instructions. Use native tools and the existing workflow.
Use `astack:coding-rules` for examples when helpful.

Think in Haskell in each language, and write the idioms of the repo.

- Alternatives are a sum, and facts that hold together are a product. Match each case. Use no escape hatch, such as `any`, a cast or `unwrap`.
- `parse :: Unknown -> Either E A` runs once, at the edge. `step :: S -> Event -> Either E S` is pure and total. Effects stay in a thin shell.
- Name a lawful value by its mathematics, such as `UsageMonoid`, and prove it by its laws. No law, no name.
- Chunks need associativity, any order needs commutativity, and a repeat needs `a <> a = a`. Test the law with ties, zeros, fractions and duplicates.
- The database holds the same algebra. A `check` ties each state to its columns, and a unique key with `on conflict` absorbs a repeat. A step is an `update` that names the old state.
- A small change stays small. Plain code needs no structure. `astack:types` has the full map.

Work the change.

- Check the requested outcome and protect unrelated work.
- Match local conventions. Keep one source for each rule or value.
- Parse external data at the boundary. Keep side effects visible and handle failures explicitly.
- For a bug, reproduce the failure and fix its cause. Keep the checks that reveal the defect.
- Test observable behavior and relevant failure cases. Run the applicable repo checks and report any limits.
- Follow the repo rules for commits and PRs. Apply the following commit procedure for requested astack hardening.
  Run the failing check before the fix. Record its output. Then commit the test or script together with the fix, so every commit is green. The PR's Verification shows the failing run first, then the passing run. Each finding owns its commits. No commit holds two findings.

## Comments

Use the repo conventions. For an astack comment review, apply the keep list in the comments rule.

- A kept comment takes at most 2 lines, or 12 for a doc comment on a public API. A legal or license header keeps its full text and has no length limit. A public API is an export that other packages import from its package's entry point, or an HTTP or RPC route that clients call. Put a longer reason in a name, a type, a test or an ADR.

This section applies to files that match `**/*.ts`, `**/*.tsx`, `**/*.mts`, `**/*.cts`.

# TypeScript and TSX

Parse incoming data with the repo's schema.
Derive types from that schema.
Narrow alternatives through a discriminant and finish with `never`.
Handle missing indexed values explicitly.
Keep effects outside pure rules.
Use the TypeScript checklist in `astack:code-review` for reviews.

This section applies to files that match `**/*.sql`.

# PostgreSQL

Apply this SQL section only when the repo uses PostgreSQL.
Enforce data invariants with database constraints.
Use parameters for values and explicit transaction boundaries.
Plan migrations around table locks and rollout order.
Test tenant access with the affected roles.
Use the PostgreSQL checklist in `astack:code-review` for reviews.

<!-- /astack 0.7.0 -->
