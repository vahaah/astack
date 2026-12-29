# 0044. A mathematical name needs laws that run, and each law test kills a planted bug

Status: Accepted
Date: 2026-12-29
Ticket: none
Supersedes: none
Amends: 0006 D3, 0017 D1

## Context

The owner wants one way of thought in each language: name a thing by its mathematics, and prove it by its laws.
ADR 0006 D3 kept each mathematical name out of production code, so the code could not say which laws a caller can use.

No check ran a law. `astack check spec-drift` read the marker `[control:fake-monoid]` in a comment of an empty test file and printed `ok`.
`formal/models.json` declared a code mutation for the SessionGuards model, and no command ran it.
The exit code is no evidence either. With a name that selects no test, `go test` and `swift test` print a pass and exit 0.

Two judges from other vendors read the brief and the repo before this design. Each asked for a planted bug for each law.
Each also advised domain names only in production code. The owner chose the names, so D1 keeps both the domain noun and the structure.
In a second round, the first version of the check misjudged eight cases of one judge. Some broken laws passed, and some lawful code failed. The tests of D3 hold each of those cases.

## Decisions

### D1. A lawful value carries its domain noun and its structure

The name is `<Noun><Structure>`, such as `VerdictMonoid`. A function keeps its domain verb, such as `combine`.
A name such as `OrderManager` says nothing, and `OrderCoalgebra` says less than `Order` until its laws run.
This rule needs no library, no higher-kinded encoding and no type-class dictionary.

### D2. The laws registry maps each structure to the code, one to one

`.astack/laws.json` holds one row for each instance: its structure, its module and the code symbol of each operation.
A declared name that ends in a structure word needs an instance, or an exemption with a reason.
The rule reads TypeScript, JavaScript, Python, Rust, Go, Swift and Kotlin declarations and each domain fence of Markdown.
It skips `Iso`, `Lens` and `Prism` in names, because dates, cameras and vendors use those words. An instance can still declare them.
A predicate such as `isIdempotent` and a function such as `makeIdempotent` claim no structure.

### D3. A law holds when its test passes, fails with a planted bug, and passes again

Each law names one test and one break of the code.
`astack check laws` runs the three steps in a temporary copy, as ADR 0005 D3 does for a model.
It reads the report of the runner, and the report must agree with the exit code.
A test that passes with the bug, selects nothing, selects two tests, or stops at load gives a finding.
Each law has its own test, so a combined test cannot hide the law that broke. A bug never changes the test itself.
The break must violate that law. A wrong operation can still be a lawful monoid, so content rules keep their own example tests.

### D4. The structures and their equations live in code

`src/astack/laws/structures.ts` holds 17 structures, each with its signature, its equations and its use.
`astack check laws --structures` prints them. A skill cites the command and does not repeat an equation.
A codec that accepts more text than it prints is a `Retract`, not an `Iso`.

### D5. The conformance mutation of a model runs in the same check

The check runs each `conformance` test of `formal/models.json` with its code mutation.
A pass says that the test sees a change of the code. It says nothing about a state that the test does not reach.

### D6. The findings are advice until a repo sets one key

Each finding prints as advice, and the check exits 0.
With `laws.enforce` set to `block` in `.astack/profile.json`, or with `--block`, each finding is a stop and the check exits 1.
The check reads a tree and no pull request, so it also serves a repo that lands commits with no pull request.

### D7. The check judges no vague name, no switch and no null

A ban on `Manager` or `Handler` also hits platform types, such as `http.Handler` and `FileManager`.
A token scan of a non-exhaustive switch gave 27 findings in this repo, and at most 11 were real unions.
The compiler and the linter of each language own these rules.

## Domain and effects

Terms. Law instance, Planted bug, Law control

```domain
context Proof
agg  Laws @ src/astack/laws/registry.ts: Laws
inv  LW1 Laws: each law of an instance has a test that fails with its planted bug
inv  LW2 Laws: a declared structure name has an instance or an exemption
inv  LW3 Laws: a run counts tests and never trusts the exit code
step parseLaws : string -> Eff<never, string, Laws>
step runOutcome : (Runner, string) -> Outcome
step runLaws : (string, Obligation[]) -> Eff<LawRun, LawStop, LawFinding[]>
law  L1 LW1 a test that passes with the bug gives a finding   check: prop laws-vacuous
law  L2 LW2 a structure name with no instance gives a finding   check: prop laws-names
law  L3 LW3 an empty run is never green in six runners   check: prop laws-outcome
law  L4 LawRun a run leaves the tree of the repo as it was   check: prop laws-hold
rung R3
```

## Consequences

- Easier: a caller reads `VerdictMonoid` and knows that a chunked fold is safe.
- Easier: one command shows each law test that proves nothing.
- Harder: each instance needs a break for each law, and an edit of that code can make the break stale.
- Risk: a pass covers the generated cases only.
- Risk: a bug can break a second law too. The test of the row still examines its own law only.
- Risk: CI has no Rust toolchain. A run with cargo 1.101 on a workspace of two packages gave the outcomes of the control.

## Alternatives considered

- Marker checks only. Rejected because a comment passes them.
- A generic mutation tool. Rejected because three of its mutations of `combine` gave another lawful monoid.
- A new keyword of the domain block. Rejected because a plan lives for one change, and an instance lives with the code.
- A parser for each language. Rejected because a test name and an exact text need none.
- Rename each production type after category theory. Rejected because the domain noun carries the meaning.
