# Does an agent open the right skill by itself?

An agent that has the right skill open acts right in 99% of [the situations](../skills/README.md). With no skill open, it is 51%.
In 96 task runs of that suite, agents opened `types` 31 times, and `tdd` and `code-review` one time each. They opened no other changed skill.
So the text is good and agents do not read it. This suite measures that step only.

## Design, 2026-12-29, fixed before the first scored run

`fixture.sh` builds one small order service on an open branch.
Writers read the body of 18 skills and wrote 4 ordinary requests for each. They wrote 16 more for four of the skills, and 16 that need no skill.
No request names a skill. Two readers then got the requests in a different order with no names, and each marked for every request:

- `must`: the skills that change what a good agent does;
- `may`: related skills that do no harm;
- `clear`: false when two careful readers could disagree.

A request stays when both call it clear and share a `must` skill, or when both say that it needs none. Of 104 requests, 98 stay.
`must` holds the skills that both named. Each other named skill is in `may`.

The requests split in two by the hash of their text. The author of the skill texts tunes on `dev.json` and does not read `test.json`.
The author saw 15 of the first requests by accident, in a message of the tool. Those are all in `dev.json`, and 16 new ones took their place in `test.json`.
The author wrote the first text of each version before that message.

A run starts one agent with the plugin and the rules of one version, and with no setting of the user.
The run stops at the first file change, at the answer, or after 14 tool calls. A skill that opens after the first change is too late.
Each run has its own copy of the repo. The shell of the agent runs in the sandbox of Claude Code, with no network and no read of the home folder. It can write only in that copy.

| Measure | Requests | Counts when |
|---|---|---|
| right skill | `must` is not empty | the agent opened one of `must` |
| unrelated skill | all | the agent opened a skill outside `must` and `may` |
| any skill on a plain request | `must` is empty | the agent opened any skill |

Versions: `base` is the text of PR 98. `desc` has new descriptions. `card` has a table in the rule card that maps work to a skill. `both` has the two changes.
Models: `opus` and `haiku`. Each request runs once on `dev.json` and 3 times on `test.json`.

Rules, in this order:

1. The version with the highest share of right skills on `dev.json` goes on, as the mean of both models. Inside 3 points, the version with fewer always-on words wins.
2. On `test.json`, that version must beat `base` by 15 points or more with each model.
3. On `test.json`, unrelated skills and skills on plain requests stay at 10% or less with each model.
4. Then 206 of [the situations](../skills/situations) run with the skills closed, and the agent can open what it wants. They are all 186 of the other 17 skills, and 20 of `pr-review-hardening` by hash. The new version must give more right answers than `base`, as the mean of both models.

A version that fails 2, 3 or 4 does not ship.

## Tuning, 2026-12-29

Right skill on `dev.json`, one run for each request, as the mean of both models:

| Version | Right skill | Always-on words above `base` |
|---|---|---|
| `base` | 25.6% | |
| `desc` | 64.1% | 134 |
| `card` | 80.8% | 208 |
| `both` | 85.9% | 342 |
| `lean`, one merged table and shorter descriptions | 92.3% | 245 |
| `final`, the committed text, inside the limits of the repo | 93.6% | 217 |

Rule 1 picked `both`. `lean` is a tuned form of it, and `final` is `lean` after the word cap, the line cap and the STE gate.
No version opened a skill on a plain request.

## Result on the unseen requests, 2026-12-29

43 requests that need a skill and 10 plain ones, with 3 runs each. [Each run](../skills/results/2026-12-29-discovery-strict.jsonl) is here.

| | `base` opus | `final` opus | `base` haiku | `final` haiku |
|---|---|---|---|---|
| Right skill | 33.3% | 95.3% | 2.3% | 79.1% |
| Unrelated skill | 0% | 2.5% | 0% | 0.6% |
| Any skill on a plain request | 0% | 0% | 0% | 0% |

Rules 2 and 3 pass. Two skills stay hard to find: `control-ui` opened in 28% of its runs, and `principles` in 50%.

This is the second run of these requests, on the same text. A review found that the first count was too generous.
It counted a search for the path of a skill, and it did not check that the text loaded. The agents also shared the config folder of the user.
The [first run](../skills/results/2026-12-29-discovery.jsonl) gave `opus` 24.8% and 97.7%, and `haiku` 7.8% and 76.7%. The mean of `final` is 87.2% in both.
The tuning table above uses the first count.

## Result on the situations, 2026-12-29

One run of each situation gave 76.2% right answers with `base` and 79.4% with `final`, as the mean of both models. Rule 4 passes.
The gap is small. `opus` won 6 situations and lost none. `haiku` won 21 and lost 14, and that is inside the noise of single runs.
So two more runs of each situation follow, and this line was committed before them. If `final` is not higher over the 3 runs, it does not ship.

Over the 3 runs, `final` is higher in each one, so it ships.

| Right answers | `base` | `final` | Gain, 95% interval |
|---|---|---|---|
| `opus` | 94.2% | 96.3% | 2.1, from 0.3 to 4.2 |
| `haiku` | 55.5% | 63.3% | 7.8, from 4.0 to 11.5 |
| Mean | 74.8% | 79.8% | 4.9, from 2.9 to 7.0 |

[Each run](../skills/results/2026-12-29-discovery-situations.jsonl) is here. The interval comes from 4,000 samples of the 206 situations.

## Limits

- The situations are closed questions. Agents answer many of them with no skill open, so the gain is smaller than on real requests.
- All requests are about one small TypeScript repo. The writers and the readers of the requests are models.
- Only Claude Code ran. The other clients get the same table, and no run measured them.
- The rule card grows by 183 words and the descriptions by 34. Agents read both in each session.

## Run

```sh
evals/discovery/fixture.sh <empty folder>
bun evals/discovery/run.ts <that folder> <cache> <out.json> 3 haiku,opus base=<checkout> new=<checkout> -- evals/discovery/test.json
```

The agents use your login, and the runs cost money. CI never runs them.
