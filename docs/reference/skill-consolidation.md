# Skill consolidation requirements

[ADR 0038](../adr/0038-astack-keeps-28-skills-and-catch-up-drops-or-updates-old-work.md) governs the 16 folds, the catch-up skill, the Status part and the model id check.
[The word budget requirements](word-budget.md) still apply to each skill.

## Acceptance criteria

- [criterion:SC-no-stale-name] No tracked Markdown, JSON, TypeScript, allow list, chart, YAML, shell or Python file outside `docs/adr/`, `docs/plans/`, `.astack/proof/`, `upstream/`, `dist/`, `tests/` and `CHANGELOG.md` names a folded skill. The names are `astack:<name>`, `astack-<name>` and `skills/<name>/`.
- [criterion:SC-folded-gone] No skill folder of a folded skill stays under `marketplace/plugins/astack/skills/`.
- [criterion:SC-catch-up] catch-up sets `disable-model-invocation: true` and names "catch up". It reads the own-item login with `gh api user`, updates a pushed branch through `references/refresh.md` and cleans up by recorded handle. It settles only when each close and each comment succeeded. It never merges, rebases or force-pushes. It forbids `--delete-branch` and names no `--force-with-lease`.
- [criterion:SC-status] The read-only part of `mode/references/resume.md` is `## Status`, and it only reads and starts no work.
- [criterion:SC-model-id] `bun run validate` fails on a versioned model id in the Markdown of the plugin, the rules and `templates/`, such as `claude-opus-5-5` or `gpt-6.3-astra`. A family alias or a seat value passes.
- [criterion:SC-code-model] `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb` and `swarm workers` default to `opus` in setup, mode, arena and the plan prototype stage. No skill text gives `sonnet` as their default. setup replaces the old `sonnet` default of an older rule.
- [criterion:SC-doctor-setup] The doctor finding for an old `rules/pstack-models.md` names `astack:setup` and no folded skill.

## Claim boundary

The tests read the text and the tree. They do not prove that a model follows catch-up at run time.
The model id check reads only the Markdown of the plugin, the rules and `templates/`. A model id in a test fixture or in `upstream/` passes.
The use count behind the folds read one machine, and no test repeats it.
