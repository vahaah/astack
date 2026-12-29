# Model bridge requirements

[ADR 0045](../adr/0045-tlc-gives-the-code-its-step-table.md) governs `astack statechart`, the step table and the Lean rows of `astack check laws`.

## Acceptance criteria

- [criterion:MB-GRAPH] The graph of a TLC dump holds each state, each start and each labelled step. A dump with no state or with a lost state stops.
- [criterion:MB-CHART] The chart uses the words of the view, names each hidden action in a comment and counts the steps that keep their state. Two dumps of one model with other numbers and another order give the same chart and the same table.
- [criterion:MB-STEPS] The step table holds each projected step with the names of the model, also a hidden one.
- [criterion:MB-VIEW] A view that names an unknown variable, state or action stops. So does a view that gives one name to two states of the model.
- [criterion:MB-FRESH] The stored chart and table of each model with a view equal a fresh model run. A write replaces a link and never follows it.
- [criterion:MB-CONFORM] `settleRepos` takes each `Shell` step of the SessionRepo model. Each other step of the code has a row with its reason. Each record state has one concrete form, and the way back is the identity.
- [criterion:MB-LEAN] A Lean theorem passes only with exit 0 and with no axiom outside `propext`, `Classical.choice` and `Quot.sound`. Without Lean, the check prints a skip line. In a Lake project, the check builds the imports of the file in a copy, so an old build proves nothing.

## Claim boundary

The table is finite, and the test covers the states of the view only.
The chart is a picture of the model. It proves nothing about the code.
A Lean proof covers its own definitions, and the test of the same law row covers the code.
