# 0046. Skill text is an algebra behind an eval, and checks replace the rest

Status: Accepted
Date: 2026-12-29
Ticket: none
Supersedes: none
Amends: 0013 D2, 0038 D4, 0038 D5

## Context

The skills held 82,378 words, and the total had no room left.
The TypeScript guide existed three times, and the principle index existed three times.
The owner wants less text, one way of thought for each language, and mathematics as the short form of a rule.
The owner also wants each skill edit to pass a blinded eval, and no new stop for a pull request now.

pstack published `/no-prose` on 2026-12-04, and its author reported on 2026-12-29 that each skill edit of a private project passes a blinded A/B eval.
The playbook of pstack itself exempts a mechanical fix, and a post of 2026-11-27 exempts a stale fact.

PR #90 cut four rules with real effect. They are the isolation check of an eval, the owner gates, the positive control and the separate verifier.
`playbooks/fork-sync.md` still promised that verifier.

Two judges from other vendors read the brief and the repo with no view of each other. Both asked for no new skill, for cuts before additions, and for an arm with no text.

## Decisions

### D1. The design skills share one core in Haskell notation

`astack:types` holds the core: `parse`, `step`, `run`, `>=>` and `traverse`, with one table for TypeScript, Python, Rust, Go and Swift.
The other design skills use the same notation and point there.
A count over the repos of the owner shows TypeScript, SQL and Swift as the main languages.
So `references/languages.md` maps the same core to Postgres and Kotlin too.
One question picks a structure: what does the caller do with the value?
The equations stay in `astack check laws --structures`, so no skill repeats them.
A bound stays beside the ideology: a small change stays small.

### D2. Three questions settle a decision, and no new skill holds them

`astack:principles` asks for principles, then goals, then evidence, and names the file of each.
The goals live in the plan and the programme index. The evidence steps live in `plan/references/sharpen.md`.
astack keeps 28 skills. `/reframe`, `/correct`, `/no-prose` and the makers of formal checks are parts of existing files.

### D3. A text that people judge passes a frozen eval

`playbooks/authoring-a-skill.md` gives one path: inventory, enforce, delete, compress, prove, then ship or drop.
`playbooks/eval.md` fixes the arms, the score and the keep rule before the first scored run. One arm has no text.
A stale fact, a broken link and a cut duplicate need no eval, and the ledger holds the reason.

### D4. The ledger names each skill whose text changed after its last entry

`evals/skills/ledger.json` holds the hash of the text, the verdict and the result file.
`bun scripts/check-skill-evals.ts` gives advice and exits 0. `--block` makes it exit 1.
`--older-than <days>` lists the skills that are due for an audit. No eval runs in CI, because it costs money and needs a login.

### D5. A review finding blocks only with a proof

A finding blocks with a live reproduction or a failed check. Each other finding is a note.
`astack:code-review`, `astack:council` and `astack:sol-loop` stop after 2 rounds, and the owner can ask for more.
A repo rule in a hardening profile keeps its own bounds.

### D6. A correction ends in a check

The Correct part of `playbooks/reflect.md` reads commits, reverts and reviews. It fixes each class at the highest level that works.
The order is architecture, type, lint, test, then text. The new check must fail on the old mistake.

### D7. Two always-on rules return, and gardening is opt-in

The rule card stops for the user before an account, a secret, a purchase, a production write or a client message.
`rules/coding.md` holds the ideology in five lines, because an agent often opens no skill.
`docs/runbooks/gardening.md` describes a weekly run of one class and one PR. Nothing in astack starts it.

### D8. A cap rises only for text that moves in, and the total falls

Seven caps rise in this change, and the total falls from 82,378 to 79,462 words.

## Domain and effects

Terms. Skill word budget, Skill eval ledger, Law instance

None. The ledger is a script of this repo with one list, and it adds no aggregate of the product.

## Experiment

[The design](../../evals/skills/README.md) was final before the first scored run.
The final text passed the keep rule: a mean of 9.50 with the new text, 9.36 with the old text and 9.33 with no text.
These gaps are inside the spread of single runs, so no text made the agents more correct on these tasks.
A first experiment found that the example of the laws reference taught agents to register a name that no module exports. The second one ran after the fix, and 5 of 6 agents then passed that task, from 1 of 6.
The first experiment also showed fewer casts in legacy code. The second did not repeat it, so this record claims no such gain.

## Consequences

- Easier: a Python or Go agent gets the same rules as a TypeScript agent.
- Easier: each skill edit shows whether anyone tested it.
- Harder: one arm of the eval costs about 9 USD on two models.
- Open: agents opened only `astack:types` often enough to judge it. The other twelve changed skills have no ledger entry, because these runs show only that the whole set does no harm.
- Risk: the tasks are small, and both models solve them with no skill. The suite finds harm and cost, and it cannot show a gain of correctness.
- Risk: an agent often opens no skill, so a rule that must hold belongs in a check.

## Alternatives considered

- Three new skills for principles, goals and research. Rejected because their homes exist and the skill count has a cost on each turn.
- An eval that blocks each PR now. The owner rejected it, and one flag turns it on later.
- One long guide for each language. Rejected because the native tools own most of those rules.
- The equations in the skills. Rejected because the CLI prints them from the code that checks them.
- Keep the old text because the scores tie. Rejected because the shorter text costs less on each read.
