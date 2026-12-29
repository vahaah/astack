# Skill evals

Each case is an ordinary request in a small project.
Agents see `prompt.md` and `seed/`. They never see `hidden/`, which holds the probes and the planted bugs.

## Preregistered design, 2026-12-29

This section was committed before the first scored run of the release after 0.7.0.

Arms:

- `old`: the skills of v0.7.0.
- `new`: the skills of the candidate commit.
- `none`: no plugin.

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

A run that ends early or writes no file scores what its files give. No run is left out.

Keep rule for the `new` text:

1. No case and model pair falls by more than 1 point in its median against `old`.
2. The mean over all runs is not lower than `old` by more than 0.25.
3. The mean is higher than `old` by 0.5 or more, or the skill text is at least 5% shorter.

A text that fails the rule goes back to `old`, or a smaller change runs again as a new experiment.
Four runs show large effects only. A smaller gap than the spread is no finding.

## Run

```sh
bun scripts/skill-eval.ts --arm old=v0.7.0 --arm new=HEAD --arm none --model opus --runs 4 --out evals/skills/results/<name>.json
```

The command uses `claude plugin eval` with your login, and it costs money. It never runs in CI.
