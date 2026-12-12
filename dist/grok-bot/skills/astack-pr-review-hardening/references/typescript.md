# TypeScript

These rules apply to fixes when the profile sets `typescript.rules: true`.

## Prove types, do not assert them

1. Derive types from the source. Validate external data at each edge.
2. Use discriminated unions. End exhaustive switches with `never`.
3. Narrow with local guards. Assertion functions must check values at runtime.
4. Use `satisfies` for structure and `as const` for literals.
5. Cast only at an edge where validation and narrowing are impossible.

Check APIs, RPC, database rows, parsed JSON, external responses, tool calls, environment values, browser storage, URLs, queues and webhooks.

## What a fix may not add

- An `as Type` assertion, other than `as const`.
- `any`. Use `unknown` and narrow it.
- A non-null assertion `!`, or a definite-assignment `!`.
- A double cast through `unknown`.
- An angle-bracket cast.
- `Object.assign` used to coerce a type.
- A generic used only to bypass proof.
- Declaration merging that hides a type error.

## A cast that must stay

If validation and narrowing are both impossible, the cast stays and still counts against the metrics budget. Put the reason in the commit body and in the final report.

If the profile sets `typescript.boundary_cast_marker`, the cast also carries a comment that starts with that marker and states why. `commentKeep` in `.astack/profile.json` then holds a pattern that matches the marker, so the comment gate keeps it. Without a marker, write no comment on the cast.

## Strictness flags

If `noUncheckedIndexedAccess` or `exactOptionalPropertyTypes` is off, recommend it in the final report. Do not change `tsconfig` for that recommendation.

## Metric keys

A metrics command for a TypeScript repo usually reports these counts:

| Key | Counts |
|---|---|
| `nonConstAsCasts` | `as` expressions other than `as const` |
| `angleBracketCasts` | `<T>value` assertions |
| `nonNullAssertions` | `value!` and definite-assignment `!` |
| `explicitAny` | the `any` keyword in type positions |
| `doubleCastsViaUnknown` | `value as unknown as T` |
| `suppressionComments` | suppression directives such as `@ts-expect-error` and `biome-ignore` |
