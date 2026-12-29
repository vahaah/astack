# Migrate a repo

The owner asks to move a repo to the astack way of work.
Each step is one PR and adds no gate that blocks. The owner can stop after any step.

1. Look first. Count the ADRs, their `### Dn.` headings, the glossary terms and the models. Ask which steps to do. Skip the log for a few short ADRs. It pays when later files change earlier ones.
2. Add the contexts card to the glossary, one context for each area that the docs already name. `astack check-plan --template=domain` prints the grammar.
3. Move the decisions into one log, as `astack:domain-modeling ADR-FORMAT.md` says.
   - Read the code beside each ADR. Where they differ, the code wins.
   - Keep each condition, exception, exact form and order. Also keep what a test or a model does not prove.
   - Split a heading with many rules into entries with the next numbers of that ADR.
   - Run each cited control. The check sees only that it exists.
   - Let a second agent fix lost and changed rules.
   - Write 20 hard situations with answers that the code confirms. Compare fresh agents on the old files and on the log.
   - Only when the log scores as high, point the ADR index and the agent instructions to it. Otherwise keep the files, and add each difference there as a dated note.
4. Register one lawful value that tests already cover. `astack check laws` stays advice.
5. Model a state machine only when its code changes.

With a proof gate, each step needs its own manifest.
Reply with the PRs, both scores and the differences.
