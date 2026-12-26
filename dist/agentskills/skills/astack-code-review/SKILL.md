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

Use the design smells from chapter 3 of Fowler's *Refactoring* to identify risks.
Two limits apply:

- A documented repo standard overrides the baseline. Suppress a smell when the repo endorses that pattern.
- A smell is a labeled judgment, such as "possible Feature Envy". It is never a hard violation. Skip anything that tooling already enforces.

Use these definitions and fixes against the diff:

| Smell | Meaning | Possible fix |
|---|---|---|
| Mysterious Name | A name does not show what the function, variable or type does or holds | Rename it. If no accurate name fits, reconsider the design |
| Duplicated Code | The same logic shape occurs in several changed hunks or files | Extract the shared shape and use it from both |
| Feature Envy | A method uses another object's data more than its own | Move it to the data it uses |
| Data Clumps | The same fields or parameters repeatedly travel together | Group them in a type |
| Primitive Obsession | A primitive or string represents a domain concept that needs a type | Give the concept a small type |
| Repeated Switches | The same `switch` or `if` sequence repeats for one type | Use polymorphism or one shared map |
| Shotgun Surgery | One logical change needs scattered edits | Group code that changes together in one module |
| Divergent Change | One module changes for several unrelated reasons | Split it so each module has one reason to change |
| Speculative Generality | New abstractions, parameters or hooks serve no current specification need | Delete them and inline until a real need exists |
| Message Chains | A caller depends on long navigation such as `a.b().c().d()` | Hide that navigation behind a method on the first object |
| Middle Man | A class or function mainly forwards calls | Remove it and call the target directly |
| Refused Bequest | An inheritor ignores or overrides most inherited behavior | Replace inheritance with composition |

### 4. Check both axes

For Standards, cite the documented rule and affected location. Separate design judgments from violations.
For Spec, trace each changed path to the requirement. Check error cases, callers and missing behavior.
Use the same diff and scope for both. Verify each suspected defect with a concrete trigger and consequence.

### 5. Report

Lead with verified findings in severity order. Give the location, trigger, observed consequence and relevant requirement.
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
