---
name: "astack-codebase-design"
description: "Use when you design a module interface, place a seam, or deepen a module for testability. Use it for \"architect this\" or \"design this\" before code. It gives a shared vocabulary for deep modules, deepening candidates and code that agents must navigate."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Codebase Design

Design deep modules with substantial behavior behind a small interface.
Place the interface at a clear seam and test through it.
Use this vocabulary whenever you design or restructure code.
Depth gives callers more capability, maintainers more locality, and tests a useful interface.

## Glossary

Use these terms consistently.
Do not replace them with "component", "service", "API" or an unspecified "boundary".

Module means anything with an interface and implementation.
It can be a function, class, package or slice across tiers.
Avoid "unit", "component" and "service" for this meaning.

Interface means everything callers must know to use a module correctly.
It includes types, invariants, ordering, errors, required configuration and performance.
"API" and "signature" are too narrow because they describe only the type-level part.

Implementation means the code inside a module.
Distinguish it from Adapter.
A Postgres repository can have a small adapter and large implementation.
An in-memory fake can have a large adapter and small implementation.
Use "adapter" for the role at a seam and "implementation" for its contents.

Depth measures capability per unit of interface that a caller or test must learn.
A deep module has substantial behavior behind a small interface.
A shallow module's interface is nearly as complex as its implementation.

Seam, in Michael Feathers's sense, is a place where behavior can change without edits at that location.
It is the location of a module's interface.
Its placement is a separate decision from the implementation behind it.
Avoid "boundary" alone.
Specify a system edge, bounded context or seam.

Adapter means a concrete implementation of an interface at a seam.

Leverage is the capability that depth gives callers per unit of interface they learn.
One implementation can support N call sites and M tests.

Locality concentrates changes, bugs, knowledge and verification in one place rather than across callers.
One fix then applies wherever the module is used.

## Deep vs shallow

A deep module hides complex logic behind few operations and simple parameters.
A shallow module passes calls through, and its interface is nearly as large as its code. Avoid that shape.

Ask these questions about an interface:

- Can it need fewer methods?
- Can the parameters become simpler?
- Can the module hide more complexity?

## Principles

- Depth belongs to the interface. A deep module can contain small parts that support mocks or replacement. Those parts stay private. Internal seams serve its own tests. The external seam is its interface.
- Apply the deletion test to a shallow module. In thought, delete it and follow its complexity: `gone = pass-through, delete it | in one other module = merge it there | in N callers = keep it`.
- Test through the interface. Callers and tests cross the same seam. A need to test beyond it can reveal the wrong module shape.
- One adapter gives a hypothetical seam. Two adapters give a real seam. Introduce a seam only when something actually varies across it. [DEEPENING.md](DEEPENING.md) says when a test adapter counts.

## An interface is an algebra

Write the types and the laws first. The implementation is the part that can change.

```haskell
reserve :: Stock -> Order -> Either OutOfStock Stock   -- the core: total, pure, returns the new value
save    :: Stock -> IO (Either Conflict ())            -- the shell: one effect, one named failure
reserveAll = foldM reserve                             -- composition replaces a coordinator class
```

- State each operation, its named errors and the equations that relate the operations. A caller can use the module from these alone.
- The seam is the arrow with `IO`. Pass it in as an argument, and a test gives its adapter.
- When two adapters must agree, run the same laws against both.
- `Manager` and `Service` say that the module has no algebra yet. Look for the sum, the fold or the state machine inside.

## Rejected framings

- Ousterhout's ratio of implementation lines to interface lines rewards implementation padding. Use capability per unit of interface instead.
- The TypeScript `interface` keyword or a class's public methods do not define the full Interface. Include every fact that callers need.
- "Boundary" can also mean a DDD bounded context. Use "seam" or "interface" when that is the intended meaning.

## Survey

Run a survey only when the owner asks for codebase upkeep.

1. Pick the scope. Use the area that the owner names. Otherwise read a long stretch of `git log --oneline`, and start with the files that change most.
2. Read `CONTEXT.md` and the decisions of the scope. Propose no change that a decision forbids, unless real friction gives a reason to reopen it.
3. Read the scoped code with native tools. Look for these sources of friction.
   - One concept that needs many small modules to trace.
   - An interface that is almost as complex as its implementation.
   - Pure functions that tests call, while the bugs are in their callers.
   - Modules that show their details across a seam.
   - Code that you cannot test through its interface.
4. Apply the deletion test to each shallow module. Each `delete` or `merge` is a candidate.
5. Rank the candidates in the reply. Give the files, the problem, the change, the gain in locality, leverage and tests, and `Strong`, `Worth exploring` or `Speculative`. Propose no interface yet.
6. Recommend a candidate and state the tradeoffs. For alternative interfaces, see [DESIGN-IT-TWICE.md](DESIGN-IT-TWICE.md).
   Stop at the design unless the task includes implementation.

## Going deeper

- [references/architect.md](references/architect.md) sketches two shapes before code, for "architect this" or "design this".
- [DEEPENING.md](DEEPENING.md) covers dependency categories, seam discipline and replacement of old tests for a chosen cluster.
- [DESIGN-IT-TWICE.md](DESIGN-IT-TWICE.md) compares structurally different interfaces against the same usage examples. Judge depth, locality and seam placement.
