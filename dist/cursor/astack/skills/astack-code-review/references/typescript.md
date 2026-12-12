# Review TypeScript and TSX

Apply repo rules and `astack-coding-rules` first.

## Input and type contracts

- Trace inputs to parsers. Derive types from schemas. Test missing keys, empty collections and invalid input.
- Check each union case. Reject casts, `any` and unsupported assertions.
- Name the line where structural widening drops a brand, accepts an invalid template key or admits an unchecked number.
- Trace raw input into errors. Report the line that exposes it. A fixed error code passes.

See [narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing) and [indexed access](https://www.typescriptlang.org/tsconfig/noUncheckedIndexedAccess.html).

## Effects and TSX

- Compose typed steps. Compare results and ordered effects. Check each law against its witness. Trace rejection, cancellation and repeated writes.
- Check whether a later request can receive an earlier request's result.
- For React code, inspect every effect dependency and its cleanup.
- Exercise a changed TSX control through its event handler and state transition.
- Test the behavior at the public seam, using real local dependencies.

React cleans up an effect before its next changed-dependency setup and after unmount.
See [the React effect reference](https://react.dev/reference/react/useEffect).
Use the renderer's own lifecycle rules for another TSX framework.

## Findings

Report a finding only after tracing its failing path.
Name the changed line, trigger, wrong result, and supporting evidence.
State a missing proof step as a coverage limit.
A successful typecheck proves no runtime-input contract by itself.
