# Language experiment

The owner wants agents to use mathematics, algebra and formal notation as their main language, and STE for people.
This experiment decides whether the notation replaces prose between agents. The rules here were fixed before the first scored run.

## Question

Does an agent that reads or writes the [astack language](../../marketplace/plugins/astack/skills/mode/references/language.md) do its work as well as with prose, with fewer tokens?

## Parts

| Part | Channel | Prose arm | Notation arm | Score |
|---|---|---|---|---|
| K | Decisions | The 45 ADR files | `docs/adr/DECISIONS.md` | 60 closed questions |
| W | Briefs | A brief of 200 to 350 words | The same brief, translated by a model that never sees the tests | Hidden tests of 6 functions |
| H | Handoffs | A handoff that a model writes in STE | A handoff that a model writes in the notation | 60 closed questions to a second model |

Part K also has an arm with no text, which shows how many answers a model can guess.

Two models from other vendors wrote each question, brief, test and record from the old prose. They did not see the notation.
The translator and the senders are `opus`. The readers are `haiku`, `sonnet` and `opus` in K, and `haiku` and `sonnet` in W and H. Each cell has 3 runs.

## Keep rule

Each channel moves to the notation only when all three hold:

1. The mean score is at most 2 points of 100 under prose.
2. No model falls by more than 5 points.
3. The text has at most 75% of the tokens of the prose text.

A channel that fails keeps prose.

## Second experiment

These lines were written after the first results of the `astra` tasks and before any run of the arms below.

In the first runs, both forms gave 100% of the answers. The notation brief had 50% more tokens than the prose, and the handoff had 4% fewer.
The briefs held alignment spaces, a second signature and comments that repeat their line.

The second experiment adds two arms:

- `hybrid` in W and H uses [the second guide](guide-2.md). Each line takes the shorter form: notation or one STE sentence. The keep rule stays the same.
- `ste` in K holds the entries of the decision log as compact STE. A model translates them, and it never sees the questions. This arm shows whether the notation or the cut gives the saving.

## Third experiment

These lines were written before the hard tasks existed and before any run of part C.

In W and H each arm gave 100% of the answers, so these parts cannot show a difference in quality. The owner then ruled that the quality of the outcome decides first and the length second.

Part C sends 4 hard tasks through a chain. Each request has 22 to 30 interacting rules, and another vendor wrote it with 40 to 50 hidden tests.

1. `opus` reads the owner request and writes a brief in the form of the arm.
2. A worker sees only the brief. It builds the first half and writes a handoff in the form of the arm.
3. A second worker sees only that module and that handoff. It finishes the module, and the hidden tests score it.

The arms are `prose`, `notation` and `hybrid`. The arm `direct` gives the whole request to one worker and shows the loss of the chain.
The workers are `haiku` and `sonnet` at low effort, with 5 runs for each cell.

The rule for messages between agents, in this order:

1. A form fails when its mean chain score is more than 1 point under prose, or when one model falls by more than 3 points.
2. Among the forms that pass, the best mean wins. A lead under 1 point counts as a tie.
3. In a tie, the form with more notation wins when its messages have no more tokens than prose.

The report gives the interval of each difference from paired runs. A difference inside the noise is reported as no difference.

## Results, 2026-12-29

[Each run](results/2026-12-29.json) is here: its part, item, arm, model, score and token count.

| Part | Arm | Score | `haiku` | `sonnet` | Text tokens |
|---|---|---|---|---|---|
| K, decisions | `prose`, 45 files | 100 | 100 | 100 | 110,166 |
| | `ste` | 100 | 100 | 100 | 60,827 |
| | `notation` | 100 | 100 | 100 | 47,398 |
| | `none` | 82.8 | 66.1 | 90.6 | 0 |
| W, briefs | `prose` | 98.4 | 96.9 | 100 | 738 |
| | `notation` | 100 | 100 | 100 | 954 |
| | `hybrid` | 100 | 100 | 100 | 703 |
| H, handoffs | `prose` | 100 | 100 | 100 | 995 |
| | `notation` | 99.7 | 99.4 | 100 | 908 |
| | `hybrid` | 100 | 100 | 100 | 853 |
| C, chain | `direct` | 99.6 | 99.2 | 100 | 0 |
| | `prose` | 97.8 | 95.6 | 100 | 3,556 |
| | `notation` | 95.4 | 90.9 | 99.9 | 5,035 |
| | `hybrid` | 100 | 100 | 100 | 2,483 |

- `hybrid` wins the chain. It is the only arm where all 40 runs pass each hidden test, and it has 30% fewer tokens than prose.
- The lead of `hybrid` over prose is 2.2 points, with a 95% interval from 0.05 to 5.0. It comes from `haiku` only. `sonnet` solved almost all runs in each arm.
- Pure notation fails the rule. It is 2.4 points under prose, and `haiku` is 4.7 points under. That interval holds zero, but the length alone also speaks against it.
- For decisions, the notation is 57% shorter than the old files and 22% shorter than the same rules in STE. All arms gave 100% there, so part K shows no loss and cannot show a gain.
- `opus` answered 92% of part K with no text, so the closed questions were easy to guess.

All briefs came from `opus`, and all tasks were pure functions. The results say nothing about a brief that a small model writes, or about work in a large repo.

## Exams on the decision log

Part K was too easy: each text gave 100%. So two outside models wrote 108 hard situations from the old ADR files and the code. They did not see the log.
Each situation has 5 or 6 options, and only the exact set of right options counts. The readers are `haiku` and `sonnet` at low effort, with 3 runs.

The rule from before the scores: the log replaces the old files only when its score is at least as high.

| Text | Tokens | [Exam 1](decisions/exam-1.json), 48 | [Exam 2](decisions/exam-2.json), 60 |
|---|---|---|---|
| The 45 old files | 110,166 | 92.0 | 97.8 |
| Pure notation, at most 90 words for each claim | 47,398 | 85.1 | 90.3 |
| Mixed form, at most 90 words | 49,217 | 86.5 | 90.3 |
| Mixed form with the lost facts, first version | 84,174 | 92.0 | 88.3 |
| Mixed form with the lost facts, the shipped log | 84,320 | 94.8 | 90.3 |
| No text | 0 | 44.8 | 47.5 |

These are the scores under the keys of the writers. They speak against the log in exam 2.

The author of the log ordered a check of the keys only after the log had lost exam 2. Read the next table with that in mind.
Two judges decided each option of both exams from the code. They did not see the keys, the answers or the scores.
The rule for the new key was fixed before their results: a situation counts only when both judges agree on each option.
That kept 93 of 108 situations and changed 2 keys.
In one, a later change had removed the rule of the old file. In the other, the old file says that piped text always denies, and the code can read a static `echo`.

| Text | 93 situations | `haiku` | `sonnet` |
|---|---|---|---|
| The 45 old files | 93.0 | 93.5 | 92.5 |
| The log, first version | 93.5 | 90.0 | 97.1 |
| The shipped log | 95.5 | 92.1 | 98.9 |

The difference between the shipped log and the old files is 2.5 points, with a 95% interval from -1.6 to 7.3. So the log is as good as the files, and nothing here shows that it is better.

- The short versions lost facts, and the word cap caused it. The cap is now 160 words for a claim.
- In each of the 15 dropped situations, at least one judge called an option unclear. The first version of the log did worse than the files on them, 80.0 against 96.7 under the keys of the writers.
- The shipped version closes two gaps that the first scores showed. The author read these situations before that edit, so its score shows only that nothing broke.
- `haiku` is slightly worse with the log than with the files.

## Whole log or sections

An agent can save tokens when it reads only the sections of its contexts. [This test](results/2026-12-29-sections.jsonl) let the agent choose them from the contexts card, on 46 random situations.

| Reading | Score | `haiku` | `sonnet` | Tokens |
|---|---|---|---|---|
| The whole log | 91.3 | 87.0 | 95.7 | 85,727 |
| `Repo` and the chosen sections | 79.3 | 67.4 | 91.3 | 38,172 |

The choice cost 12 points, with a 95% interval from 4.3 to 19.6. In 11 of the 12 new failures, the agent had not chosen a section that it needed. So agents read the whole log.

## Trial of a migration

Fresh agents followed a draft of the playbook `migrate-repo.md` on a copy of another repo. It has 6 short ADRs, and no later file changes an earlier one.
One agent wrote 24 hard situations from the old files and the code. The agents that wrote the log did not see them. The readers and the runs are the same as above.

| Text | Score | `haiku` | `sonnet` | Tokens |
|---|---|---|---|---|
| The 6 old files | 97.9 | 95.8 | 100 | 12,587 |
| The log of the first draft | 93.8 | 91.7 | 95.8 | 9,603 |
| The log of the next draft | 94.4 | 88.9 | 100 | 11,870 |
| No text | 45.1 | 9.7 | 80.6 | 0 |

- A log does not pay for a few short ADRs. It has no better score and saves 6% of the tokens. The playbook now skips it there.
- The first log lost what a proof does not show, such as a model with no clock. The next draft names this.
- The author read the failed situations before the next draft, and the agents that followed it did not.
- This is one repo with one exam. The situations stay out of this repo, because they describe that one.

`bun evals/language/exam.ts` runs an exam on any folder that holds the text as `log.md`.
