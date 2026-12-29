---
name: "astack-tdd"
description: "Read before you add behavior, fix a defect or write a test. Gives the failing test first, and the law to test for a merge, a parser, a normalizer or a state machine."
license: "MIT"
metadata:
  astack-version: "0.8.0"
  source: "astack"
---

# Test-Driven Development

Use the repo test runner and conventions.
Read the glossary of the area and its ADRs. Use their words in test names.
The glossary is `CONTEXT.md`, or `GLOSSARY.md` where the repo already uses that name.

## The loop

1. Red. Write one test at a public seam and run it. It must fail for the reported reason.
2. Green. Write the least code that passes. Add nothing for a later test.
3. Refactor. Keep the test green.

Take one behavior through the loop before you write the next test.

## Example or law

An example pins what one input means. A law pins what each input shares. Write both when the code has both.

| The change | Law to write first |
|---|---|
| merge, rollup, fold, reduce | associativity and identity, then commutativity if order can change, then `a <> a = a` if a message can repeat |
| parse and print | `parse (print x) = Right x`, and one row for each class of bad text |
| normalize | `n (n x) = n x` |
| state machine | each event in each state, against a small table or model |
| anything with a history or a cache | the old value is equal to its copy after the call |

`astack-types references/laws.md` shows the form in five languages.
Generate the values that break laws: ties, zero, empty, duplicates, fractions and equal keys.

## A test must be able to fail

Plant the bug that the test claims to catch, and watch it fail. Then take the bug out.
`astack check laws` does this for each declared law.
A name that selects no test exits 0 in Go and Swift, so read the count of tests that ran.

## Seams

Test behavior through the public interface, so the test survives a rewrite of the inside.
Use the interface that the user or repo names. Else use the nearest stable one.
`astack-codebase-design` compares interfaces. [mocking.md](mocking.md) covers fakes.

## Reject these tests

- It mocks an internal collaborator, calls a private function or reads the database past the interface.
- It computes its expected value the way the code does. Use a literal, a worked example or a law.
- Its fake returns what the real service never returns. Take the shape from a recorded response or the service types.
- It passes when each imported function returns `undefined`.
