# Skill eval requirements

[ADR 0046](../adr/0046-skill-text-is-an-algebra-behind-an-eval.md) governs the skill evals and their ledger.

## Acceptance criteria

- [criterion:EVAL-LEDGER] A skill whose text differs from its last ledger entry, or that has no entry, gives one finding. The hash covers each Markdown file of each skill.
- [criterion:EVAL-ENTRY] A scored entry names a result file under `evals/skills/results/`. A mechanical entry names a reason. A missing field stops the parse.
- [criterion:EVAL-AUDIT] A mechanical entry is no eval. The audit lists each skill with no eval or with an eval older than the given days.
- [criterion:EVAL-ADVICE] The plain check exits 0 with findings, and an unknown argument exits 2.

## Claim boundary

The ledger shows that a person ran an eval on this text. It does not judge the eval.
