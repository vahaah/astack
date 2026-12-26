---
name: "astack-tdd"
description: "Develop a change test first, with a failing example, a small fix and a passing check."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Test-Driven Development

Use the red then green loop to build tests worth keeping.
Use the repo test runner and existing conventions.

Before code exploration, read the domain glossary when present.
Use `CONTEXT.md`, or `GLOSSARY.md` where the repo already uses that name.
Match its vocabulary in test names and interfaces.
Respect ADRs in the affected area.

## What a good test is

Test behavior through public interfaces.
Keep tests independent from internal structure so they survive a full implementation rewrite.
A name such as "user can checkout with valid cart" states a capability as a specification.
Use [tests.md](tests.md) for examples and [mocking.md](mocking.md) for mocking guidance.

## Seams: where tests go

A seam is the interface where a test observes behavior without accessing internals.
Put tests at seams rather than inside implementations.

Use the public interface the user or repo specifies. Otherwise choose the nearest stable interface that exposes the behavior.
Ask only if the intended behavior remains unclear. See `astack-codebase-design` for interface tradeoffs.

## Anti-patterns

- An implementation-coupled test mocks internal collaborators, calls private methods or verifies through a side channel. Direct database queries can bypass the tested interface. If behavior is unchanged but a refactor breaks the test, inspect that coupling.
- A tautological assertion computes its expectation the same way as production. Examples include `expect(add(a, b)).toBe(a + b)`, a manually derived equivalent snapshot, or a constant compared with itself. Use an independent known-good literal, worked example or specification as the expected result.
- Mock drift makes a mock return, raise or write something that the real dependency never does. The test then passes against false behavior. Take mock behavior from a recorded response, the dependency's docs or types, or a contract test.
- Horizontal slicing writes all tests before all implementation. It commits to imagined structure before feedback from real behavior. Use vertical slices instead. Write one test, implement it, then use that result to choose the next test.

## Rules of the loop

- Write and run the failing test before the code. Add only enough implementation to pass. Do not anticipate future tests or features.
- Use one seam, one test and one minimal implementation in each cycle.
- Refactor after the test passes. Run it again to confirm that behavior stays the same.
