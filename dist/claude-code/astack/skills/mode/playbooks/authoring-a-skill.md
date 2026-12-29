# Authoring or modifying a skill

These rules cover skills, `AGENTS.md`, `CLAUDE.md` and each other text that an agent reads.
Text is the last resort. A type, a check or a script holds a rule better.

For "no prose", run the steps on the whole repo. For one skill, run them on that skill.

1. Inventory. List each file with its bytes. Sort each claim: it restates code or config, a check can enforce it, or it needs judgment.
2. Enforce. Write the check for an enforceable claim, and watch it fail on a real violation. Then delete the claim. Keep an operational or security rule as text until its check exists.
3. Delete each restatement, and each line that a strong model follows with no text.
4. Compress what stays. Use the notation that the model already knows, such as `parse :: Unknown -> Either E A`. One signature or one equation replaces a paragraph. Keep one home for each rule and point to it.
5. Prove it. Run [the eval](eval.md) on each skill whose judgment text changed. A stale fact, a broken link or a cut duplicate needs no eval. Record that reason.
6. Ship or drop. Keep the smaller text when the scores tie. Drop a text that lifts nothing.
7. Validate names, links and frontmatter. For a plugin, run `claude plugin validate <plugin dir> --strict`.

Turn a failure that returns in several runs into a check, never into more text.
For a requested PR, follow `references/create-pr.md`.

## What the text must do

- The description decides if the skill opens at all. Name the user words and the situations. An unopened skill has no effect.
- Put a rule for each task in the always-on file, and only there. Everything else sits behind a pointer that says when to read it.
- End each step with a result that the agent can check.
- State the target, not the ban. Give a needed ban its replacement.
- Leave out what `--help`, `package.json` or the code already says.

A model starts a skill from its description. With `disable-model-invocation: true`, only a person starts it.
Split a skill only when a part needs its own trigger.

## Scheduled audit

Text goes stale when a model or the repo changes. Audit on a schedule and after a model release.

1. List the skills that no session opened, with the native history tools of the host.
2. Run the eval of the largest skills against no skill at all.
3. Propose each cut in one PR with its scorecard.

## Reply

Give the bytes before and after, the claims that became checks, the scorecard, and what you dropped.
