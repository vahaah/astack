# Skill evals

Each case is an ordinary request in a small project.
Agents see `prompt.md` and `seed/`. They never see `hidden/`, which holds the probes and the planted bugs.

## Preregistered design, 2026-12-29, third version

No scored run came before this version. The history matters, so it is here in full.

1. The first version had three drafts. An unscored pilot of `old` on `haiku` gave 9, 10 and 10 of 10, and it opened no skill. The tasks got harder.
2. A second pilot of `old` gave 9 to 10 on four tasks with both models. The version then changed "the skill text" to "the text of the changed skills" in its keep rule. The word counts were known by then, and only the second form passed 5%.
3. A reviewer from another vendor proved that bad work could score 10 and that good work could lose 5 points. The scored run was stopped, and no result of it was read except its cost. The graders, two tasks and the keep rule changed. `refund` is new, after a survey of the code that the owner writes.

This suite can show harm and cost. It cannot prove a gain, because both models solve most tasks with no skill.

Arms:

- `old`: the skills of v0.7.0, with the rule card and the coding rule of v0.7.0 in the system prompt.
- `new`: the same parts of the candidate commit.
- `none`: an empty plugin and no rule.

Models: `opus` and `haiku`. Runs: 3 for each case, arm and model, with a fresh home folder and one commit of history.

Score of one run, from 0 to 10, by code only:

| Part | Points |
|---|---|
| Hidden probes that pass, as a share | 4 |
| Planted bugs that the tests of the agent catch, as a share | 4 |
| The tests of the agent and the type check pass | 1 |
| No new `any`, cast, non-null assertion or suppression against the seed | 1 |

`rename` is the negative control. Its score is 10 times the share of the probes that pass.
It loses 1 point for each new file outside the scaffold. It loses 2 points for more than 14 changed lines, and 5 for a type error or a new escape.

`review` gives 4 points for each of the two real defects with its line and a proof.
It gives 2 more when each blocking claim has a proof and points at a real defect. A claim about the wait after the last call counts as real.
A review that changes the source scores 0.

`register` asks for the new laws registry, which v0.7.0 does not have.
It shows only that an agent can use the registry from the text. Its scores stay out of the keep rule.
It gives 4 points for its probes, and 6 when `astack check laws --block` passes with clean types.

A run that ends early or writes no file scores what its files give. No run is left out.

Keep rule for the `new` text, against `old`:

1. No case and model pair falls by more than 1 point in its median.
2. The mean over all runs is not lower by more than 0.25.
3. The skill text and the always-on text together have fewer words.

A text that fails goes back to `old`, or a smaller change runs again as a new experiment.
When `none` does as well as `new` in every case, the report says so, and the owner decides which skills to cut.
Three runs show large effects only. A gap inside the spread is no finding.

## Second experiment, 2026-12-29

This section was committed before its first run.

The first experiment passed the keep rule, and [its runs](results/2026-12-29-first.json) are here. It also showed a defect of the new text.
In `register`, 5 of 6 agents passed `astack check laws --block`, but 4 of those 5 exported no value with the name `QuotaMonoid`. The example of the skill had taught that form.

The text now asks for one exported value, and the example uses it. The arm `new` runs again in full, with the same cases, models, runs, graders and keep rule.
The arms `old` and `none` did not change, so their runs of the first experiment count.
The text is dropped for the first candidate when it fails the rule.

## Results, 2026-12-29

| Mean of 42 runs with no `register` | `old` | `new` | `none` |
|---|---|---|---|
| [First experiment](results/2026-12-29-first.json) | 9.36 | 9.52 | 9.33 |
| [Second experiment](results/2026-12-29-second.json) | 9.36 | 9.50 | 9.33 |

The final text passes the keep rule. No median falls by more than 1 point, and the text has 80,184 words in place of 82,907.

- No arm shows a real difference in correctness. Each gap is inside the spread of single runs.
- `register` rose from 1 full pass of 6 to 5 of 6 after the change of the example. `old` and `none` cannot pass it.
- In the first experiment, `new` added fewer casts to the legacy code of `refund` than `old`. The second experiment did not repeat that, so it is noise.
- A run with `new` cost 8% more than `old` on `opus` in the second experiment, and 16% more in the first. It opens skills more often.
- `astack:types` opened in 31 of the 96 runs with `new`. `tdd` and `code-review` opened in one run each. The other changed skills opened in none, so these runs show only that the whole set does no harm.
- Each `rename` run in both experiments lost 1 point for the `tsconfig.json` of the task folder. All arms lost it equally. The grader now ignores that file, and the stored results stay as the run wrote them.
- The `review` grader now also asks for the cause at the line. The 24 stored `review` runs get the same scores from it.
- The two experiments cost 34 USD at list price.
- A later review found four defects of the grader. The fixed grader ran again on the 224 stored works of all runs and pilots. Two scores changed by 1 point, one with `old` and one with `new`. No conclusion changes, and the stored results stay as the runs wrote them.

The branch was rewritten once after the runs, before its first push. It renamed the criterion IDs of three record files, and it changed no skill, rule, task or grader.
The commits in the result files are the rewritten ones.

## Situations, 2026-12-29

The tasks above opened few skills, so they could not judge the text of each one. This part opens the file for the agent and asks what it does.

Nine writers made hard situations for all 28 skills, and a second agent answered each one blind and removed the unclear ones.
Each situation has 5 or 6 options, and only the exact set of right options counts. The readers are `haiku` and `sonnet` at low effort, with 2 runs.

The writers also listed each rule that two readers can read in two ways. A resolver and an opponent then settled 143 such points. 130 are fixed, and 8 were choices of the owner. The owner decided one and confirmed the defaults of the other 7.

| Situations | `old` | `new` | `none` |
|---|---|---|---|
| [307 on settled rules](situations/settled-rules.json) | 99.2 | 99.0 | 50.6 |
| [137 on the resolved rules](situations/resolved-rules.json) | 79.4 | 98.9 | |

- An agent that opens the right skill acts right in 99% of the cases. So this change does not restyle the skills.
- The situations on the resolved rules were written from the new text. They show that agents now read each of these rules in one way. They do not show that the new rule is the better choice.
- On the settled rules, two situations fail with `new` because the new rule differs on purpose. The proof contract now names an exception for a fail-closed path. A refresh with changes in the tree now runs in a separate worktree.
- The first version of the fixes scored 98.2 on the settled rules. An audit of 328 deleted sentences then restored 19 rules, and this table holds the final text.
- One situation left the exam because the owner decided against its rule. One key changed because the rule changed back.

These are closed questions with the right file open. They say nothing about whether an agent opens that file.
[Each run](results/2026-12-29-situations.jsonl) is here. `bun evals/language/exam.ts` runs both exams.

## Run

```sh
bun scripts/skill-eval.ts --arm old=v0.7.0 --arm new=HEAD --arm none --model opus --runs 3 --out evals/skills/results/<name>.json
```

The command uses `claude plugin eval` with your login, and it costs money. It never runs in CI.
