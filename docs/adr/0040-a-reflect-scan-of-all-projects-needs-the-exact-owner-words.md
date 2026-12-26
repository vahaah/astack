# 0040. A reflect scan of all projects needs the exact owner words, and prints no text

Status: Accepted
Date: 2026-12-22
Ticket: none
Supersedes: none
Amends: 0010 D4

## Context

The reflect playbook reads one session of one workspace.
A read of a whole machine found 45 problems, and most of them show only across sessions.
Only 129 of 3,326 blocked calls came from the astack workspace.

That read used loose scripts that wrote extracts of all projects to a temp folder. Their secret filter missed 8 of 10 test secrets.
The rule about transcripts of other projects stood only in the playbook. No ADR held it, and no code enforced it.

## Decisions

### D1. A scan of all projects starts only on the exact owner words

`bun scripts/reflect.ts --all-projects` runs in CoCode only when the newest input is the owner message `reflect across all projects`, with no other text.
`ownerInput` proves that message, as ADR 0010 D4 says for a merge grant. This is a second use of that proof.
Outside CoCode, only a person in a terminal can start it. A shell with a variable of an agent, such as `CLAUDECODE`, is no terminal of a person.
Such a scan runs at most once in 14 days, also when it finds no call. The state folder holds the date, and the script writes it before the first read.
A scan of the astack workspace needs no words and has no limit. It reads only sessions whose folder is a worktree of the repo.

### D2. The scan prints counts and ids, and no text

The output holds a class name from a closed list, the client, the calls, the sessions and up to three ids of the form `<session>:<event>`.
It holds no path, command, message or project name. An id with an unsafe character counts as an unknown record.
`--show <session>:<event>` prints the records of one id. It takes only full ids, and it runs only for a person in a terminal, so the owner can label a class.
An agent never opens a transcript of another project itself.

### D3. The script stays in the astack repo

The plugin does not ship it. It has no hook, no schedule and no daemon.
It leaves out STE and comment findings, because ADR 0022 D3 gives them to `astack doctor`.
It reads Claude Code and Codex. Antigravity joins when it runs astack hooks on each machine.

### D4. The script goes when it brings no accepted item in 90 days

ADR 0013 D1 asks for a use in 30 days. One scan in 14 days gives only two runs in that time, so this script gets 90 days.

## Domain and effects

Terms. none

```domain
context Guards
agg  ScanGrant @ scripts/lib/reflect-grant.ts: ScanGrant
inv  RS1 ScanGrant: a scan of all projects starts only on the exact owner words or in a terminal, and not twice in 14 days
inv  RS2 ScanGrant: the output of a scan holds no path, no command and no message text
step scanGrant : (GrantFacts, Date) -> ScanGrant
step classTable : ToolCall[] -> ClassRow[]
law  L1 RS1 other words, a wake, a missing thread and a run 13 days ago each refuse the scan   check: prop reflect-scan-grant
law  L2 RS2 planted paths, commands and secrets never reach the output   check: prop reflect-no-text
rung R4
```

> Note 2026-12-26: Only the scan still needs this check. After ADR 0043, `isOwnerInput` returns a boolean.

## Consequences

- Easier: one message shows the repeated problems of all sessions, and an agent sees no private text.
- Easier: two scans of different dates show whether a class of denials fell after a release.
- Harder: the owner must read a record in a terminal to label a class.
- Limit: the script is a mistake guard. An agent can still open a transcript with its own tools, and the playbook forbids that.
- Limit: a client can change its session format. The scan then counts unknown records, and zero calls is an error.

## Alternatives considered

- Read only the astack workspace. The owner rejected it, because that shows 4% of the denials.
- Let an agent read short excerpts. The owner rejected it, because a filter misses secrets.
- Wait with the script until the second run. The owner chose to build it now, because nothing else enforces the two rules.
- Accept the words inside a longer message. Rejected because a quote or a question can hold them.
