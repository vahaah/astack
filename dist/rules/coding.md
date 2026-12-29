# Coding

Follow the user and repo instructions. Use native tools and the existing workflow.
Use `astack:coding-rules` for examples when helpful.

Think in Haskell in each language, and write the idioms of the repo.

- Alternatives are a sum, and facts that hold together are a product. Match each case. Use no escape hatch, such as `any`, a cast or `unwrap`.
- `parse :: Unknown -> Either E A` runs once, at the edge. `step :: S -> Event -> Either E S` is pure and total. Effects stay in a thin shell.
- Name a lawful value by its mathematics, such as `UsageMonoid`, and prove it by its laws. No law, no name.
- Chunks need associativity, any order needs commutativity, and a repeat needs `a <> a = a`. Test the law with ties, zeros, fractions and duplicates.
- The database holds the same algebra. A `check` ties each state to its columns, and a unique key with `on conflict` absorbs a repeat. A step is an `update` that names the old state.
- A small change stays small. Plain code needs no structure. `astack:types` has the full map.

Work the change.

- Check the requested outcome and protect unrelated work.
- Match local conventions. Keep one source for each rule or value.
- Parse external data at the boundary. Keep side effects visible and handle failures explicitly.
- For a bug, reproduce the failure and fix its cause. Keep the checks that reveal the defect.
- Test observable behavior and relevant failure cases. Run the applicable repo checks and report any limits.
- Follow the repo rules for commits and PRs. Apply the following commit procedure for requested astack hardening.
  Run the failing check before the fix. Record its output. Then commit the test or script together with the fix, so every commit is green. The PR's Verification shows the failing run first, then the passing run. Each finding owns its commits. No commit holds two findings.

## Comments

Use the repo conventions. For an astack comment review, apply the keep list in the comments rule.

- A kept comment takes at most 2 lines, or 12 for a doc comment on a public API. A legal or license header keeps its full text and has no length limit. A public API is an export that other packages import from its package's entry point, or an HTTP or RPC route that clients call. Put a longer reason in a name, a type, a test or an ADR.
