# Skill eval requirements

[ADR 0046](../adr/0046-skill-text-is-an-algebra-behind-an-eval.md) governs the skill evals and their ledger.

## Acceptance criteria

- [criterion:EVAL-LEDGER] A skill whose text differs from its last ledger entry, or that has no entry, gives one finding. The hash covers each Markdown file of each skill.
- [criterion:EVAL-ENTRY] A scored entry names a result file under `evals/skills/results/`. A mechanical entry names a reason. A missing field stops the parse.
- [criterion:EVAL-AUDIT] A mechanical entry is no eval. The audit lists each skill with no eval or with an eval older than the given days.
- [criterion:EVAL-ADVICE] The plain check exits 0 with findings, and an unknown argument exits 2.
- [criterion:EVAL-GRADER] The grader gives 10 to good work in a test file and in a spec file, in TypeScript and in JavaScript. Work with no required module gets a grade and stops no run. A run with no trace gives a row with its error. Text that the work prints changes no count. A test file earns points only when a test in it runs, and a planted bug that cannot load is not caught. Tests with no law, a new escape, an extra file, a vague review claim and a review that edits the source lose points.
- [criterion:EVAL-DISCOVERY] The runner in `evals/discovery/` counts a skill as opened only after its text loaded, before the first change. A search, a path or a failed load does not count. Each run has its own config folder and its own copy of the repo. A change of the repo or of the skill text starts the agent again.

## Claim boundary

The ledger shows that a person ran an eval on this text. It does not judge the eval.
