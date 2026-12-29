# Change proof

Use this procedure only when the user or repo requires ChangeProof.
Otherwise follow the existing repo checks.
For an adopted proof, respect the scope defined by the repo. A hook preset does not cancel a required check.

## Composition first

Name the context, aggregate, invariant, glossary terms and decisions. Record new choices in ADRs.
Run `astack proof init <change>`. Fill each empty field from the [proof contract](../../astack-pr-review-hardening/references/proof-contract.md).
Link each changed path to an obligation. With no registry, model the change in the manifest.

Write the typed arrows before code. Compose pure arrows with `o`, and fallible arrows with `>=>`.
Give each arrow its reads, writes and errors. Keep domain names in code.
Compare both the result and the ordered effects. Test identity, associativity and the first failure.
Show which writes survive a partial failure. Test retry and cancellation where each can occur.
A type check alone cannot prove an effect law.

## Faithful models

Map each indivisible code step to one model action.
Write `Next` as a disjunction of named actions, so each counterexample step has a name.
Never weaken an invariant, a bound, fairness or an assumption to get a pass.
A selected model ends in sync, updated, bug or blocked. In sync passes unchanged. Updated changes the model to match the code. Bug fails on current code. Report its counterexample. Blocked cannot finish.
Replay each counterexample on the real code, one step for each action. When a step cannot occur in the code, the model is wrong.
State each invariant and its harm in one sentence.
A progress claim needs a temporal property.

## Internal messages

Use `astack check proof --summary` to print the shared intent record.
Give each code delegate that record, its scope, and the permitted effects.
The summary is unverified and cannot satisfy a gate.

Cite the record, ADR decisions, digest, commands, results and open obligations at handoff.

## Execute before delivery

Run the existing implementation and document gates.
Run `astack check proof` on the candidate inputs. Fix all stops.
Require exit 0 and a final line that starts with `ok: proof `.
[TLC execution](../../astack-pr-review-hardening/references/proof-contract.md#tlc-execution) gives the three runs and their stops.
A saved receipt never replaces execution.

Hold the tree still during the proof. Stop dev servers and restore gate rewrites first.
Run the proof again after any change to candidate inputs.

Keep the existing tests, static checks, removal controls, review cap, and owner gates.
A model result does not establish implementation correspondence.
Semantic review checks domain meaning, abstraction suitability, and the model relation.

## Missing evidence

An old CLI, missing model, absent witness, or missing tool blocks delivery.
Prepare the required artifacts and tooling inside the authorized scope. Upgrade an installed CLI only when the user permits it.
Do not report a clean stop while a required obligation is missing.
Do not reset a ledger or growth baseline to start again.
For a requested adoption, align CI and the repo checks.
Keep an existing CI-pin stop visible until an authorized installation transition resolves it.
