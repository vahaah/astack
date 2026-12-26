# 0043. Repos select checks and hosts enforce merges

Status: Accepted
Date: 2026-12-26
Ticket: none
Supersedes: 0011 and 0039
Amends: 0004 D3, 0005 D1, 0009 D4, 0010 D4, 0036 D3, 0038 D7 and 0042 D3

## Context

A GitHub merge through MCP failed in a repo with no profile.
The hook tried to infer permission from prompts and restricted the choice of merge tool.
The plugin also activated style and workflow checks in repos that never selected them.

## Decisions

### D1. The agent reads the repo rules and uses the native merge tool

Use the instructions of the task, the applicable `AGENTS.md` files and the target branch profile.
An absent merge section adds no condition. If the agent cannot read a required rule, report the failure.
The host enforces branch protection. No astack hook infers a grant, records one or reads a PR to approve a merge.
An explicit request to stop before the merge still applies.

### D2. The default guards protect work and outbound data

Keep the checks for work loss, shared history, database resets and the outbound deny list.
A repo can enable workflow, STE, type and comment checks separately.

A missing or invalid hook section selects none of those four groups. Validation still reports each invalid field.
The strict preset selects all four. The minimal preset selects workflow checks.
An explicit boolean overrides the preset. CLI and CI checks stay independent.

### D3. Use the workflow that the repo selects

The user can ask for a specific skill without adopting the full workflow.
Agents use the host model unless the user or repo selects another one.
The worker card keeps scope and privacy limits. The task and repo select merge, proof and writing rules.
A review profile can omit the `change-proof` gate.
A repo with a proof gate still needs a current proof for each change.
Apply still checks the gates against required CI jobs.
Other repos can use their own tests, reviews, instructions and tools.
Doctor reports host output styles and absent shared rules as notes. A broken rule link still fails.

## Domain and effects

Terms. Session guard, Hook policy

```domain
context Install
agg HookPolicy @ src/astack/hook-profile.ts: HookPolicy
inv OptIn HookPolicy: A repo with no settings enables no hook group.
step hookPolicy : unknown -> HookPolicy
law DefaultOff OptIn no checks without settings   check: prop hook-policy-opt-in
rung R4
```

## Consequences

Agents can use native pull request tools without a second approval protocol.
A team that needs a mandatory review must configure its host.
A repo that wants the previous quality and workflow checks can select `hooks.profile` of `strict`.

## Alternatives considered

- Keep an optional merge hook. Each host still needs a prompt parser and a second check of branch protection.
- Disable every hook. This removes the protection against a lost edit or a public disclosure.
