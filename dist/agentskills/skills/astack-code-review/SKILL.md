---
name: "astack-code-review"
description: "Review a branch, PR or local changes for defects, repo conventions and requested behavior."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Code review

Keep the review read-only unless the user explicitly asks for edits.
Never merge or publish a review from a review-only request. Prefer native tools and repo conventions.
Check the code against both the repo standards and the requested behavior.
Work directly unless the user or repo requests separate reviewers and the host permits them.

## Process

### 1. Pin the fixed point

Use the commit, branch or tag that the user named.
Otherwise use the PR base or the relevant target branch. Name your choice.

The diff is `git diff $(git merge-base <fixed-point> HEAD)` plus the untracked files from `git ls-files --others --exclude-standard :/`.
Also capture `git log <fixed-point>..HEAD --oneline`.

Uncommitted work is part of the review.
Name uncommitted edits that look unrelated in the final report.
Before you start reviewers, confirm the ref with `git merge-base <fixed-point> HEAD`.
Stop here when it fails, or when the diff is empty and no untracked file exists.

### 2. Identify the spec source

Start with the user request. Read any linked issue, specification, examples or acceptance tests.
If the intent remains unclear, report the gap and distinguish it from a defect.
A review needs no tracker setup.

### 3. Identify the standards sources

Use the repo instructions, contribution guide and scoped rules that apply to the changed files.
Check comment policies in scope. Use `astack-coding-rules` for examples if appropriate.

Name a design smell only as a note. A documented repo standard overrides it, and tooling owns what it already checks.

### 4. Check both axes

For Standards, cite the documented rule and affected location. Separate design judgments from violations.
For Spec, trace each changed path to the requirement. Check error cases, callers and missing behavior.
Use the same diff and scope for both.
Look first where laws hide defects:

- a merge, a rollup or a retry
- a parser or a cache
- a state change
- a money or time value

### 5. Prove each finding

A finding blocks only with a live reproduction, or with a failure of a deterministic check.
Run the smallest command that shows the defect on this diff, and keep the command and its output.
With no such proof, it is a note. Leave out what you could not run and could not trace.
Two rounds are the limit: one review, and one check of the fixes. A new idea in round two is a follow-up.

### 6. Report

Lead with proved findings in severity order. Give the location, trigger, observed consequence and relevant requirement.
Distinguish Standards from Spec. State any missing coverage or evidence.
If you find no defects, say so and identify remaining risks.

## Scoped checklists

Use [the TypeScript checklist](references/typescript.md) for TypeScript and TSX changes.
Use [the PostgreSQL checklist](references/postgres.md) for SQL in a PostgreSQL repo.

The optional `typescript-reviewer` and `postgres-reviewer` agents use those same checklists.
They inherit the selected model and have only Read, Grep, and Glob tools.
Give each a base, head, and scope.
The parent runs requested executable checks and reports coverage limits.
Keep the existing reviewer selection unless the owner or repo profile selects an extra reviewer.
