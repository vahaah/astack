### Autonomous run

You own the exit condition.
Define done before you start.
Drive the task to that condition without stopping.
Use this playbook also for a large migration, for unattended work and when no narrower playbook fits.

1. State a checkable exit predicate before the first iteration. Examples include green tests, a fixed repro, all N PRs merged, or zero pixel difference. Evidence must be able to disprove it. A request to try harder is not a predicate.
2. Design the phases before a long run. Scale the proof to the risk. A choice that is hard to reverse or has a broad impact needs more proof. Test the riskiest unknown first. Build the verification driver first. Its first run records the unchanged baseline.

   For a design that is hard to reverse, compare two shapes under Exhaust the Design Space. For requested parallel work, isolate each writer. Show the phases, scope and tradeoffs. Use one checkpoint before a run of several hours.
3. Follow the host waiting rules and use native events. See `references/paths-and-wakeups.md` for options.
4. Make the smallest change that the evidence justifies. Check the result before the next step.
5. Fix problems within scope. Report other findings without opening additional PRs or tickets.
6. When the task requires a decision trail, use `references/decision-trail.md`.
7. Give each unit the verdict `VERIFIED`, `NOT VERIFIED` or `INCONCLUSIVE`. `INCONCLUSIVE` is not a pass. When a check passes with less work than you expect, examine how it observes. Verify any delegated result. Correct a wrong check in its own change. Never bypass it.
8. Stop when the predicate holds on the real product. A plateau is not a stop condition. Continue with a different approach to get past it. Report a real dead end instead of repeating work without progress. Never relax the predicate to claim success.

#### Reply

Give the exit condition and iteration count.
Name what landed and what you discarded, with each negative result.
When a trail exists, include it. Report the final predicate state, the proof level and the trail path.
