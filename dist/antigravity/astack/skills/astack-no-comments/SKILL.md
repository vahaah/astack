---
name: "astack-no-comments"
description: "Read before you remove or judge code comments. Gives the list of comments that stay."
license: "MIT"
metadata:
  astack-version: "0.9.0"
  source: "astack"
---

# No comments

Use requested files or the diff against the actual base. Include relevant working tree changes.
For review only, report findings without editing. Follow repo rules before the fallback keep list.

Apply caller patterns and `commentKeep` from the repo-root `.astack/profile.json` as extra keep clauses.
A comment within the line limit survives when one line matches a pattern, with or without its marker.
Use the `astack-comment-judge` rules when available, or `astack-coding-rules` under Write no comments.
Review directly unless the task calls for an independent judge.

## Steps

1. Read each changed comment with its code. Preserve licenses, public contracts and verified external constraints.
2. Trace claims and suppressions to the relevant rule or caller. Flag safety suppressions and any workaround that hides a defect.
3. In cleanup mode, remove redundant comments only within scope. Keep the comment of a constraint until a type or test holds it. Encode it when scope permits.
4. Verify the diff for unintended code changes. Report deletions, exceptions and unresolved risks.
