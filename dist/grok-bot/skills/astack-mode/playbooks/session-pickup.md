### Session pickup

You own the resume point.
The plan, the tracker and git hold the state.
A transcript, a remote session or a PR thread is a lead that git, the PR or the plan must confirm.

1. Read the current state through "Read the state" of `references/resume.md`.
2. Locate the prior trail for leads on recent decisions. Use this repo's local transcript directories from Transcripts in `references/paths-and-wakeups.md`. Do not glob across `~/.claude/projects/*/`. That crosses workspace boundaries and reads private chats from unrelated projects. A pushed branch or PR can also hold leads, including one from a remote session. Assign a long transcript to a subagent and keep its reduced timeline in the main thread. Follow Guard the Context Window (`astack skill-path astack:principles references/guard-the-context-window.md`). Choose each subagent's model and effort through the Subagents rules.
3. Compare completed and pending work against the plan, git log and git diff. Confirm each lead from the trail against the repo, the PR or the plan. Name the resume point without repeating work that git and the plan already show as done.
4. Route the remaining work to its matching playbook. Choose whether to continue execution or ship a finished recommendation. Other choices are to ratify or override a prior conclusion, or do a postmortem of a failed run. The pickup playbook ends here. The routed playbook owns the remaining work.
5. Verify the inherited claims against the original goal on the real artifact. Follow Prove It Works (`astack skill-path astack:principles references/prove-it-works.md`). A passing prior self-report is not proof.

#### Reply

State where the prior agent stopped.
Name what git and the plan confirmed and what you repeated.
Give the resume point and outcome.

#### Take over the work of another person

Use this part when the owner asks you to take over a PR, a branch or a thread.
Finish the original goal of the other person or agent. Do not defend code only because another agent wrote it.

1. Rebuild the state with steps 1 to 3, with the review findings and the later corrections of the owner.
2. By default, open a replacement PR. Start a new branch at the original head, or cherry-pick the original commits. Add your fixes as separate commits.
3. When the owner asks for a continuation in place or on a stack, do that instead.
4. Change, close or merge the original PR only with the permission of the owner. Never force-push its branch.
5. Update the new branch with `references/refresh.md`. Before its first push, a local rebase is also correct.
6. Change only what the goal needs. Reproduce the original failure yourself. List each unproven claim in `## Verification`.
7. Read the source PR again. File with `references/create-pr.md`, and never update the original PR there. When the duplicate-pr hook denies `gh pr create`, stop for the owner. Never go around it with REST.
8. Then babysit the PR with `playbooks/babysit.md`.

Keep the credit of the first contributors:

- Keep the git author and the co-author trailers of each original commit.
- Add a `Co-authored-by:` trailer only for an identity that `git log` shows. Never guess an email.
- In `## Why`, name the original authors in one sentence, and link the original PR.
- On a squash merge, copy the human author and co-author trailers into the squash body.
- An attribution of a model does not replace the credit of a contributor.

In the report, name what you inherited and changed, the proof and the credit.
