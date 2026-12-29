# Formal checks for one subsystem

Use this to give a repo a lasting formal check, one for each subsystem, or to keep one in sync.

## Create

1. Find the implicit state machines: status fields, retries, locks, queues, two writers. Ask the owner which failure costs most.
2. State the strongest promise as one sentence, with its harm. An easy property is no reason to pick it.
3. Let the question pick the tool.

| Question | Tool |
|---|---|
| order of events, retry, crash, two writers | TLA+ with TLC |
| a law for all inputs of pure code | property test first, then Lean when a generator covers it badly |
| the real code up to a bound | the bounded checker of the language, such as Kani or CBMC |

4. Write the model from the code. Each indivisible step is one action, and each case of the sum type is one state.
5. Break the model and see the named violation. Break the code and see the conformance test fail.
6. Write the step table and the chart with `astack statechart <Model> --write`. Show the owner the chart and ask if it is what they want. No tool can prove that.
7. Write one skill in the repo for the subsystem. Give the promise, the command, the covered files and the bounds in plain words.
   Name what it leaves out. Record the commit that you compared.
8. Follow that skill once on a scratch break of the real code.

## Maintain

1. Run the check first. Then read the diff of the covered code since the recorded commit, with moved code and new writers.
2. Give each change one class, with its lines: no effect, new step, changed step, or outside the bounds.
3. Update the model from the code before you run it again. Never weaken an invariant, a bound or fairness for a pass.
4. After a pass, break the new code once more.
5. End with one result: in sync, updated, bug with its replay on the real code, or blocked. Move the recorded commit only for the first two.
