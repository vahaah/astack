# Subagents

Work directly unless the user or repo requests delegation and the host permits it.
Use the host model and native tools by default. Respect explicit provider, model, budget and isolation choices.
Report an unavailable requested capability. Never substitute another provider or model without permission.

## Brief

Give each worker a goal, scope, permitted effects, check and return format, in [astack language](language.md).
Tell a read-only reviewer to change nothing. Protect private data and unrelated work.
When the repo uses [ChangeProof](change-proof.md), assign its steps and share the relevant [record](../../astack-pr-review-hardening/references/proof-contract.md).
A summary describes intent only. Keep the evidence with the result.

| Need | Procedure |
|---|---|
| Prompt | For an astack delegate, give the mode folder with `SKILL.md` and `references/worker.md`. Otherwise give the scope directly |
| Isolation | Use one writer per branch. Supply a complete patch or a reachable commit to each isolated worker |
| Cross-family reviewer | Only for an explicit external review with permission, see `astack-arena references/external-seats.md`. Values include `codex`, `codex:<model>`, `gemini`, `gemini:<model>`, `cursor-agent:<model>`, `claude` and `claude:<model>`. For a trusted Gemini checkout, the read-only example is `gemini --approval-mode plan --skip-trust -p "<prompt>"` |

## Commands in a worktree

Record the branch, working tree and stashes before splitting work.
Use the assigned worktree root. If the host requires separate calls, run one plain command per call.
Keep logs and scratch files outside the checkout.

## Follow up

Use native completion events. Do not start a second writer while the first can still edit the branch.
Check each diff and verify the evidence before integration. Report missed work, failures and scope changes.
