# Autopilot-stack

Use this procedure for dependent PRs. Use `playbooks/autopilot-full.md` for independent work.

1. Check the actual base and head of each PR with the host.
   Set each child base to the branch it builds on. Keep independent changes on their own bases.
2. Coordinate changes to the stack in one place. For parallel work, give each writer a branch and a scope.
   Check for other writers before updating a branch. Protect uncommitted work and remote changes.
3. Apply the repo checks from the bottom of the stack to the top.
   Use hardening only when requested or configured.
4. When the task includes landing the stack, follow `playbooks/shipping.md` for each PR in order.
   Verify the new base and current head after each merge. Stop at the first blocked dependency.
   For a request to prepare the stack only, leave the PRs open.

Link the root and tip. Give the result for each PR and name any remaining work.
