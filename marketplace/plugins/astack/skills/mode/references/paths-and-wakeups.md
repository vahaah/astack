# Paths and wakeups

## Programme state

The plan, `astack board <index>`, the tracker and git hold the programme state.
Keep no copy of it in a file of your own.

## Store

For a requested local trail, use the existing store. The store at `~/.local/state/agent-store/<repo slug>/` holds decision trails, agent records and resume notes.
When a file is not there, read `~/.local/state/pstack/<repo slug>/`.
Append to an old file in place.
Give Edit and Write its absolute path, with `~` expanded to `$HOME`.
It stays outside the Claude Code config directory, where each write prompts.

Build the repo slug from the main worktree's absolute path.
Replace every character other than a letter or digit with `-`.
An example is `-Users-me-src-app`.
Every worktree of the repo shares this store.
It outlives the session.
Never keep state that a later session needs in the session scratchpad.
Pass absolute store paths to agents.

## Session history and worktrees

Use native history tools only for the assigned task. Keep unrelated sessions private.
Use `git worktree list` to locate worktrees and protect active sessions.

## Wakeups

Follow the current harness's waiting rules before using these mechanisms.
Use its managed watcher when those rules require one.
Do not add a second polling loop around a managed watcher.
A host wake that carries only a deploy-preview comment or a review-bot status of `Running` needs no action.
End the turn after such a wake.

Use native completion events for pending work.
Where the host permits it, `astack watch-pr --pr <n> --timeout <seconds>` watches a PR through `gh`.
