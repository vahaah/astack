---
name: "astack-no-comments"
description: "Audit comments against repo rules or remove comments within an agreed scope."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# No comments

Use the requested files or the diff against the actual base. Include relevant working tree changes.
For review only, report findings without editing. Follow repo rules before the fallback keep list.

Keep patterns are exact exceptions.
Collect caller patterns and `commentKeep` from the repo-root `.astack/profile.json`.
Apply them as extra keep clauses.
A comment survives when one of its lines matches a pattern, with or without its comment marker.
Use the rules in `astack-comment-judge` when available, or `astack-coding-rules` under Write no comments.
Review directly unless the task calls for an independent judge.

## Steps

1. Read each changed comment with its code. Preserve licenses, public contracts and verified external constraints.
2. Trace claims and suppressions to the relevant rule or caller. Flag safety suppressions and any workaround that hides a defect.
3. In cleanup mode, remove redundant comments only within scope. Preserve a constraint until the code or tests express it.
4. Verify the diff for unintended code changes. Report deletions, exceptions and unresolved risks.
