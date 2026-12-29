# 0045. TLC gives the code its step table, and a chart shows the same table to a person

Status: Accepted
Date: 2026-12-29
Ticket: none
Supersedes: none
Amends: 0005 D3, 0038 D5

## Context

ADR 0005 D3 says that model checking does not establish implementation correspondence.
ADR 0015 adds that TLC reads only model files, so a change of the code cannot fail a model.
Of 13 models, only SessionGuards had a conformance test, and a person copied its operators into TypeScript.

The owner wants one state machine in the code and in the model, step for step, and a chart that a user can read.
pstack draws such charts with a compiler of 4,128 lines for TLA+ and 6,093 lines for Lean.
The proof runner already accepts only a small subset of TLC configs, so most of that compiler has no use here.

A trial replayed each model step on the real `settleRepos`. One planted bug passed that forward replay.
Only the reverse question found it: is each step of the code a step of the model?

## Decisions

### D1. TLC writes the step table, and the test reads it

`astack statechart <Model>` runs the pinned TLC once and reads its state graph.
The view file of the model names the variables of a state. `--write` stores each step as JSON beside the module.
A test in any language reads that JSON, so nobody copies a model operator by hand.
`--check` fails when the stored files differ from the model.

#### Formal claim

A session record binds only to a repo that the session made.
A repo of another process that appears later never becomes the record.

```text
NeverBoundToOther == the record never names the repo of another process
```

The [model](../../formal/SessionRepo.tla) and its [configuration](../../formal/SessionRepo.cfg) check this invariant over one path, one session and one other process.

#### Category composition

```text
parseGraph  : Dot -> Result<Graph, string>            effects: none
project     : (Graph, View) -> Result<Chart, string>  effects: none
mermaid     : Chart -> string                         effects: none
stepTable   : (string, Chart) -> string               effects: none
settleRepos : (SessionRepos, Probes) -> SessionRepos  effects: none
```

The conformance test holds an abstraction `abs` and a concrete form for each model state.
Its square is `abs . settleRepos = Shell . abs`, for each reachable state of the model.
The record uses the `pure` carrier and claims no monad law.

#### Implementation correspondence

`settleRepos` maps to the `Shell` action. A second process and a git command of the session map to `Appear` and `MakeRepo`.
Those two actions belong to the environment, so no function of astack takes them.

#### Verification

[The proof matrix](../../.astack/proof-coverage.json) links [the bridge requirements](../reference/model-bridge.md) to their tests.
The negative control removes the settle window from `Appear`, and it must violate `NeverBoundToOther`.
The code mutation removes the age check from `settleRepos`. The reverse control must fail with it.

### D2. A conformance test asks both questions

Forward: the code takes each step that the model gives to the code.
Reverse: each step of the code is a step of the model, or a named row outside the model with its reason.
The state names of the test come from the union type of the code, so a new variant stops the compile.

### D3. The claim is bounded conformance, not refinement

A pass covers the finite states of the view. It says nothing about timing, I/O or a scheduler.
The words "one to one" hold for the states and steps in the table, and for no more.

### D4. The chart is for a person, and it is no proof

`astack statechart` prints a Mermaid `stateDiagram-v2` with the words of the view file.
A view that names an unknown state or action stops, so a renamed state cannot lose its words.
The chart names each hidden action in a comment. A run with a violation gives no chart.
astack copies no code of the pstack compiler. Use that tool for proof charts and counterexample charts.

### D5. A Lean proof is an optional second witness of one law

A law row of `.astack/laws.json` can name a Lean file and a theorem.
Lean exits 0 for `sorry`, for an invented axiom and for native code, so `astack check laws` reads the axioms.
Only `propext`, `Classical.choice` and `Quot.sound` pass.
Without Lean, a `skip:` line names the theorem, and the line never says `ok`.
A proof covers the Lean text and not the code, so each row keeps its test and its planted bug.

### D6. The other models move to the table when their code changes

No rule forces a table for the 12 older models now.
A change of code that a model covers is the time to add its view and its two questions.

## Domain and effects

Terms. Step table, Statechart view, Conformance test, Planted bug

```domain
context Proof
agg  Chart @ src/astack/statechart/graph.ts: Chart
inv  SC1 Chart: the chart and the table hold each projected step of the model run
inv  SC2 Chart: a view names only known variables, states and actions
inv  SC3 Chart: the code takes the model steps and no other step without a reason
step parseGraph : string -> Eff<never, string, Graph>
step project : (Graph, View) -> Eff<never, string, Chart>
step stepTable : (string, Chart) -> string
law  L1 SC1 a table holds each step, also a hidden one   check: prop sc-steps
law  L2 SC2 an unknown name stops the view   check: prop sc-view-stops
law  L3 SC3 each step of the code has a model step or a reason   check: prop sr-reverse
law  L4 SC3 the record never binds to another process   check: tla SessionRepo.NeverBoundToOther
rung R4
```

## Consequences

- Easier: a Python, Rust, Go or Swift repo can test its state machine against TLA+ with one JSON file.
- Easier: the owner reads a state machine as a chart in user words.
- Harder: each model with a table has three more files, and a model edit needs `--write`.
- Risk: a wrong abstraction function can hide a difference, so review still reads it.

## Alternatives considered

- Copy the pstack compiler. Rejected because it holds 10,221 lines, and one Lean release pins half of them.
- Only a link to the pstack skill. Rejected because the step table needs the same TLC run.
- The forward replay only. Rejected because a planted bug passed it.
- Lean as a required gate. Rejected because a Lean theorem never reads the code, and most hosts have no Lean.

## Invariant audit

The audit of 2026-12-29 reads `formal/SessionRepo.cfg`. Each row names an invariant or a property other than `TypeOK`.

| Invariant | Class | Action | Controls |
|---|---|---|---|
| `NeverBoundToOther` | independent | It joins the window that `Appear` waits for with the binding of `Shell` | `sr-reverse` |
