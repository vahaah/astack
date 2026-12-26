### Worktree and simulator cleanup

1. Limit cleanup to the requested worktrees. Check disk use and run `git worktree list`.
   When available, use `scripts/worktree-audit.sh` with `-b origin/<branch>` for a different base.
   The script reads paths from `git worktree list`. Treat each recommendation as a lead.
2. Use the host session list and repo state to identify live work and resumable work.
   Keep active worktrees, open PRs, branches with unmerged changes and any worktree the user wants to retain.
3. Check each remaining candidate for active writers and related sessions. Keep the worktree if its status remains unclear.
4. Check staged, unstaged, untracked and ignored files. Name files at risk. Do not discard uncommitted work.
5. For confirmed clean candidates, use `git worktree remove <path>`. Do not force removal after a refusal.
   Keep branch refs. Verify the remaining worktrees and disk use.
6. Limit simulator and cache cleanup to explicit requests. Preserve unrelated user data.

#### Reply

Give `df -h /` before and after the cleanup.
State the space reclaimed and the worktrees pruned.
Give one line for each worktree that you held back.
Name its active chat or uncommitted work as the reason.
