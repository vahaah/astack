# TypeScript

`SKILL.md` holds the rules. This file holds the forms that TypeScript makes hard to find.

## Constructive modeling

Build types from valid parts rather than repeatedly guard an overly broad shape.
For a non-empty list, use a variadic tuple:

```ts
// Don't: T[] plus a length check every caller must repeat
function pickWinner(entries: string[]): string {
  if (entries.length === 0) throw new Error("no entries");
  return entries[Math.floor(Math.random() * entries.length)];
}
```

### Choose a random winner from a non-empty list

```ts
type NonEmpty<T> = [T, ...T[]];

function pickWinner(entries: NonEmpty<string>): string {
  const winnerIndex = Math.floor(Math.random() * entries.length);
  return entries.reduce(
    (winner, entry, index) => (index === winnerIndex ? entry : winner),
    entries[0],
  );
}
```

When a plain `T[]` arrives, narrow it once.
The stronger type preserves the fact for later calls:

```ts
const isNonEmpty = <T>(arr: T[]): arr is NonEmpty<T> => arr.length > 0;
```

Represent even length as pairs:

```ts
type Pairs<T> = [T, T][];
```

Represent a time range with a start and duration:

```ts
// Don't: a comment holds the invariant
type TimeRange = { start: Date; end: Date }; // start <= end
```

### Parse a time range with nonnegative duration

```ts
import { z } from "zod";

const DurationMs = z.number().nonnegative().brand<"DurationMs">();
type DurationMs = z.infer<typeof DurationMs>;

const TimeRange = z.object({
  start: z.date(),
  durationMs: DurationMs,
});
type TimeRange = z.infer<typeof TimeRange>;
```

Parse `durationMs` through a nonnegative branded schema.
The brand prevents unchecked numbers from entering the range.
Keep `start` as `Date`.
Choose a representation that enforces the required invariant.
Derive other views with `pairs.flat()` or a `rangeEnd()` helper.

## Simplest total type

Do not strengthen a type that already supports total operations:

```ts
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0); // [] is 0, fine
```

Strengthen it when a use site otherwise needs `!`, `arr[0] as T`, or an impossible-case throw:

```ts
// Don't: partiality smuggled past the compiler
function newestSession(sessions: Session[]): Session {
  return sessions.at(0)!;
}

// Do: strengthen the input; the assertion disappears
function newestSession(sessions: NonEmpty<Session>): Session {
  return sessions[0];
}
```

Alternatively, return `Session | undefined` to make absence explicit.

## Let the schema prove the type

One schema owns the shape, and `z.infer` gives the type.
When the type exists first, annotate the schema with it. A schema that misses a field then fails to compile:

```ts
type User = { id: string; name: string };

const userSchema: z.ZodType<User> = z.object({ id: z.string(), name: z.string() });
```

When a cast looks necessary, find why inference fails:

- A discriminant is missing. Add it and use a union.
- The source is too wide, such as `Record<string, unknown>`. Narrow it.
- The data is untyped. Parse it with the schema that owns it.
- The claim needs a check of the value but no wider type. Use `satisfies`.

Narrow in this order: the discriminant, `in`, `typeof` or `instanceof`, then a guard that checks each fact it claims.
Parse wire formats with `ignoreUnknownFields`, so an older reader accepts a newer message.
Give persisted JSON a version, and handle its parse error.
Derive a type with `Pick`, `Omit`, `Awaited` or `typeof` before you write an interface.

## Zod 4 forms

| Write | Not |
|---|---|
| `z.email()`, `z.url()`, `z.uuid()` | `z.string().email()`, `z.string().url()`, `z.string().uuid()` |
| `z.guid()` for any 8-4-4-4-12 hex ID | `z.uuid()` for IDs that are not RFC 9562 UUIDs, such as all-zero test fixtures |
| `{ error: "..." }` | `{ message: "..." }`, `required_error`, `invalid_type_error` |

The method forms still run in Zod 4 but are deprecated.
`z.uuid()` checks the version and variant bits.
A fixture such as `00000000-0000-0000-0000-000000000001` fails that check and passes `z.guid()`.

## Compiler and linter

Put these flags in the shared base config, and turn none off in a package: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch` and `verbatimModuleSyntax`.
Use a union of string literals, not `enum`. Biome `noEnum` holds that.
Never apply the fix of Biome `useExhaustiveSwitchCases`, because it adds a `throw` with a TODO.
Log through the structured logger of the repo with an ID. Ship no `console.log`.

## Object arguments

Pass one object when two arguments have the same type, so a swap does not compile.
Keep positional arguments on a hot path, such as a tokenizer or a frame loop.
