# Native checks by language

astack writes no type checker for these languages. Turn on the native rule and run it in CI.

| | No escape hatch | Each case matched | Failure as a value |
|---|---|---|---|
| TypeScript | the astack type hook, Biome `noExplicitAny`, `noNonNullAssertion` | `const unhandled: never = x` under `tsc` | `eslint-plugin-functional` `no-throw-statements` in domain folders |
| Python | ruff `ANN401`, mypy `disallow_any_explicit` | `assert_never`, pyright `reportMatchNotExhaustive` | pyright `reportOptionalMemberAccess` |
| Rust | clippy `unwrap_used`, `expect_used`, `as_conversions` | the compiler, and clippy `wildcard_enum_match_arm` against `_` | clippy `panic_in_result_fn` |
| Go | `forcetypeassert` | `exhaustive` for constants, `gochecksumtype` for sealed interfaces | `nilnil`, `errcheck` |
| Swift | SwiftLint `force_cast`, `force_try`, `force_unwrapping` | the compiler, with no `default` on an own enum | typed `throws(E)` or `Result` |

Four traps:

- `mypy --strict` turns on neither `disallow_any_explicit` nor `exhaustive-match`.
- pyright `standard` does not report a match that misses a case. `strict` does.
- `gochecksumtype` accepts a `default` as a full match until you set `default-signifies-exhaustive: false`.
- The named clippy rules are in the `restriction` group, so each one is opt-in.

In Swift, use `@unknown default` only for a system enum, and a class only when a framework needs it.
In Go, seal a sum with an interface that has one unexported method, and give each case its own struct.
In Python, use a frozen dataclass for each case and join the cases with `|`.
