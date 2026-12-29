---
name: "astack-types"
description: "Write or review types, errors, effects and property tests in TypeScript, Python, Rust, Go or Swift. Use it for a state machine, a parser, a merge or rollup, a codec or a retry."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Types

Think in Haskell, and write the idioms of the repo language.
User and repo instructions come first.

```haskell
parse   :: Unknown -> Either E A       -- once, at the system edge
step    :: S -> Event -> Either E S    -- pure and total: no I/O, clock, random or throw
run     :: Event -> IO (Either E S)    -- a thin shell: read, call step, write
f >=> g                                -- chain steps, the first error stops
traverse check fields                  -- independent checks: Validation keeps each error, Either stops
```

| Haskell | TypeScript | Python | Rust | Go | Swift |
|---|---|---|---|---|---|
| `data S = A x \| B y` | union on a literal `kind` | frozen dataclasses joined by `\|` | `enum` | sealed interface | `enum` with payloads |
| total `case` | `never` in `default` | `assert_never` | `match`, no `_` | type switch and linter | `switch`, no `default` |
| `Either E A` | one `Result` union | `Ok[A] \| Err[E]` | `Result<A, E>` | `(A, error)` | typed `throws`, `Result` |
| `Maybe A` | `A \| undefined` | `A \| None` | `Option<A>` | `(A, bool)` | `A?` |
| `newtype Id` | brand from the parser | `NewType` | tuple struct, private field | struct, unexported field | struct, private `init` |
| QuickCheck | fast-check | hypothesis | proptest | rapid | a seeded loop in `@Test` |

`references/languages.md` names the native check for each cell, and gives the same map for SQL and Kotlin.

## Rules

1. Sum for alternatives, product for facts that hold together. Each case holds only its own data. A boolean or an optional field that must agree with another one is a missing sum.
2. Match every case, so a new case stops the compile. In TypeScript, end with `default: { const unhandled: never = x; return unhandled; }`.
3. Total functions. Each input of the type gives a result. Strengthen the input, `NonEmpty A -> A`, or weaken the output, `[A] -> Maybe A`.
4. Parse at the edge once, then trust the type. The schema owns the shape, so infer the type from it.
5. No escape hatch: `any`, a cast, `!`, `unwrap`, `as!`, `try!`, `# type: ignore`, `@ts-ignore`. Parse, narrow or use `satisfies`. Keep `@ts-expect-error` for a `*.test-d.ts` file that proves an illegal state.
6. Expected failure is a value with a named case. Throw or panic only for a defect.
7. The core gets time, random values and rows as arguments. Only the shell has effects.
8. Values do not change. Return a new value. Mutation of a local variable is fine.
9. Give each ID and unit its own type, made only by its parser. Keep money in integer minor units.
10. No inheritance for variants, and no class with one implementation. Export functions and types.

The native checks that the repo turns on enforce rules 2 and 5. Property tests and review hold the rest.

## Name it by its mathematics, prove it by its laws

Ask what the caller does with the value. The answer is the structure.

| The caller | Needs |
|---|---|
| folds in chunks on many machines | `Monoid` |
| gets results in any order | `CommutativeMonoid` |
| gets messages in any order and more than once, such as webhook retries | `Semilattice` |
| gets messages more than once, always in order, such as a log replay | `Monoid` with `a <> a = a` |
| summarizes parts, then combines summaries | `MonoidHomomorphism` |
| reads text that a person wrote, and prints it | `Retract`. An `Iso` has one text for each value |
| cleans a value, maybe more than once | `Idempotent` |
| chains steps that can fail | `Monad`, as `>=>` |
| wants every error at once | `Applicative` |
| changes the container, not the values | `NaturalTransformation` |
| drives a state machine | `Coalgebra` |

- No law, no name. A structure name needs a property test for each equation. Read `references/laws.md`.
- The domain noun stays: `UsageMonoid`, `RetryCoalgebra`. A single function keeps its verb: `normalizeEmail`.
- `Manager`, `Helper` and `Processor` name no structure and no domain fact. Find the noun or the law.
- A request can name a structure that the data cannot satisfy. Change the data until the law holds, and say so.

## Bounds

- A small change stays small. A rename, a new field or plain CRUD needs no structure, law or new file.
- An instance is one plain exported value, `export const UsageMonoid = { mempty, append }`. Add no FP library, higher-kinded encoding, type-class dictionary, `Option` class or custom `pipe`.
- Write a generic after 3 call sites with different types, and Result helpers after 3 chains.
- Use Effect only where [effect.md](references/effect.md) permits it.

## References

- [Laws](references/laws.md): the test, the registry row and the planted bug.
- [TypeScript](references/typescript-practices.md): constructive types, schema types and Zod 4 forms.
- [Type hook](references/hook.md): denied patterns, settings and `astack check-types`.
