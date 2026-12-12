# Coding

Apply these rules in every repo. Before code or review, load `astack:coding-rules` when installed. The ticket owner runs `astack:coding-guide`. Use `/astack:write-ticket` for tickets and `/astack:write-docs` for docs and PRs.

## Change

- Plan work that needs a decision before code with `/astack:plan`, and build its `now` session with `astack session start <plan>`. When that PR merges, run `/astack:plan <slug>` once, on the next session branch.
- Make the smallest change that meets the acceptance criteria. Put what you find outside the scope fence, the files the change must edit, in a ticket.
- Match the repo's code patterns, but never copy its comments. Finish someone else's migration only on lines you already change. When you replace an internal API, move every caller and delete the old one in the same PR. When that is too wide for one PR, plan it with `/astack:plan` as expand, migrate, contract.

## Root cause

- Reproduce the failure first, then fix its cause and every instance of the same pattern inside the scope fence.
- These are not fixes: a guard where it crashed, a catch that swallows the error, `as any`, `!` and a suppression. A retry, a sleep, a longer timeout, a skipped test, a weaker assertion and a regenerated snapshot are not fixes either. A new gate's baseline or ignore list of current findings is a suppression too. Fix them, or ask once with the count and an expand, migrate, contract plan.

## Composition and side effects

- Type each step. List reads, writes, clock, network and process calls in order.
- Compose pure functions directly. Pass only success to the next step. Keep the first error.
- Test identity and associativity against both result and ordered effects. Never reorder writes on that basis.
- Fail before and after a write. Check what persists and what a retry repeats.
- Link invariants to tests and model actions. State bounds and show a counterexample.

## Types and edges

- Parse data where it enters the system: requests, env, files, database rows unless generated types are checked in CI, third-party responses. Trust the types inside.
- Use `unknown`, not `any`. Do not cast or write `!`. Parse, narrow, or check with `satisfies`. Derive types from the schema that owns the shape.
- Model alternatives as a discriminated union, and end each switch on it with a `never` check. `astack:types` holds the full type and FP rules.
- Keep business rules in pure functions. Do I/O at the edges.

## Reader load

- Inline a wrapper with one caller, an adapter with one implementation and no test fake, and a pass-through layer. Keep a layer that a repo test or lint enforces.
- Keep one source of truth per value, in tests too. If a name needs a comment, rename it.

## Tests and gates

- Call the public interface. Assert the exact result. Name the behavior in the test.
- Cover plausible defects once per class and test the boundaries. Skip guarantees of tooling, getters, pass-throughs and restated constants.
- For a surviving mutant or a review request, name the realistic defect before adding a test.
- For bugs and review findings, use a test at a cheap seam, else a script or transcript. Never commit transcripts. Run the failing check before the fix. Record its output. Then commit the test or script together with the fix, so every commit is green. The PR's Verification shows the failing run first, then the passing run. Each finding owns its commits. No commit holds two findings.
- Start features with a failing test at the agreed seam. Ask for a missing seam. If nobody can answer, name the ticket seam in the report.
- Run lint, types, tests and doc checks. Report counts and skips.

## Comments

- Write no comments by default. Use names, types, tests and ADRs.
- The comments rule decides which comments stay. Never shorten a comment to pass the hook.
- A kept comment takes at most 2 lines, or 12 for a doc comment on a public API. A legal or license header keeps its full text and has no length limit. A public API is an export that other packages import from its package's entry point, or an HTTP or RPC route that clients call. Put a longer reason in a name, a type, a test or an ADR.
