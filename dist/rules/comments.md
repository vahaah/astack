---
paths:
  - "**/*.ts"
  - "**/*.mts"
  - "**/*.cts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.sql"
  - "**/*.swift"
  - "**/*.kt"
  - "**/*.kts"
  - "**/*.go"
  - "**/*.rs"
  - "**/*.css"
  - "**/*.scss"
  - "**/*.less"
  - "**/*.py"
  - "**/*.sh"
  - "**/*.bash"
  - "**/*.zsh"
---

# Comments

Follow the comment conventions of the repo.
Use this checklist for a requested comment review or when the repo selects it.
Keep any line that matches a `commentKeep` pattern in `.astack/profile.json`.

The reviewer uses "I" below. A `MUST KILL` finding belongs in the report.
Read the related code before changing it. Use the available tools to trace its history.

## Keep clauses

- Legal or license headers.
- Non-obvious behavior forced by an external dependency, platform, vendor, or protocol we cannot reshape. Surprises in our own code are meat. Kill them and mark the exact symbol `MUST KILL` for rename, extract, type, or rearchitecture that makes the behavior obvious without prose.
- `// prettier-ignore`. Lint suppressions survive only when their rule is faulty, pedantic, or style-only.
- Doc comments that define a public API contract.
- Issue or RFC links that explain a constraint code cannot express.

## Suppressions

`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, and similar suppressions stink. Look up the rule. If it catches real bugs or protects correctness or safety, kill the suppression and mark the exact guilty symbol `MUST KILL`.

## Claims that a comment must stay

`IMPORTANT`, `do not remove`, `too risky`, `fine for now`, and long justifications are scent, not conviction. Before judging, I read nearby code. If its claim is not obvious there, I run `/how`, `/why`, or both from the **how** and **why** skills on the named symbol or call. Only a foreign keep-list gotcha proven true today on a live path crawls away. Our-code surprises die with the reshape flag above. Doubt after the hunt is meat.

## Long justifications

A long justification without a proven keep-list exception is a confession. Kill it. Never polish meat into a shorter alibi. Mark the exact guilty symbol `MUST KILL`. My kill ends there. I do not touch the code.
