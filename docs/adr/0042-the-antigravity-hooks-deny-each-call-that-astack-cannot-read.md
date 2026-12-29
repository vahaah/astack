# 0042. The Antigravity hooks deny each call that astack cannot read, and each merge

Status: Accepted
Date: 2026-12-22
Ticket: none
Supersedes: none
Amends: 0011 D1
Amended by: 0043

> Amended 2026-12-29: [ADR 0043](0043-repos-select-checks-and-hosts-enforce-merges.md) D1 retired the merge guard. So the merge denial of D3 and the words "and each merge" of the title no longer apply. Antigravity permits a merge, and the host enforces branch protection.

## Context

`agy plugin install` can convert the Claude plugin, and it lists the astack hooks after that.
Those hooks ran and protected nothing, because Antigravity sends `toolCall` and astack read `tool_name`.
Antigravity also ignores a hook that fails, so nobody saw a problem.

## Decisions

### D1. Antigravity gets its own decoder, encoder and plugin build

`astack hook antigravity <event>` reads SessionStart, PreToolUse and Stop.
`dist/antigravity/astack` holds the plugin with the skills of the Agent Skills build. Each skill names the CLI of the plugin.

### D2. A tool call that astack cannot read gets a deny

The deny covers each of these cases:

- input that is no JSON
- a call with a missing argument
- an edit whose old text is not in the file one time
- an error outside the handlers
- a CLI that stops with an error

A change of the Antigravity format then blocks calls with a clear reason. It does not remove the guards in silence.
A missing runtime, a Node older than 22 and the time limit of the hook still permit the call, as in each other client.

### D3. The merge guard denies each merge in Antigravity

No Antigravity event shows who wrote a message, so astack cannot see a grant of the owner or a full stop.
A standing grant of a profile does not count there either, because astack cannot see if a full-stop run is active.

The guard for a second PR has the same limit, so its deny also sends the owner to another client.

### D4. Advice on a call is dropped

A live test showed that the agent never gets the reason of an allowed call.
Only a deny, the session text and the reply rewrite reach the agent.
The count of open findings after a failed rewrite also needs a prompt event, so it does not show there.

## Domain and effects

Terms. Session guard, Merge grant

None. The adapter maps payloads and verdicts, and the domain rules stay in the handlers.

## Consequences

- Easier: the same 13 handlers examine a call in Antigravity.
- Harder: after a format change in Antigravity, each guarded call stops until the owner updates astack or disables the plugin.
- Harder: the owner merges in another client.

## Alternatives considered

- Accept the converted Claude plugin. Rejected because its guards see no command.
- Permit a call that astack cannot read, as in Claude Code. Rejected because that is the fault that hid for a whole release.
- Read `lastUserInput` as the owner prompt. Rejected because a relay or a notification can write that text too.
