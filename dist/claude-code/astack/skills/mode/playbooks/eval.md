# Eval

Prove that a text changes what an agent does. You own the design, the blinding and the verdict.

## Design, fixed before the first scored run

1. Write down the arms, the tasks, the score, the exclusion rule and the keep rule. Commit them. When the rule changes later, say what you knew by then.
   Arms: the old text, the new text, and no text. For a new check, add an arm with the check and no text, or the text gets the credit of the check.
2. Pick 2 or more real tasks that the text should change, and one that it must not change.
3. Score by code: hidden tests, planted bugs that the tests of the agent catch, types, and unwanted files. Test the grader on good work in two styles and on bad work that looks good.
4. Pilot the old arm once, unscored. Replace a task that is too easy or too hard to show a difference. Then freeze the design.

## Blinding

- Write the prompt as a user would. Name no skill, and ask for no list of skills or principles.
- Keep `eval`, `judge`, `score`, `rubric`, `benchmark`, `candidate` and `arena` out of each folder, file and prompt that the agent sees.
- Give each run a fresh home, a fresh folder and one commit of history.
- When only a person or a model can judge, use one judge from another model family. Show both outputs under neutral names, twice, in swapped order. A verdict that turns with the order is a tie. Check whether the winner is only longer.

## Run

Use the native tool of the host, such as `claude plugin eval`. Run 3 or more trials for each task, arm and model.
Fail the run when fewer trials come back than you started.

Read which files each run opened. The new arm must open the new text. No arm can read another arm, its git history or another run.
Report each run, also a failed one, before you report any slice.

## Verdict

```haskell
verdict   -- first match
  | any (wins old) (overall : tasks) = reject
  | wins new overall = promote
  | shorter new = trim
  | otherwise = inconclusive   -- keep the old text
  where wins text scope = lead of its median >= fixed margin && outside the spread
```

When the arm with no text does as well as both, also propose the cut of the whole skill to the owner.

## Reply

Give the design, one table of all runs, what opened, the verdict and its limits.
