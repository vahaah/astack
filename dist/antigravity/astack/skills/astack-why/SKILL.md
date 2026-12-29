---
name: "astack-why"
description: "Find the reasons behind code in its written record, or recall past work. Use for why questions, design reasons, regressions, postmortems, tradeoffs, data-backed thresholds, recall, or \"what did we do before\". Use how for runtime behavior."
license: "MIT"
metadata:
  astack-version: "0.8.0"
  source: "astack"
  disable-model-invocation: "true"
---

# Why

Answer from the record, not from the code.
Read the commits and PR discussions that added the target and each later change.
Cite what the authors wrote.
Say what the record does not answer.

Prefer native history and PR tools. The GitHub commands below are examples.
Do not write files, commit, or change external state.

## Current PR operations

These rules apply when a task acts on the current branch's PR.
They grant no write authority.
Check the target PR through the host. When the astack CLI is available, use its head check.
Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.

A failure of `gh pr view` is an error, not a missing PR. Print it, and stop.

## 1. Define the target and question

The target can be code, a pattern, a feature, or a named design decision.
The question can concern a reason, tradeoff, edge case, external constraint, unused code, or broad history.

If the target is vague, infer it from the conversation, open files, recent edits, or cursor location.
State that interpretation briefly and proceed.
The user can redirect the scope.

## 2. Collect the code anchor

Collect file paths, line ranges, key symbols, recent commits, PR numbers, and linked ticket IDs.
Use these commands:

- `git blame -L <start>,<end> <file>` for the last changes to the lines.
- `git log --follow -p -- <file>` for patches through renames.
- `git log --oneline -20 -- <file>` for recent commits and PR references.
- `git log -1 --format=%B <commit>` for PR numbers in commit messages.
- `git log -S '<literal>' -- <file>` for the commit that added a value or a name.

Merge subjects can contain PR numbers in the form `(#1234)`.
For a substantive commit, read its PR body and discussion:

`gh pr view <number> --json title,body,author,createdAt,mergedAt,labels,closingIssuesReferences,comments,reviews`

Read historical PR metadata only as evidence for its commit anchor.
If that read fails, report the error.
Mark that metadata unavailable.
Continue with other available evidence.

Do not assume that the latest commit explains the whole design.

## 3. Read the other sources

Read further when the commits and PRs leave the reason open, or when the code looks defensive.
Defensive code includes null checks, retries, timeouts, rate limits, feature flags, egress guards, and OOM handlers.
Its reason often lives in an incident, error, or runtime signal.

Use available, authorized sources relevant to the question.

| Source | Evidence that it can hold | Examples |
|---|---|---|
| Source control | Reasons in commits, PR reviews, comments, and tests | git, `gh` |
| Tickets | Product or business needs behind the work | Linear, Jira, GitHub Issues |
| Documents | Design reasons written before the code | Notion, Confluence, Google Docs |
| Team chat | Discussion that never reached a document | Slack, Discord, Microsoft Teams |
| Observability | Runtime signals behind timeouts, retries, and limits | Datadog, Grafana, Honeycomb |
| Error tracking | Exceptions behind corrective or defensive code | Sentry, Rollbar, Bugsnag |
| Analytics | Usage and experiment data behind thresholds and flags | Databricks, BigQuery, PostHog |

Search by the commit dates, ticket IDs, PR numbers and symbols.

## 4. Weigh the evidence

Code shows behavior, but it does not prove why that behavior exists.
Give each claim one of these tiers.
Match its words to that tier.

1. Direct. One written source, such as a code comment, states the reason. Write "This exists because X", with the citation beside it.
2. Supported. Several indirect items point to one conclusion. Name each item and what it adds.
3. Inferred. Context makes a reading reasonable, but no source supports it. Write "Given A and B, C seems likely".
4. Speculative. Weak evidence fits, and other hypotheses fit equally well. Write "One possibility is X, but we have no direct evidence". Label it as a hypothesis.
5. Unknown. You searched and found no reason. Name the sources, queries, and coverage.

Use a word that asserts intent or success only for a Direct or Supported claim with its citation.
Such words include `because`, `the reason is`, `was designed to`, `fixes`, and `the team decided`.
Qualify an inference with words such as `appears to`, `likely`, `suggests`, or `is consistent with`.
Do not write `obviously`, `clearly`, `of course`, a dismissive `just`, `I think`, or `I believe`.

Obey these rules too:

- Never use code as evidence of its own intent.
- Do not defend a design from its current use. Its first reason can be old or wrong.
- A repeated pattern can come from copied code, not a decision.
- Test a reason that the user suggests as one candidate. Do not accept it by default.
- When two sources disagree, show both, with their citations.
- For each gap, name the question, sources, queries, and result. Never fill a gap with a guess.

## 5. Present

Before you reply, give each claim a citation, or mark it as an inference.
Lead with the best supported explanation and its source.
When two sources disagree on the reason, lead with both and their citations instead. Let the user judge them.
Explain remaining uncertainty and the effect on any proposed change.

## Recall past work

Use this section for "recall", "what did we do before" and a return to recent work.
It rebuilds the work context from chat history, the shared record and live state.
To resume one chat, use the Session pickup playbook of `astack-mode`.
When the user gives a full state capsule with paths, branch and change, use it and skip the search. Still check it against current PRs, branches and tickets.

1. State the time window, topic and workspace before the search. "Recent" means the last 7 days. Never read the transcripts of another project without a request. Never cut "all" to a recent part in silence.
2. Use native history tools for the requested workspace. Keep other projects and private context out of the search.
3. Check relevant sources from section 3 against current PRs, branches and tickets.
4. Summarize decisions, attempted fixes, open work and what changed since the last discussion.

Give each work item the first tag that fits, in the order `[verified, uncommitted]`, reverted, merged, open PR, in flight, planned.
The tags are `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`, `[reverted #N]` and `[planned, not started]`. Link to relevant sources where permitted. Remove private context before public output.
