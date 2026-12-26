# 0039. A merge grant for named PRs lasts through notifications

Status: Superseded by 0043
Date: 2026-12-22
Ticket: none
Supersedes: none
Amends: 0011 D4 and 0011 D7

## Context

In CoCode, a CI result wakes the thread with a new run whose last input is a notification.
The merge guard dropped the turn grant at that prompt. It also needed the latest input to be the owner message of the grant.
So "merge #12 when green" never merged after CI ended, and the owner had to say it again.
Five PRs in a row in one thread needed a second message.

The guard also denied the CoCode tool `pull_request_merge` with a valid grant, as ADR 0011 D4 says for each MCP merge tool.
That tool had 27 denials, and 15 of them came on two days.

A read of the 25 newest threads found 120 owner messages. 6 of them had no turn item yet, because they waited in the queue.
So a check of the turn items alone misses a "wait" that the owner sent while the agent works.

## Decisions

### D1. A grant for named PRs lasts until a hold, a close, a reopen or 24 hours

The rule applies to Claude Code in a CoCode session. Elsewhere, ADR 0011 D7 stays as it is.
The guard keeps the PR numbers, the repo, the start time of each PR and the last owner message that it read.
A notification wake can then merge a kept PR. Each other check of the merge stays the same.

The PR read gives the time when the PR opened and the time of its last close or reopen.
A PR that is newer than the grant gets no merge from it. With no PR times, the lasting grant does not count.

### D2. The CoCode merge tool passes under the same checks as gh pr merge

`pull_request_merge` of the server `cocode` passes in a CoCode session of Claude Code when `gh pr merge` passes.
The call must name `number`, `repository` and the full `expectedHeadSha`, and the PR must have that head.
`method` can be `merge`, `squash` or `rebase`.
`auto`, `stack`, `environmentId` and each unknown key get a deny, because the tool then picks a PR, a machine or a later head.
Each other MCP merge tool keeps the deny of ADR 0011 D4.

> Amended 2026-12-25: `stack: true` passes when GitHub lists the PR in a stack and each lower PR of that stack is merged.
> GitHub refuses `gh pr merge` and the plain tool call for a PR in a stack, so such a PR had no merge path.
> A stack merge takes each open PR below along. With each lower PR merged, it lands only the PR that the guard examined.
> A lower PR that is not merged gets a deny that names it, also a closed one. A stack that astack cannot read in full gets a deny too.
> A PR in no GitHub stack gets a deny with `stack: true`. CoCode then makes a stack from the open PRs below and merges them.
> The stack comes in the GraphQL call that reads the threads, only for a call with `stack: true`. A third call can pass the time limit of the hook, and the tool call then goes ahead.

### D3. A later push under the grant is only a CI or review fix on that PR

The Shipping playbook states this rule. No check proves it, because the guard cannot read the intent of a push.

### D4. A lasting grant needs a message that is only a merge order

The turn grant reads a merge order inside a longer message. That is too weak for 24 hours.
In "When the client confirms, merge #12", the condition stands outside the order.
So a lasting grant needs a message with nothing but merge orders for PRs of one repo.
Polite lead words, "can you", "agree", a green CI condition and "and release" can stand beside the order.
Each other word keeps the grant in its turn. A quote, a code block and a strikethrough do that too.
Then the denial after a wake prints the exact words that give the grant.

The repo is the GitHub origin of the project folder, and a link to another repo gives no lasting grant.
"merge when green" with no number covers the one open PR of the current branch in that repo. A PR from a fork does not count.
With no such PR, the grant stays in its turn. A "full send" grant stays in its turn too.

### D5. Each doubt in a later owner message ends the grant

A later owner message ends the grant when it holds a negation or a word of a broad stop list.
Examples are "wait", "hold", "stop", "later", "first", "until", "only", "nevermind", "close" and "draft".
An empty message, a message in another script and an emoji end it too, because the parser cannot read them.
So does a check that the owner does, such as "I'm testing it", and each "let me" or "I will".

A statement about a merge that is no merge order ends the grant. A statement with the number of a held PR ends the grant of that PR.
A question ends nothing by itself. The full-stop run ends the grant.
A machine message that comes in the turn of the owner ends it too.
"what is the status?" and "agree" keep the grant. "agree" alone never gives one.

### D6. The newest act of the owner must be the one that the guard last read

An act is an owner message or a stop of a run.
The guard reads the newest act from the message table and the stop rows of the thread, so a queued message counts.
Each message of the thread that no agent wrote counts as an owner message.

At a merge, the guard compares the newest act with the message that it last read. At a prompt, it compares the act before the prompt.
So a missed "wait" and the stop button end the grant, and a later harmless message does not give it back.
A relay, a delegate, a scheduled prompt and a second session get no merge from the grant.

## Domain and effects

Terms. Merge grant, Lasting grant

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

## Consequences

- Easier: the owner says "merge #12 when green" once, and the merge can follow each CI wake.
- Easier: the denial names the cause of an ended grant and the exact words that give it again.
- Harder: a harmless message with a stop word, such as "first", ends the grant, and the owner says it again.
- Limit: a hold in unusual words can keep the grant. "do not merge yet" always ends it.
- Limit: the host can change its database. Then the read fails, and the grant ends with its turn, as before.
- Limit: the guard stays a mistake guard, as ADR 0011 D6 says.

## Alternatives considered

- Keep the grant with no time limit. The owner chose 24 hours, because an old grant can surprise.
- End the grant at each owner message. The owner rejected it, because a status question then brings the second merge message back.
- Trust the saved file with no read of the newest owner message. The owner rejected it, because a missed "wait" then merges.
- Fill missing values of the merge tool from the thread. The owner rejected it, because the tool then picks the PR.
- List each word that makes an order conditional. Rejected because the list is open, and a missed word merges.
- Reuse the loose parser of the turn grant for the lasting grant. Rejected because "did you merge it?" then merges the PR of the branch after the next CI wake.
- Read the newest owner message from the turn items. Rejected because a queued message has no turn item yet.
