# Law control requirements

[ADR 0017](../adr/0017-law-claims-run-on-code.md) governs law claims and their controls.
[ADR 0044](../adr/0044-a-mathematical-name-needs-laws-that-run.md) governs the laws registry and `astack check laws`.
Each control runs on the real function with generated inputs.

## Acceptance criteria

- [criterion:RL-MONAD] `andThen` and `ok` keep the left identity, the right identity and the associativity on generated values and arrows. The Kleisli forms of these laws hold, and `andThen` never calls its arrow on an error.
- [criterion:RL-FUNCTOR] `map` keeps identity and composition on generated values and transforms. It returns an error unchanged.
- [criterion:RL-ALL] `all([])` is `ok([])`. `all` keeps the input order of the values and returns the first error in input order. `all` of two joined lists equals the join of the two `all` results.
- [criterion:VM-MONOID] `combine` is associative, and `ALLOW` is its identity, on generated notes, denies and continues with generated text. `combineAll([])` is `ALLOW`.
- [criterion:LAW-CLAIMED] A manifest lists the laws that it claims and the laws that its composites and its carrier need. A missing row of another law parses, and a missing needed row stops at stage category. A manifest with eight rows parses, and a `model:` law witness still admits.
- [criterion:LAW-MONOID] A monoid claim needs witnesses for both `monoid-id` and `monoid-assoc`. A claim with one of them stops at stage category.
- [criterion:ADMIT-ORDER] Admission examines the domain, then the category, then the controls, then the model. A manifest with two faults stops at the first stage of the two.
- [criterion:LR-OUTCOME] The outcome of a run comes from the report of bun, vitest, pytest and go, and from the summary of cargo and swift. It must agree with the exit code, so a printed line changes nothing. A pass, a failure, an empty selection, two selected tests and a load failure give five outcomes. Cargo runs only the target of the test file. Cargo, go, swift and vitest run in the package that holds the file.
- [criterion:LR-REGISTRY] An instance names each operation and each law of its structure, and no other. The parse stops on a missing law, a law of another structure and a repeated name. It stops on a break that changes nothing or that changes the test file, and on two laws with one test. An operation that the module does not declare, or that the test file never names, gives a finding.
- [criterion:LR-STRUCTURES] A structure that extends another holds each law of it. The table prints each equation.
- [criterion:LR-RUN] Lawful code with tests that kill each planted bug gives no finding, and the tree of the repo stays as it was. A vacuous test, an empty selection, a load failure and a stale break give one finding each. Two laws of an instance whose names select one test give a finding. Code that breaks its law gives a finding. A planted bug never follows a link, so a dependency and an outside file keep their text. A workspace package resolves to the copy, and no runner writes into the dependency folders of the repo.
- [criterion:LR-NAMES] A declared structure name with no instance gives one finding in TypeScript, Python, Rust, Go, Swift and Kotlin, and in a domain fence. A use, a comment, a template, a date helper, a string and a docstring give none. An exemption with a reason clears the finding.
- [criterion:LR-ENFORCE] Each finding is advice with exit 0, and a stop with exit 1 when the repo or `--block` asks for it. A bad registry, profile value or flag exits 2.
- [criterion:LR-HEADING] A normalized heading normalizes to itself.

## Claim boundary

Each property runs 100 generated cases. A pass is evidence, and it is not a proof for each value.
fast-check makes each arrow with `fc.func`, so each arrow is a pure total function.
Review makes sure that a monoid claim names a combine arrow of its record.
