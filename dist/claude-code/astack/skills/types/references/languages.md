# Native checks by language

## SQL

The database is the last writer, so it holds the same algebra. This is Postgres.

```sql
create type payment_status as enum ('pending', 'paid', 'refunded');
alter table payment add constraint paid_has_time check ((status = 'pending') = (paid_at is null));
insert into event (provider, id, body) values ($1, $2, $3) on conflict (provider, id) do nothing;
update payment set status = 'paid', paid_at = $2 where id = $1 and status = 'pending' returning *;
```

- A sum is an enum and one `check` that ties each state to its columns. Text with no `check` is no sum.
- A step is an `update` that names the old state. Zero rows means that the event was refused.
- A repeat is safe with a unique key and `on conflict`. Newest wins needs `where excluded.seq > t.seq`.
- Write the effect and its key in one transaction. A read and a later write lose an update, so lock the row or update in one statement.
- Money is `bigint` minor units or `numeric`, never `float`. Pass the time in, and keep `now()` for a default.
- Run each law from the tests of the repo against a local database.

## Other languages

astack writes no type checker for these languages. Turn on the native rule and run it in CI.

| | No escape hatch | Each case matched | Failure as a value |
|---|---|---|---|
| TypeScript | the astack type hook, Biome `noExplicitAny`, `noNonNullAssertion` | `const unhandled: never = x` under `tsc` | `eslint-plugin-functional` `no-throw-statements` in domain folders |
| Python | ruff `ANN401`, mypy `disallow_any_explicit` | `assert_never`, pyright `reportMatchNotExhaustive` | review. Return a union, and the match check covers it |
| Rust | clippy `unwrap_used`, `expect_used`, `as_conversions` | the compiler, and clippy `wildcard_enum_match_arm` against `_` | clippy `panic_in_result_fn` |
| Go | `forcetypeassert` | `exhaustive` for constants, `gochecksumtype` for sealed interfaces | `nilnil`, `errcheck` |
| Swift | SwiftLint `force_cast`, `force_try`, `force_unwrapping` | the compiler, with no `default` on an own enum | typed `throws(E)` or `Result` |

Four traps:

- `mypy --strict` turns on neither `disallow_any_explicit` nor `exhaustive-match`.
- pyright `standard` does not report a match that misses a case. `strict` does.
- `gochecksumtype` accepts a `default` as a full match until you set `default-signifies-exhaustive: false`.
- The named clippy rules are in the `restriction` group, so each one is opt-in.

In Kotlin, a sum is a `sealed interface`, `when` as an expression must match each case, and detekt `UnsafeCallOnNullableType` stops `!!`.
In Swift, use `@unknown default` only for a system enum, and a class only when a framework needs it.
In Go, seal a sum with an interface that has one unexported method, and give each case its own struct.
In Python, use a frozen dataclass for each case and join the cases with `|`.
