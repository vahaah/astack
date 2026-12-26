# Per-repo overlays

Follow the user and repo instructions first. Repo conventions can replace the examples in this skill.
Look for `AGENTS.md` and other instructions that apply to the edited files.

## What an overlay may declare

| Item | Example | Effect on the rules |
|---|---|---|
| Stricter rules | "No default exports." "Every public function returns a `Result`." | The stricter rule wins. |
| Enforced layers | "Route handlers call services, and services call the data layer. `layers.test.ts` enforces this." | These layers are exempt from "inline one-caller wrappers". Code inside each layer stays thin. |
| Bounded contexts | "`billing` and `accounts` import each other only through their `public` modules." | Same exemption as enforced layers. |
| Gates | "Before a PR, run `bun run lint`, `bun run typecheck`, `bun test` and `bun run docs:check`." | "Done" means these passed. |
| Schema library | "Zod 3. The Zod 4 migration is tracked as its own ticket." | Follow the repo's version. Migrate only the lines you change. |
| Test layout | "Unit tests sit beside the source as `*.test.ts`. End-to-end tests live in `e2e/`." | Put new tests where the repo expects them. |
| Data metadata | "Every column has a `comment on column` that states its purpose." | This is schema data, not a code comment, so the comment rules do not apply. |

## Comment rules

When the repo enables comment checks, compare the configured keep patterns with the repo conventions.
Report a mismatch and its effect. Change `commentKeep` in `.astack/profile.json` only within the task.

## Template

```md
## Coding overlay

This repo follows the astack coding rules. The lines below add to them.

- Layers: <layers>, enforced by `<test file>`.
- Gates before a PR: `<command>`, `<command>`.
- Schema library: <library and major version>.
- Tests: <where unit and end-to-end tests live>.
- <Stricter rule>. Enforced by `<lint rule or test>`.
```
