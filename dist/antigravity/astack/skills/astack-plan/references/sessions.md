# Sessions

Use this protocol for a requested astack session. Follow repo rules and task limits on commits, PRs and publication.

## Start

```sh
astack session start <plan> [<session>] [--base <ref>] [--prefix <name>] [--ultracode]
```

- Give the brief for a programme. Start picks `now` and saves the branch and base in `<git common dir>/astack/plans/<slug>/session-<handle>.json`.
- Start from the target branch. `--base` overrides plan `base:`, then `origin/HEAD`. Checkpoints read the recorded branch across worktrees.
- Use native tracker tools for authorized ticket updates.
- Record `git status --porcelain` and `git stash list` before fan-out. Use a separate worktree.

## Run each wave

1. Read the wave steps from the steps table.
2. Work in sequence by default. For requested parallel work, use the host tools and `astack-mode references/subagents.md`.
3. Give each writer its scope, covered decisions and completion checks.
4. Land step commits in plan order on the session branch, run scoped gates after each commit, and resolve conflicts.
5. Run migrations, database tests and `integrator` lane steps in the main thread. Keep one editor per hot-file region in a wave.

## Protocol of one step

1. Check the requested outcome and any approval checkpoint.
2. Implement the step and run applicable tests, lint and type checks.
3. For requested reviews, reproduce and recheck each blocking finding. Respect configured iteration limits.
4. For an assigned regression control, restore the guarded defect and confirm the test fails. Remove the defect and confirm the test passes.
5. Commit with a subject carrying the handle, such as `S1 step 3 stream rows`.

## Checkpoints

```sh
astack session checkpoint <plan> [<session>] --summary <file|-> [--steps 3,4 | --wave W2] [--gates "<counts>"] [--proof <log>] [--screenshot <file>] [--pr <n>]
```

- `--summary` takes 10 lines or fewer. `--proof` embeds the last 20 lines of the red-green-red log, never its path.
- When authorized, post checkpoints to the session PR. Include `Part of <keys>` when required.
- Push before posting.
  Run `astack check pr-head` before you act on a PR, with `--pr <n>` for a named PR. Go on only after exit 0 with an `ok:` last line or exit 3 with a `no_pr:` last line.
  A failure of `gh pr view` is an error, not a missing PR. Print it, and stop.
  Post only on a PR whose `headRefName` in `gh pr view <n> --json headRefName` is the session branch.
- Compare work against covered D rows and stop if a step breaks a row.
- `report` continues at once, unless a stop above applies. `approve ui`, `approve one-way`, or `checkpoints: approve` waits for the owner.

## Hand-off and resume

```sh
astack session handoff <plan> [<session>]
astack session resume <plan> [<session>] [--tracker <file|->]
```

- The hand-off comment has 4 lines: the branch and PR, the steps done, the next step and the resume command, with no question count.
- Post only on the PR or ticket that the user or repo specifies.
- On another clone, check out the branch and pass `gh pr view <branch> --json number,body,comments` via `--tracker` so resume reads commits and checkpoints.
- For "pause", follow Pause and close in `upkeep.md`.

## Finish

1. Run the whole-work proof from `## Proof` on the session branch. It can fail before the last session, but the session `Proof.` must pass.
2. Move durable facts to ADRs or tests.
3. For a requested PR, use native tools. Respect a request to keep the PR in draft.
   When the task includes a ready PR, use these steps.
   Rewrite the PR body for the final state. Keep any required `Part of` line. For the astack GitHub workflow, run `astack check-pr <file>`, then `gh pr edit <n> --body-file <file>`. Mark the PR ready.
   For a merge in scope, follow `astack-mode playbooks/shipping.md`.
4. After each merge except the last, run `/astack-plan <slug>` once for the session boundary in `upkeep.md`.
