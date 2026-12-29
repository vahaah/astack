# 0038. astack keeps 28 skills, catch-up drops or updates old work, and each model reference runs the newest model

Status: Accepted
Date: 2026-12-19
Ticket: none
Supersedes: none
Amends: 0009 D1, 0009 D2, 0009 D5, 0013 D1, 0024 D2
Amended by: 0043, 0045 and 0046

## Context

astack shipped 43 skills with 104,764 words of skill text.
The owner asked for fewer skills, for the tstack catch-up skill, and for the newest council and sol-loop rules of tstack.
The owner also asked that each skill use the newest model identifiers of Anthropic, OpenAI and Google.

The use count of 2026-12-19 read the history of one machine: 258 Claude and 56 Codex transcripts of 30 days.
It counted Skill calls, `astack skill-path` reads, skill file reads, slash commands and Codex skill mentions, outside the astack repo itself.
22 skills had 0 uses, and 6 more had 1 or 2. The positive control is coding-rules with 66 sessions.
In 60 days, the owner typed "full send", "full stop", "council" and "sol loop" in 0 sessions.

ADR 0013 D1 cuts a part with 0 use and no live dependent, and folds a wrapper skill with at most 3 uses.
Several low-use skills were not wrappers, such as architect, reflect and setup-models. Their homes already routed their work.

tstack added catch-up after the astack pin. It closes the own PRs and issues of old work, or it updates the branch and gives a short summary.
The astack text already used the name "Catch up" for the read-only status reply of ADR 0024 D2.
tstack also cut council and sol-loop, and added test rules, a `council N` target and a stop when review fixes grow the PR.

Skill text named each Claude model by its alias, and the host maps an alias to the newest model of its family.
No skill named an OpenAI or a Google model, and astack had no seat for the Google family.
ADR 0009 D5 said that skill text names no vendor model, but no check enforced it, and `docs/design.md` named Fable 5.1.

## Decisions

### D1. astack keeps 28 skills, and each folded skill lives in the home that routes its work

These 16 skills fold: babysit-pr, file-pr, takeover, modernize, figure-it-out, show-me-your-work, reflect, sharpen, in-your-own-words, benchmark-checklist, recall, architect, swarm, interrogate, setup-models and control-cli.
Each had at most 2 uses in 30 days outside the astack repo, and each home already routed its work.
The home holds each rule of the cut skill that it lacked, and keeps the route words of the cut skill.
deslop, leaving-pr-comments, coding-guide and full-stop stay. Each has more use, or code reads its name.

This decision extends ADR 0013 D1. A skill that is not a wrapper can fold when it has at most 2 uses in 30 days. Its home must already route its work.

### D2. catch-up drops own old work or updates live work, and never merges, rebases a pushed branch or force-pushes

catch-up is the tenth tstack skill. It keeps the tstack name and sets `disable-model-invocation: true`.

The typed "catch up" is the owner's permission to close own PRs and issues, to post one notify comment and to clean up by recorded handle.
An own item has the `gh api user` login as its author. catch-up never closes, edits or pushes to the item of another person.
It updates a pushed branch with a merge, as `references/refresh.md` says. It is no merge grant.

It settles the thread only with a host tool for that action, and only when each close and each comment succeeded.

Drop closes a PR with no local checkout, so it runs no head check. A close changes no code of the PR.
Continue checks out the PR in a new worktree and runs `astack check pr-head` before it acts, as ADR 0025 says.

### D3. The read-only resume part is Status, and "catch up" routes to catch-up

The part of `mode/references/resume.md` that ADR 0024 D2 names Catch up is now Status.
"status", "where are we" and "what waits on me" stay read-only. "catch up" and "catch me up" start catch-up.

### D4. council and sol-loop take the newest tstack rules and stay two skills

Both skills flag a low-value or redundant test, ask for a test only for a named defect and add no test to clear a nit.
Both run `astack check review-growth` after a round of fixes, and ask the owner when the growth stays.
council takes a `council N` target score. Both name a seat model only as the harness or the CLI reports it.

> Amended 2026-12-29: Both skills now stop after 2 rounds unless the owner asks for more, and only a proved finding blocks. [ADR 0046](0046-skill-text-is-an-algebra-behind-an-eval.md) D5 holds this decision.

### D5. The tstack pin stays, and the registry records each adoption commit

`upstream/tstack/` keeps the snapshot of ADR 0009 D1.
`UPSTREAMS.tstack.adoptions` records catch-up, council, sol-loop, full-stop and leaving-pr-comments with the upstream commit of each.

> Amended 2026-12-22: The registry also records babysit-pr at `b4260d8`, full-send at `1a1d7b0` and sol-loop at `1a1d7b0`. It records each adopted path of pstack and mattpocock/skills too.

> Note 2026-12-22: These parts of pstack and tstack stay out. As skills, they are statechart, the formal verification skill makers, ketchup-video, no-prose, reframe and teach. As behavior, they are a sharpen that only returns a prompt, a rebase or force-push default and the deletion of repro tests. The registry can still record a rule that astack took from one of these paths. The next review of the upstream repos starts from these refusals.

> Amended 2026-12-29: The note above keeps the pstack statechart skill out, and its compiler still stays out. `astack statechart` draws a chart from the pinned TLC run with code of astack. [ADR 0045](0045-tlc-gives-the-code-its-step-table.md) D4 holds this decision.

> Amended 2026-12-29: The note also keeps the formal verification skill makers, no-prose and reframe out as skills. They stay out as skills. Their rules now live in `mode/references/formal-subsystem.md`, `mode/playbooks/authoring-a-skill.md` and `plan/references/sharpen.md`. [ADR 0046](0046-skill-text-is-an-algebra-behind-an-eval.md) D2 holds this decision.

### D6. Skill text names a model by its family alias or seat value, and validate fails on a versioned model id

A Claude role names `opus`, `sonnet`, `haiku` or `fable`, and the host runs the newest model of that family.
The `codex` seat runs the Codex default, and setup offers the first model that `codex debug models` lists.
A `gemini` seat runs the Gemini CLI. A reviewer or a judge gets plain `gemini`, because plan mode sends it to the Pro model of the CLI.
setup offers `gemini:<model>` only for a newer Pro generation that the login lists after its login check passes.
`checkModelIds` of `scripts/validate.ts` fails on a versioned model id in the Markdown of the plugin, the rules and the templates.

### D7. The code roles and `swarm workers` default to `opus`

The owner chose `opus` for `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb` and `swarm workers` on 2026-12-19.
Upstream pstack also runs these roles on Opus. Its commit `bf0c7cd` moved them from a Grok model and gives no reason.
In the 30 days of transcripts that we read, only 2 Agent calls used the `sonnet` default. Opus wrote 89% of the subagent output.
A rule from an older setup that holds the old `sonnet` default gets `opus` at the next setup run.
The `# defaults: 1` marker stays, because no release wrote it.

## Domain and effects

Terms. none

```domain
context Install
agg  Snapshot @ src/astack/doctor.ts: Snapshot
inv  DR1 Snapshot: a rule file with the old pstack-models name gets one warn finding that names the live setup skill
step diagnose : Snapshot -> Finding[]
law  L1 DR1 the warn finding of an old model rule names astack:setup and no cut skill   check: prop doctor-model-rule-name
rung R4
```

## Consequences

- Easier: the skill list holds 28 entry points, and each rule of a folded skill has one home.
- Easier: catch-up closes or updates old work in one request, with the astack gates.
- Easier: no skill text goes stale at a model release, and a pinned id fails validate.
- Harder: a person who types a folded command, such as `/astack:architect`, finds no skill. The route words still reach the home.
- Harder: the use count read one machine. A folded skill can have use on another machine, and only its entry point goes.
- Harder: at API prices, a code subagent on `opus` costs 2 times more for each token than on `sonnet`. An owner who wants the lower cost sets these roles to `sonnet` with `/astack:setup models`.

## Alternatives considered

- Keep each skill until a person asks to cut it. Rejected because the owner asked for fewer skills, and 22 skills had no use.
- Merge sol-loop into council. Rejected because the owner named both commands.
- Fold catch-up into modernize. Rejected because modernize is a skill that the model can start, and it rebases.
- Extend the read-only resume reply with the Drop steps. Rejected because ADR 0024 D2 keeps a status ask read-only.
- Pin the newest model ids in skill text, as upstream pstack does. Rejected because each model release then makes the text wrong.
- Keep `sonnet` for the code roles. The owner rejected it, because the default saved little in use and gave hard work to the weaker model.
- Run the code roles on the parent model with `inherit-parent`. The owner rejected it and chose `opus` also for a session on another model.
