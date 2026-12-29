# Long-term upkeep

## Resume

The plan, trail, tracker and git hold state, never a transcript. Never ask a settled question again.

1. Run `astack check-plan <file>` and read `delegate`, `checkpoints` and `owner-gates` (`delegate: on` keeps the grant).
2. Run `astack session resume <plan>` when a session record exists and follow its prompt.
3. Read relevant tickets, comments and open programme decisions through the available tracker.
4. When `home` is `linear` or `github`, read the tracker copy as the plan.
5. Read the trail with `astack plan trail <slug>` and log the `start` row (unattended resume stops here).
6. Read `git log --since=<reviewed>` on the plan and the `now` session Files.
7. After `git fetch`, take the first branch that applies:
   - The `now` PR merged, and a next session branch exists. Continue that branch, with no second boundary.
   - A D row that the `delegate` grant does not settle has `default` under `Settled`. Hold one round, and record each answer as `user R<n>`.
   - The PR of the `now` session merged. Run the session boundary.
   - A divergence trigger fired. Run Diverge.
   - A programme has an open decision. Settle the first one.
   - Otherwise report the next step and start command.

Update `reviewed` to today when a resume edits the plan.

## Session boundary

Skip it after the last session.

1. Run the session proof on the real artifact and log a `boundary` trail row.
2. Compare what merged with the steps and Exit. Read `astack:how` by path if the shape moved.
3. Collapse the session to its `done` form in `template.md`. Graduate durable D rows to ADRs (`astack:write-docs`) or delete rows now held by tests or types.
4. Hold one round (at most 7 questions) on moved premises, fired risks, concrete fog and the next execution grant.
5. Promote `next` to `now`, run S5 for the new `next`, update `reviewed`, and run `astack check-plan --base <last plan commit> <file>`.
6. For authorized commits, keep boundary edits on the next session branch. Include them in any required proof.
   Use `astack session handoff` when moving to another session.

## Milestone exit

Run when every session of the `now` milestone merged.

1. Freeze merges, run all gates on a fresh stack, and walk each journey as a real persona.
2. Show the demo on the real system with the milestone Proof command.
3. Post a health update only when the request includes tracker writes.
4. Set `State. exited`, promote the next milestone, and commit on the next session branch. Respect the requested delivery scope.

## Diverge

Triggers:
- A gate or ticket fails twice, or proof moves away from Exit twice.
- A rejected option becomes necessary, or unapproved follow-up tickets appear.
- A premise falsifier fires, or a worker leaves the sketch.

1. Before a third attempt, write the shared premise and read `astack:principles references/attack-the-premise.md` by path for its premise test.
2. Edit `delegated`, `evidence` or `default` rows in place, and log a `diverge` row.
3. Owner calls: re-grill a changed subtree (`Superseded by` and superseding ADR), or replace the plan with `supersedes:` and delete the old file in the same PR.

## Pause and close

"pause" stops the work. Preserve current edits and give the handoff. Do not push, commit or change `status` for a pause alone.

The last session PR carries the close. Compare planned and merged sessions, count superseded rows and fired risks. Send each lesson to its home, and delete the plan. Follow `astack:mode playbooks/reflect.md` only on request.
