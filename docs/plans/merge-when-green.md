---
plan: merge-when-green
tier: standard
status: draft
home: repo
tracker: none
delegate: off
checkpoints: report
owner-gates: [production merge, hosted migration, money, legal, accounts, secrets, client messages, destructive resets]
execute: none
reviewed: 2026-12-22
---

# An owner can say "merge #12 when green" once, and the merge happens after CI ends

A verified merge grant in CoCode ends today at the first notification, so the owner must say it again.
Five PRs in a row in one thread needed a second message.
The CoCode merge tool gets a denial also with a valid grant. It had 27 denials, and 15 of them came on two days.

## Context

- Two gates end the grant. The prompt case of the merge guard saves `NO_GRANT` for a notification. The merge check needs the latest input to be the same owner message.
- A CI wake is a new run whose last input has the type `notification`. A relay, a delegated task and a scheduled prompt come in as `user_message`.
- `saveGrant` writes one file for each session. It holds no time, no repo and no thread.
- `pull_request_merge` of the server `cocode` takes `expectedHeadSha`, `number`, `repository`, `method`, `auto`, `stack` and `environmentId`.
- Step 1 moves D1 to D7 into ADR 0039.
- ADR 0011 is near the quoted share where the STE gate reads its accepted amendments, so this change gets its own ADR.

## Goal

Goal. A merge grant for named PRs stays valid through notifications until the owner holds it, the PR closes or 24 hours pass.
Decision. When does a merge permission of the owner end?
Done when. The fixture test sends "merge #12 when green", then a notification, then the merge of #12, and the merge passes. Today it exits 2.

## Scope

- In. CoCode sessions of Claude Code, the grant store, the owner input read, the merge guard, the PR read and the CoCode merge tool.
- In. One ADR, the session guard criteria, the `SessionGuards` model and the Shipping text.
- Out. Sessions outside CoCode. Their grant already stays through a machine prompt, as ADR 0011 D7 says.
- Out. Codex and Antigravity, a standing deploy approval, and each other MCP merge tool.

## Decisions

| # | Kind | Decision | Rejected | Door | Settled | Record |
|---|---|---|---|---|---|---|
| D1 | goal | A grant ends at a hold of the owner, at the merge or close of the PR, or after 24 hours | No time limit | two-way | user R1 | plan |
| D2 | decision | `pull_request_merge` of `cocode` passes under the same checks as `gh pr merge` | Only `gh` | two-way | user R1 | plan |
| D3 | rule | The grant covers later pushes only for a CI or review fix on that PR. Shipping states it, and no check proves it | All later pushes, or none | two-way | user R0 | plan |
| D4 | rule | The lasting grant holds only PR numbers of one repo. "merge when green" with no number resolves the one open PR of the branch, else it stays in its turn | A lasting grant for any PR | two-way | default | plan |
| D5 | rule | A later owner message keeps the grant only when it holds no word of a broad stop list. Each doubt ends the grant | Read only the fixed hold forms | two-way | default | plan |
| D6 | rule | At the merge, the newest owner message of the thread must be the one that the hook last read | Trust the file alone | two-way | default | plan |
| D7 | rule | The tool call must name `number`, `repository` and the full `expectedHeadSha`. `auto`, `stack`, `environmentId` and unknown keys keep the denial | Fill missing values from the thread | two-way | default | plan |

## Domain and effects

```domain
context Guards
agg  LastingGrant @ src/astack/pr/lasting-grant.ts: LastingGrant
inv  LG1 LastingGrant: a wake merges only a PR that a person named less than 24 hours ago, with no hold and no reopen since then
inv  LG2 LastingGrant: a relay, a delegate, a scheduled prompt and an unread owner message give a wake no grant
inv  LG3 LastingGrant: the CoCode merge tool merges only what gh pr merge can merge with the same grant
cap  OwnerRead [fs-read] @ src/astack/cocode.ts: ownerInput(read), ownerWake(read)
step nextLasting : (LastingGrant, OwnerPrompt) -> LastingGrant
step coversWake : (LastingGrant, WakeMerge) -> boolean
step coCodeMergeCall : unknown -> CoCodeMerge
law  L1 LG1 a hold, 24 hours, a reopen and another repo each end the grant   check: prop lasting-grant-ends
law  L2 LG2 only a notification wake of the same thread and session reads the grant   check: tla SessionGuards.MergeNeedsAuthority
law  L3 LG3 each denial of gh pr merge is a denial of the tool   check: prop cocode-merge-parity
law  L4 OwnerRead the read opens the database with no write   check: prop cocode-owner-read
rung R4
```

## Sessions

### S1 The owner says merge once, and CI can end later

State. now
Depends on. None.
Exit.
- Given "merge #12 when green" from the owner, when a notification wakes the thread, then the merge of #12 passes and the merge of #13 exits 2.
- Given that grant, when the owner writes "wait", then the next merge exits 2. When the owner asks "what is the status?", the grant stays.
- Given that grant, when 24 hours pass, or the PR closes and opens again, then the merge exits 2.
- Given a relay, a delegate, a scheduled prompt or an owner message that no hook read, when a merge follows, then it exits 2.
- Given a valid grant, when `pull_request_merge` names #12, its repo and its head, then it passes. Each denial of `gh pr merge` is also a denial of the tool.
Proof. `bun run check`

| # | Step | Wave | Lane | Files | Covers | Exit | Proof | Checkpoint |
|---|---|---|---|---|---|---|---|---|
| 1 | Write ADR 0039, the criteria and the model action with its negative control | W1 | integrator | docs/adr/0039-a-merge-grant-for-named-prs-lasts-through-notifications.md, docs/adr/README.md, docs/reference/session-guards.md, formal/SessionGuards.tla, formal/SessionGuards.cfg, formal/SessionGuards.md, CONTEXT.md | D1, D5, D6 | The mutant with no person check violates `MergeNeedsAuthority` | `bun run check:proof` | report |
| 2 | Add the pure rules of the lasting grant | W1 | integrator | src/astack/pr/lasting-grant.ts#nextLasting, src/astack/pr/lasting-grant.ts#coversWake, tests/astack/lasting-grant.test.ts | D1, D4, D5 | Each end condition has a row that failed first | `bun test tests/astack/lasting-grant.test.ts` | report |
| 3 | Read the wake and the newest owner message | W2 | integrator | src/astack/cocode.ts#ownerWake, src/astack/ports.ts, tests/astack/merge-guard.test.ts#wake-read | D6 | A relay, a delegate and a scheduled prompt give no wake | `bun test tests/astack/merge-guard.test.ts` | report |
| 4 | Save and read the lasting grant in the guard | W2 | integrator | src/astack/pr/grant-store.ts, src/astack/hook/handlers/merge-guard.ts#prompt, src/astack/pr/github.ts, src/astack/pr/merge.ts, tests/astack/merge-guard.test.ts#wake-merge | D1, D4 | The fixture of Done when passes | `bun test tests/astack/merge-guard.test.ts` | report |
| 5 | Admit the CoCode merge tool | W3 | integrator | src/astack/pr/cocode-merge.ts#coCodeMergeCall, src/astack/hook/handlers/merge-guard.ts#mcp, tests/astack/cocode-merge.test.ts | D2, D7 | The parity property holds, and `auto` keeps the denial | `bun test tests/astack/cocode-merge.test.ts` | report |
| 6 | State the rules in the Shipping text and the card | W3 | integrator | marketplace/plugins/astack/skills/mode/playbooks/shipping.md, marketplace/plugins/astack/skills/mode/references/card.md, marketplace/plugins/astack/skills/mode/references/routes.md | D3 | The word budget gate passes with no higher cap | `bun run budget` | report |

## How each step runs

The stop list of D5 is broad on purpose. A message ends the grant when it holds a negation, or one of these words.
The words are `wait`, `hold`, `pause`, `stop`, `cancel`, `revert`, `later`, `leave`, `first`, `before`, `until`, `instead`, `actually`, `after`, `myself`, `skip` and `except`.

A message also ends the grant when it names a merge and gives no new grant, except in a question. The full-stop run ends it too.
A new grant adds its PRs, and each PR keeps its own start time.
The denial of an ended grant names the cause and prints the exact words that give it again, such as `merge #12 when green`.

The hook reads the open PR of the branch only for a grant with no number. That read has the 4 second limit of `ghJson`.
A failed read keeps the grant in its turn. The repo comes from the origin of the project folder.
A PR link of another repo gives no lasting grant.

The card says that a bare "agree" never grants a merge. When a round recommends a merge, the reply prints the exact answer, such as `merge #12 when green`.
Each new word in a skill needs an equal cut in the same skill.

## Proof

- `bun run check` passes on Bun 1.4.3, the version that CI pins.
- A replay of the past owner prompts shows each prompt that keeps or ends a lasting grant.

## Risks

- The host can change its database. Then the read fails, and the grant ends with its turn, as today.
- A hold in unusual words can keep the grant. The broad list lowers that risk, and "do not merge yet" always works.

## Unresolved questions

1. Does a harmless message, such as "what is the status?", keep the permission? Recommended. Yes, and each message with a word of the stop list ends it, because a doubt must end a merge permission (principle boundary-discipline). Rejected. End it at each message, which brings back the second merge message. Settles. D5.
2. Does "merge when green" with no number cover the one open PR of the branch? Recommended. Yes, and with no such PR it stays in its turn, because a lasting permission for any PR is too wide (principle type-system-discipline). Rejected. Always ask for a number. Settles. D4.
3. Does a wake need proof that the hook read your newest message? Recommended. Yes, because a missed "wait" must end the permission (principle prove-it-works). Rejected. Trust the saved file alone. Settles. D6.
4. Must the merge tool name the PR, the repo and the exact commit? Recommended. Yes, and automatic and stacked merges keep the denial, because the tool otherwise picks the PR itself (principle boundary-discipline). Rejected. Fill in missing values. Settles. D7.
