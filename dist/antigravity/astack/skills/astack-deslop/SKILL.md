---
name: "astack-deslop"
description: "Clean up a branch diff while preserving the requested behavior and local conventions."
license: "MIT"
metadata:
  astack-version: "0.6.5"
  source: "astack"
---

# Deslop

Follow the repo conventions. For review only, report cleanup candidates without edits.
Read its diff against the base branch.
Change only lines that the branch added or changed.

## Find the base branch

1. Use the branch named in the user's request when present.
2. Otherwise use the remote default. Run `git symbolic-ref --quiet --short refs/remotes/origin/HEAD`. It prints `origin/<name>`. Remove the `origin/` prefix.
3. Otherwise use `main` when `git rev-parse --verify --quiet origin/main` succeeds, then `master`.
4. If no candidate exists, stop and ask which branch to use.

For local work without a remote, compare against the requested local revision.
With a remote, run `git fetch origin <base>`.
A local base branch can be stale.
Read the diff with `git diff origin/<base>...HEAD`.
For uncommitted changes, also read `git diff HEAD`.

## Remove these

- Remove defensive checks and `try`/`catch` blocks that do not fit a trusted code path. Examples are checks for type-guaranteed values and catches that hide errors from callers.
- Remove `any` casts, double casts through `unknown`, and non-null assertions added only to silence the compiler. Fix the type instead.
- Flatten deep nesting where early returns suffice.
- Match the file's code conventions. Remove helpers that duplicate existing ones and unrelated error, naming or import styles.

## Comments

Apply the repo comment rules. For a requested comment audit, see `astack-no-comments`.
Respect existing keep patterns and preserve external constraints.

## Guardrails

- Preserve behavior except for a clear bug fix. Name each bug fix separately in the summary.
- Prefer small, focused edits to broad rewrites.
- Leave lines outside the branch's additions and changes untouched.
- After edits, run the documented typecheck and lint for the touched files.
- Summarize the changes and verification.
