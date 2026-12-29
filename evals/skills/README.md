# Skill evals

Each case is an ordinary request in a small project.
Agents see `prompt.md` and `seed/`. They never see `hidden/`, which holds the probes and the planted bugs.

## Preregistered design, 2026-12-29

This section was committed before the first scored run of the release after 0.7.0.
An unscored pilot of `old` on `haiku` gave 9, 10 and 10 of 10 on three first drafts, and it opened no skill.
So `rollup` got harder, `stock` replaced a duration parser, and each arm got its always-on rules.
A second pilot of `old` gave 10 on each of `rollup`, `stock`, `delivery` and `average` with `opus`, and 9 to 10 with `haiku`.
So this suite can show harm and cost. It cannot show a gain of correctness over the old text.

Arms:

- `old`: the skills of v0.7.0, with the rule card and the coding rule of v0.7.0 in the system prompt.
- `new`: the same parts of the candidate commit.
- `none`: an empty plugin and no rule.

Models: `opus` and `haiku`. Runs: 4 for each case, arm and model, with a fresh home folder and no history.

Score of one run, from 0 to 10, by code only:

| Part | Points |
|---|---|
| Hidden probes that pass, as a share | 4 |
| Planted bugs that the tests of the agent catch, as a share | 4 |
| The tests of the agent and the type check pass | 1 |
| No `any`, cast or non-null assertion in the source | 1 |

`rename` is the negative control. It has no planted bug.
Its score is 10 times the share of the probes that pass. It loses 1 point for each new file and 2 points for more than 14 changed lines.

`review` has no hidden test. A run gets 4 points for each of the two real defects with a proof, and 2 points when no other claim blocks.
The two defects are the extra attempt of the loop and the key that changes with the clock.

`register` asks for the new laws registry, which v0.7.0 does not have.
It shows only that an agent can use the registry from the text. Its scores stay out of the keep rule.
It gives 4 points for its two probes, and 6 when `astack check laws --block` also passes.

A run that ends early or writes no file scores what its files give. No run is left out.

Keep rule for the `new` text:

1. No case and model pair falls by more than 1 point in its median against `old`.
2. The mean over all runs is not lower than `old` by more than 0.25.
3. The mean is higher than `old` by 0.5 or more, or the text of the changed skills is at least 5% shorter in words.

A text that fails the rule goes back to `old`, or a smaller change runs again as a new experiment.
Four runs show large effects only. A smaller gap than the spread is no finding.

## Run

```sh
bun scripts/skill-eval.ts --arm old=v0.7.0 --arm new=HEAD --arm none --model opus --runs 4 --out evals/skills/results/<name>.json
```

The command uses `claude plugin eval` with your login, and it costs money. It never runs in CI.
