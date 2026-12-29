# Stages

Use these stages for the durable astack plan format.
Work directly with the repo tools. For requested parallel work, use the host model and `astack-mode references/subagents.md`.
Keep planning read-only when the task requires it. Describe proposed writes in the plan.

## S0. Intake, main

1. Parse work, slug, plan path or ticket key, plus `--tier` and `--afk`.
2. Check for an existing plan with `astack check-plan --brief`, the plan folder and the tracker. Switch to `upkeep.md` when one exists.
3. Read `plan` in `.astack/profile.json` (`dir`, `glossary`, `adr`, `branchPrefix`, `wip`).
4. Run `astack plan attended`. On `unattended`, follow `unattended.md`.
5. Use the stated goal and decision. Ask only when the outcome remains unclear.
6. Read `references/sharpen.md` and apply it.
7. Write `Goal.`, `Decision.` and `Done when.` (show false today when cheap).
8. Propose a tier with signals (`SKILL.md`) and a two- to four-word kebab-case slug.
9. Log `astack plan trail <plan> start "<what>" "<why>" "<session pointer>" open` when writes are allowed.

Exit. One-sentence goal, decision named, done check false today.

## S1. Facts

Trace affected subsystems, tests, prior decisions and failed attempts. Read `astack-how` or `astack-why` by path when useful.
Check external facts against primary sources. Keep relevant pointers and sort questions with `routing.md`.

## S2. Decisions

Ask only unresolved questions that change the outcome. Use native tools or `astack-grilling` for an interview.
Record answers as `user R<n>` rows and log them when writes are in scope.
Verify factual claims against available evidence.

## S3. Words and context, main, during each round

1. Use `astack-domain-modeling` for ambiguous terms. Update the glossary only within scope.
2. Name the context from the `CONTEXT.md` contexts card that owns the change, ready for the `domain` block.
3. Add each used term to frontmatter `terms:`.
4. Offer an ADR only when the three tests of `astack-domain-modeling ADR-FORMAT.md` hold. Log it, and cite it as `NNNN.Dn`.

Exit. Each `terms:` entry is in the glossary, the card context is named, and one-way rows cite an ADR or question.

## S4. Design and domain block

A plan with no code path has no `domain` block.

1. Compare designs when the work adds a module, seam or schema. See `astack-codebase-design references/architect.md`.
2. Test assumptions with an authorized prototype when useful. See `astack-mode playbooks/prototype.md`.
3. Record the selected design, rationale and remaining questions. Stop before implementation.
4. Draft `## Domain and effects` with one `domain` fence from `astack check-plan --template=domain`. Compose typed steps into flows with `>=>`. Name each capability and error. For each write, give a law and a failure test. State what a retry may repeat.
5. Name each structure that a step relies on, such as `UsageMonoid`, and plan its row in `.astack/laws.json`. For a state machine with retries or two writers, plan a TLA+ model and its step table.

## S5. Sequence and step links, main

Cut vertical slices, put subtraction and shared types first, and use expand, migrate, contract for wide refactors.

1. Cut sessions (usually one PR for standard tier) and steps ordered by value.
2. Give each step `Exit`, `Files`, `Covers` and `Checkpoint` (`approve ui`, `approve one-way`, or `report`).
3. For a code plan, link each `step` in the `domain` block to one `Files` cell `<module>#<name>`.
4. Group parallel steps into waves with lanes. Put migrations, database tests and shared hot files in `integrator`.
5. Keep one editor per hot-file region in each wave.
6. Set states (`now`, `next`, `later`) and record `Baseline.` from running `Proof.` on trunk.

Exit. `astack check-plan` passes, every block step links one `Files` cell, and the first session can start now.

## S6. Spec review and laws

1. Check the plan against the goal with `references/spec-review.md`.
2. Add `## Premises` with falsifiers. Read `astack-principles references/attack-the-premise.md` by path when recall found failed attempts.
3. Give each `inv` and write `cap` in the `domain` block a `law` whose `check:` runs on code. Let `astack check-plan` derive the rung.
4. Apply facts and send open product or risk calls to the final round.
5. Judge the nine gates and log each pass as a `gate` trail row (or fail, n/a or waiver under `## Gates`).

| Gate | Passes when |
|---|---|
| foundational thinking | Shared types, helpers and shape precede features |
| subtract before you add | Dead code leaves before new code lands |
| sequence verifiable units | Each step ends green and verifies alone |
| outcome-oriented execution | Each session gives visible behavior |
| migrate callers then delete legacy APIs | Replaced APIs leave with caller migration |
| exhaust the design space | Forks compared two or more distinct shapes |
| prove it works | Proofs run on the real artifact |
| attack the premise | Premises have falsifiers and prior failures counted |
| interrogate | Properties have obligations and no owner choice is open |

Exit. Spec review passes, each `inv` and write `cap` has a code law, and `astack check-plan` passes.

## S7. Tracker, main

Update the tracker only when the request includes it.
- standard: nothing new (`astack session` writes status and hand-off during build).
- programme: file the map issue and each `Binds.` decision issue through `astack-write-ticket` when asked, then write keys back with `astack plan keys <plan>` (`tracker.md`, `programme.md`).

Exit. Tracker holds only what the tier allows.

## S8. Hand-off, main

1. Record remaining decisions and report the next action.
2. Keep `execute: none` until the user authorizes the session.
3. Run `astack check-plan --strict <file>` before activation. Resolve failures.
4. Commit the plan and related documents only when the task includes commits.
