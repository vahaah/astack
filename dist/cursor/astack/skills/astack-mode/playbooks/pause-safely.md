### Pause safely

You own a clean stop.
Leave a checkpoint that a new agent can resume without this context.
This playbook requires an explicit pause.
Do not pause on "keep going", "going to bed, keep going", or "don't stop".

1. Stop at a safe boundary. Finish the current atomic step or back out of it. Start nothing new. Use native tools to stop active workers.
2. Take no irreversible action to pause. If this work has no PR or push, do not create either to pause.
3. Preserve existing edits. A pause alone permits no commit, push or PR.
4. Give a resume note with the goal, current branch, progress, checks, risks and next step.
   Write a file only when requested. Link any existing trail.

#### Reply

State your current point in the loop.
Separate what is on disk from what remains only in your context.
Give paths instead of diff dumps.
Name the commits that you made and whether the tree is clean.
State the first action on resume.
