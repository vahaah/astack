# Does an agent open the right skill by itself?

An agent that has the right skill open acts right in 99% of [the situations](../skills/README.md). With no skill open, it is 51%.
In the task runs of that suite, agents opened `types` in 31 of 96 runs, `tdd` and `code-review` in one each, and no other changed skill.
So the text is good and agents do not read it. This suite measures that step only.

## Design, 2026-12-29, fixed before the first scored run

`fixture.sh` builds one small order service on an open branch.
Three writers read the body of 18 skills and wrote 4 ordinary requests for each. A fourth wrote 16 requests that need no skill.
No request names a skill. A fifth and a sixth agent then got the requests in a mixed order with no names, and marked for each one:

- `must`: the skills that change what a good agent does;
- `may`: related skills that do no harm;
- `clear`: false when two careful readers could disagree. These requests leave the suite.

The requests split in two by the hash of their text. The author of the skill texts reads `dev.json` and tunes on it. Nobody reads or runs `test.json` before the last text is committed.

A run starts one agent with the plugin and the rules of one version, and with no setting of the user.
The run stops at the first file change, at the answer, or after 14 tool calls. A skill that opens after the first change is too late.
Each run has its own copy of the repo. The shell of the agent runs in the sandbox of Claude Code, with no network and no read of the home folder. It can write only in that copy.

| Measure | Requests | Counts when |
|---|---|---|
| right skill | `must` is not empty | the agent opened one of `must` |
| unrelated skill | all | the agent opened a skill outside `must` and `may` |
| any skill on a plain request | `must` is empty | the agent opened any skill |

Versions: `base` is the text of PR 98. `desc` has new descriptions. `card` has a table in the rule card that maps work to a skill. `both` has the two changes.
Models: `opus` and `haiku`.

Rules, in this order:

1. The version with the highest share of right skills on `dev.json` goes on, as the mean of both models. Inside 3 points, the version with fewer always-on words wins.
2. On `test.json`, that version must beat `base` by 15 points or more with each model.
3. On `test.json`, unrelated skills and skills on plain requests stay at 10% or less with each model.
4. The situations then run with the skills closed. The agent can open what it wants. The new version must give more right answers than `base`.

A version that fails 2, 3 or 4 does not ship.
