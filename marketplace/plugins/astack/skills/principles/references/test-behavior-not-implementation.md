# Test Behavior, Not Implementation

A test makes a claim about what users can observe.
That is a return value, an error, state that they can read back, or an effect on an outside system.
Call the code as its users do, and assert the exact result.

Judge each test with two imagined edits.

1. Break the behavior. The test must fail.
2. Change only the internals. The test must pass.

- What an external service receives is behavior. A call to an internal helper is not.
- Pair each assertion that a thing never happens with a case where it happens.
- Assert the type of an error, not its message.
- Rewrite or delete a test that still passes when each imported function returns `undefined`.

The shape table of `astack:coding-rules` lists the assertions that fail these edits.
Keep relation checks across table rows, such as a key in two tables, and `*.test-d.ts` type checks.
