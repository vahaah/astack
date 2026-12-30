---
name: "astack-coding-rules"
description: "Read before you write a worker, a loop, a timeout or an outside call, or change several functions. Gives the limits for scope, errors, comments and tests."
license: "MIT"
metadata:
  astack-version: "0.9.0"
  source: "astack"
---

# Coding rules

Follow the user and repo instructions first. Use the existing workflow and native tools.
These practices guide implementation and review. They add no automatic checks.
`references/overlays.md` describes repo-specific rules. `astack-coding-guide` covers delivery.

Read the matching file of `astack-principles` when a decision needs more than these rules.

## Keep the change small and fenced

Make the smallest change that meets the requested outcome.
The reviewer must check each extra line.
The next reader must trace it.

The scope fence lists the files and tests that the change must edit for the requested outcome.
Inside the fence, you can delete dead code or inline a wrapper with one caller.
You can also turn a comment's constraint into a type or a test.
Report findings outside the fence. Create a ticket only within the request.
The fence sets the limit on refactoring during the task.

Match the code patterns that the repo uses.
Do not copy its comment patterns.
New and changed lines follow the comments rule, even in a file with long comments.
If your change makes an existing comment false, delete it in the same commit.
When a keep clause covers it, correct it instead.
Clean up other old comments only in a PR for that purpose.

A repo can be midway through someone else's migration, such as a schema library major version.
Once the new version is in the repo, migrate only the lines you change for the task.
Before that, keep the old version.
Move callers with an internal API replacement. For a staged migration, expand, migrate and contract.
Use the repo conventions for commits and PRs.

Order the work so you can check each step.
Remove first.
Then add shared setup, such as types and test helpers.
Add the feature after that.

For a bug or a review finding, choose a check that fails for the reported reason.
Follow the repo commit rules. For requested astack hardening, use the following rule.

Run the failing check before the fix. Record its output. Then commit the test or script together with the fix, so every commit is green. The PR's Verification shows the failing run first, then the passing run. Each finding owns its commits. No commit holds two findings.
Never commit a saved transcript.

## Fix the root cause

Reproduce the failure before you change code.
Use a failing test, a script, or a saved transcript of the failing run.
Ask why until the answer gives a fact about the design rather than another symptom.
Fix the cause there.
Search for the same pattern.
Fix every instance inside the fence.

None of these is a fix. Each one hides the failure and leaves the cause in place.

- An optional chain or null guard at the line that crashed.
- A `catch` that swallows the error, or logs it and carries on.
- `as any`, `as unknown as T`, or a non-null `!`.
- `@ts-ignore`, `@ts-expect-error` outside a `*.test-d.ts` file, or a lint suppression on a correctness rule.
- A retry, a sleep, or a longer timeout.
- A skipped or deleted test, or an assertion made weaker until it passes.
- A snapshot regenerated without reading the diff.
- A baseline file or an ignore list that a new gate adds to hide current findings. The fence includes those findings. Fix them to zero, or ask once with the count and an expand, migrate, contract plan.

A guard is correct only when absence is legal and the type permits it.
Then the guard parses a valid case.

Sometimes you need new instrumentation or several hypotheses to find the deciding fact.
Then propose a cheap, always-on signal that shows that fact directly.
Examples are a log field, a metric and a test.

## Make wrong states fail to compile

`astack-types` holds the algebra: sums, products, total steps, errors as values and laws.
Make a lint positive control with a rule such as `no-debugger`, never with `any`, a cast or `!`.

Use `type` for a union, a mapped type and `z.infer`, and `interface` for an object contract that other code implements.
`astack-types references/typescript-practices.md` holds the Zod 4 forms. In a repo on Zod 3, follow the repo.

## Validate at the system edge

Three words get confused in review. Use each for one thing only.

- A system edge is where data enters or leaves the process. Edges are request handlers, RPC and tool inputs, environment variables, files, queues, database rows and third-party responses.
- A bounded context is a domain area with its own model and language. A repo may enforce the dependencies between contexts with a test.
- A seam is where a module's interface lives. At a seam you can change behavior without editing the code there. Callers and tests cross the same seam, and an adapter at a seam lets you swap in a fake or a second backend.

Do not write "boundary" on its own. Say which of the three you mean.

At a system edge, parse raw input into a domain type.
Return a typed error when the input does not fit.
Inside the system, trust the types.
Do not validate again there.
Do not pass transport, storage or framework types to the rest of the code.
Keep business rules in pure functions that the edge calls.
Then you can test them without the framework.

Database rows count as an edge unless the repo generates row types from the schema and checks them in CI.

A loop that calls a system edge on a timer, a poll or a retry needs a limit.
Cap its attempts, or the failures in a row when it must run forever.
Use a capped backoff.
Read in bounded pages from a cursor, never the full log.
Measure its calls and bytes per idle hour.
State them in the PR.

## Keep reader load low

A new reader traces layers to find where a value comes from and what can change it.
They must also remember the state.
Count both costs.
Cut both.

- Inline a wrapper with one caller, an adapter with one implementation and no test fake, and a layer that only passes arguments through.
- Keep a layer that the repo enforces with a test or a lint. An example is a dependency-direction test between route, service and data layers, or between bounded contexts. That layer is a decision. Keep the code inside it thin instead.
- Prefer return values to mutation, locals to fields, and fields to module state. Derive a value instead of syncing two copies.
- Name an invariant once, at the edge that establishes it, not in every consumer.
- Search for an existing helper before you write one. Two helpers for one job means a reader must learn both.
- Treat a file past about 1,000 lines as a smell. The same ad hoc `if` on one field in several files is a smell too. So is a second boolean that must stay in sync with the first.

Names state intent.
If a name needs a comment, rename it.
Put units in names, such as `timeoutMs`.
Name booleans as predicates, such as `isArchived` and `hasAccess`.

`astack-codebase-design` defines module, interface, depth, seam and the deletion test.
A public API is an export that other packages import from its package's entry point, or an HTTP or RPC route that clients call.

## Test behavior, not implementation

Call the code as its users do, with one concrete input, and assert the literal result or effect. A test that still passes when every imported function returns `undefined` tests nothing. Rewrite it or delete it.

| Shape | Why it fails | Write this instead |
|---|---|---|
| `toBeDefined`, `toBeTruthy`, `not.toThrow`, `toBeGreaterThan(0)` | Passes for almost any output | Assert the exact value |
| `toHaveBeenCalled`, `toEqual([])` with nothing else | Proves a call or an absence, not a result | Assert the payload the fake received, or pair the absence with a presence on another input |
| `expect(f(a)).toBe(f(a))` | The code under test computes the expected value | Write the expected literal |
| Restated constant, config default or prompt string | Tests the copy, not the code | Test the code that reads the constant, with one input |
| One row for each member of a class, such as each refused character | Each row guards the same branch | One row for each class, plus its boundaries |
| A type guard over each member of a union, or a check that the compiler makes | The compiler or the framework already fails | Delete it |

Put the intent in the test name or the `test.each` case name, not in a comment above an assertion.
When a test needs a production value as input, import it.
Examples are a limit and a key.
Do not assert that a constant equals itself.

Write few tests.
Write a test only for a behaviour that a plausible defect breaks and that no other test guards.
Test one case for each equivalence class, plus its boundaries.
Prefer one table test with a few representative rows to many single tests.
A small module needs a few tests, not dozens.
Each extra test adds work to later changes.

Mutation testing finds weak assertions.
It can also cause test bloat.
A mutant that survives needs a new test only when a developer can make that defect by mistake.
A reviewer who asks for a test names that defect.
Delete a test that cannot fail for a real defect in the PR that finds it.

Choose an interface that exposes the requested behavior. Start from the repo tests and the user examples.
For test-first work, see `astack-tdd`. For a bug, verify that the check fails for the right reason.
Ask only when the intended behavior remains unclear.

Fake only what you cannot run or control locally.
Examples are a paid third-party API, the clock and randomness.
Assert what the fake received.
Do not mock the database or the file system in tests.
Run them with a local test database and a temporary directory.
Type-level tests in `*.test-d.ts` files are fine.

## Write no comments

Write no comment by default. The comments rule holds the keep list. A comment stays only when it is one of these, or when it matches a repo keep pattern:

- A license or legal header.
- Non-obvious behavior forced by an external dependency, platform, vendor or protocol we cannot reshape.
- `prettier-ignore`, or a lint suppression whose rule is faulty, pedantic or style-only.
- A doc comment that defines a public API contract.
- An issue or RFC link that explains a constraint code cannot express.

A surprise in your own code is not a reason to comment.
Rename, extract, or retype until the behavior is obvious.
Encode a constraint in a type, test or lint when it can enforce the constraint.
History and review rounds go in the commit message. Ticket keys and dates can also go in the PR.
A lasting reason goes in an ADR, as `/astack-write-docs` describes.
A SQL `comment on` statement is schema metadata, not a code comment.

A kept comment fits in 2 lines. A doc comment on a public API fits in 12. A legal or license header keeps its full text and has no length limit.

Delete a comment that no keep clause covers.
Never shorten it to pass.
For a covered comment over the limit, keep the lines that state the external constraint.
Move the rest to a name, a type, a test or an ADR.

A license header passes at any length when each part split by blank lines holds a license line.
The astack README names the license lines and the headers that pass.
A repo keep pattern passes only inside the line limit.
