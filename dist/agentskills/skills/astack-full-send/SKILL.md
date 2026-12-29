---
name: "astack-full-send"
description: "Deliver a requested change through the repo workflow, including a merge when permitted."
license: "MIT"
metadata:
  astack-version: "0.8.0"
  source: "astack"
  disable-model-invocation: "true"
---

# Full send

Follow the user request, repo rules and host permissions through delivery.
Keep explicit limits on testing, edits, publishing and merging.
A request for "full stop" ends with an open PR. For review only, return findings without changes.

1. Check the working tree and the current PR through native tools. Preserve unrelated work.
2. Finish the smallest change that meets the goal. For a bug, reproduce it before and after the fix.
3. Exercise the changed behavior and run relevant repo checks. For UI work, use a supported driver.
   Run independent review or ChangeProof only on request or under repo rules. For a requested `astack-sol-loop`, read it by path.
4. Create or update the PR with `references/create-pr.md` of `astack-mode`.
   Respect any requested draft state.
5. Follow the host checks and reviews with `playbooks/babysit.md` of `astack-mode`.
   Verify findings before changing code. Run the affected checks again after each fix.
6. For landing, follow `playbooks/shipping.md` of `astack-mode`.
   Check the actual base branch policy and the current head. Keep host protections in force.
   "Full send" is no approval for `merge.authority: turn`.
   Without a required approval or action, leave the PR open and explain the blocker.
7. Report the PR link, final head, verification and remaining risks. Confirm any merge with its commit and target branch.
