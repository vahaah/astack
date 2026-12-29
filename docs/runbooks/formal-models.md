# Check required change proof

Every change requires a ChangeProof, including docs and configuration.
Read-only questions have no delivery change to prove.
The [proof contract](../../marketplace/plugins/astack/skills/pr-review-hardening/references/proof-contract.md) defines its records and supported inputs.
[ADR 0005](../adr/0005-every-change-carries-domain-and-formal-proof.md) records the mandate and its limits.
[ADR 0006](../adr/0006-internal-composition-records-follow-domain-effects.md) explains the category notation and function laws.

## Define the changed contract

Name its domain contexts, aggregate ownership, invariants, and current ADR decisions.
Map concrete functions or document transformations to selected model actions.
State the abstraction relation, assumptions, bounds, fairness, and exclusions.
Record typed objects, arrows, effects, equality, applicable laws, and witnesses.
The governing ADR explains the formal claim and category composition for that function group.
Keep models, configs, and implementation controls as executable files linked from it.

The registry `formal/models.json` selects the models of each changed path.
A copied retry example does not establish a model relation.

## Register a model

Each entry of `formal/models.json` has `name`, `model`, `negative`, `records`, `covers` and `text`.
An entry can also have `conformance`, which names its conformance test and a code mutation with its `file`, `symbol`, `original`, `replacement` and `defect`.
The test of the registry finds the original text once in that function, and `astack check laws` runs the conformance test with the mutation, which must fail.
The `name` is the module name, and `model` and `negative` use the manifest shape.
`records` lists each file whose Formal claim names the model.
`covers` lists the code globs of the model, and `text` lists its skill text globs.
Together they must match each `src/` path that a record cites.
They must also match each file that the Implementation correspondence of a record maps to the model.
That section maps a file through a symbol or a file name in backticks, or through a skill name.
A name that also names an unrelated declaration goes in the collision list of `tests/formal-registry.test.ts`.
`failClosed` lists the globs where each file needs a model or an `unmodelled` entry.
Each `unmodelled` entry gives its path, its reason and a control.
`contractOnly` lists the globs that give R0.

A covered path, a model file or the registry gives R4.
An uncovered path under a fail-closed glob stops.
A contract-only path gives R0, and each other path gives R1.
`proof.minRung` in `.astack/profile.json` sets a floor from R0 to R4.
The higher floor of the diff base and the tree applies, so a change cannot lower its own floor.
Remove a model in two PRs. The first removes its registry entry, and the second removes its files.
A fail-closed glob also leaves in two PRs, because the globs of the diff base also apply.

## Audit the invariants

TLC reads only the model files, so a code change cannot fail a model.
The first record of each registry entry holds one dated `## Invariant audit` table.
It has one row for each invariant and property of the config, except `TypeOK`.
Its columns are Invariant, Class, Action and Controls.

- Class `restates` marks an invariant that only repeats one guard or one update of an action. The Action column names that action. The Controls column names at least one control ID that a test under `tests/` holds.
- Class `independent` marks an invariant that a guard does not repeat. The Action column gives the reason.

`tests/astack/model-audit.test.ts` fails a missing row, a stale row and an unknown class.
It also fails a restating row with no control, a control that no test holds and an independent row with no reason.
Add the row in the PR that adds the invariant.

## Run the gate

Java 17 or later must be available.
The checker downloads the pinned TLC release into the astack cache when it is absent.
It verifies the reviewed SHA-256 on every use.
A mismatch blocks admission.
The pin comes from the official v1.7.4 asset after its published SHA-1 was checked.

```sh
astack check proof
```

The checker prints the rung and the path or floor that set it.
Below R4 it starts no Java process.
At R4 it runs the manifest model first, then each other selected model.
Each model runs the positive model, exact named mutation, and unchanged positive model.
It requires complete tool output and matching restored state counts.
Syntax errors, wrong violations, warnings, incomplete states, stale inputs, and cleanup failures block admission.
A success needs exit 0 and a final line that starts with `ok: proof `.

In CI, pass the base branch, such as `astack check proof --base origin/main`.
The diff then starts at the merge base of that ref and HEAD.
The manifest base must be an ancestor of that merge base, so a merge to main keeps the proof valid.
Do not move the manifest base after a merge of main.
The [proof contract](../../marketplace/plugins/astack/skills/pr-review-hardening/references/proof-contract.md#base) gives the full base rule, and [ADR 0012](../adr/0012-change-proof-accepts-an-older-base.md) records it.

Use an existing verified jar outside the checkout with `ASTACK_TLC_JAR` when needed.
`ASTACK_PROOF_TIMEOUT_MS` can lower the 60000 ms cap.
The proof command never admits a stored pass receipt.

## Internal record and handoff

```sh
astack check proof --summary
```

This command prints declared intent and an unverified status.
Use it in internal briefs with the assigned scope and permitted effects.
It runs no model and cannot satisfy the proof gate.
A handoff also needs actual commands, outcomes, the current input digest, and unfinished obligations.
The record does not disclose or establish private reasoning.

## Draw a model and test the code with it

1. Write `formal/<Model>.view.json`. Its `by` names the variables of one chart state, and `states` and `actions` give the words of a user.
2. Run `astack statechart <Model> --write`. It stores the chart and the step table beside the module.
3. In a test, give each model state one concrete value of the code, and map it back. The way back must be the identity.
4. Drive the real transition function with each step that the model gives to the code. That is the forward question.
5. Drive it with each other pair of state and event. Each result is a model step or a row with a reason. That is the reverse question.
6. Give the registry entry a `conformance` field with a code mutation. `astack check laws` runs it.

[The SessionRepo test](../../tests/astack/session-repo-model.test.ts) is a full example.
Run `astack statechart <Model> --check` in CI, so a model edit cannot leave an old table.
Keep the generated `formal/*.steps.json` files out of your code formatter.

## Prove a law in Lean

Lean is optional. A row of `.astack/laws.json` can name one with `"lean": {"file": "formal/ReplicaJoin.lean", "theorem": "join_assoc"}`.
[The Lean example](../../examples/formal/ReplicaJoin.lean) proves three laws of a merge of two replicas.
Use a proof for pure mathematics that a generator covers badly. A merge of nested or ordered data is an example.
Use TLA+ for an order of events, a retry, a lock or a crash.
The proof reads its own definitions, so keep the property test on the real function.
In CI, install the Lean version of the repo. A run without Lean checks no proof and says so.

## Check implementation correspondence

Run the repo's normal tests, static checks, and document checks.
Use removal controls for critical behavior.
The model result covers only its finite abstraction and recorded assumptions.
People still assess domain meaning, abstraction suitability, and implementation correspondence.

## Retry tutorial

`examples/formal/RetryBudget.tla` and `.cfg` remain a small standalone tutorial.
The [TLA+ tool release](https://github.com/tlaplus/tlaplus/releases/tag/v1.7.4) provides the jar.
Copy the tutorial files into an owned temporary folder.
Run this command there:

```sh
java -XX:+UseParallelGC -cp <tla2tools.jar> tlc2.TLC -workers 1 -seed 1 -metadir state -config RetryBudget.cfg RetryBudget.tla
```

The config sets `MaxAttempts` to 3.
It checks state types, bounded attempts, and eventual completion under weak fairness.
Replace `attempts' = attempts + 1` with `attempts' = MaxAttempts + 1` in the temporary copy.
The same command must fail the `Bounded` invariant.
Restore the model before the final positive run.
Remove the owned temporary directory after you retain the evidence.
This tutorial is not the repository's admission proof.
