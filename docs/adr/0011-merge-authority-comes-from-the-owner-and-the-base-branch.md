# 0011. Merge authority comes from the owner and the base branch

Status: Accepted
Date: 2026-11-22
Ticket: none
Amends: 0010 D4

## Context

A review of the merge guard found four paths that merged with no word of the owner.
`humanPrompt` refused only a prompt that opened with a tag. A workflow brief opens with `[Workflow harness — computed task]`, and a CoCode relay opens with `[CoCode: the agent ...]`.
So the text "Merge #12 when green." in such a brief saved a merge grant.
The Cursor decoder marked each prompt as a person's prompt, also in a background agent.

The guard read `.astack/profile.json` from the working tree.
So an uncommitted edit of `merge.authority` gave standing merge authority, also in an unattended session.
A standing profile also covered a `--repo` merge of a PR of another repo.

The guard denied only `merge_pull_request` and `merge_pr` of a server whose name held `github`.
The CoCode `pull_request_merge` tool and the Linear `merge_diff` tool merged with no deny.
The dispatcher turned an exception of a handler into an allow, so an error in the merge guard let the merge go ahead.

ADR 0010 D4 keeps attended detection as it is. This ADR adds the frame rule to it.

## Decisions

### D1. Standing authority comes from the profile at the tip of the PR base branch

The PR read also reads `.astack/profile.json` at the tip of the base branch of the PR.
It uses `repository.object(expression:)` in the GraphQL call that reads the threads and the checks.
`merge.authority`, `merge.standingBases` and `merge.requireChecks` come only from that read.
An absent file, a file that is not valid JSON and a failed read give turn authority.
No key of the working tree changes a merge verdict, so a merge with no grant now reads GitHub first.
`astack check pr` and the PR body hook keep the working-tree read of `tracker.requirePartOf`, because a lint gives no authority.

#### Formal claim

`formal/SessionGuards.tla` gives the merge group two authority variables.
`baseAuthority` is the profile at the base tip. It holds `turn`, `standing`, `base` or `unread`.
`workingAuthority` is the working-tree profile. `EditProfile` changes it at any step.
`Merge` reads only `baseAuthority`, and it merges only through the `gh` channel with no guard error.

The prompt source has the class `frame`, which is never a person's prompt.

```text
MergeNeedsAuthority == each merge has a base profile grant or a covering prompt of a person
McpMergeDenied      == no merge goes through an MCP tool
GuardErrorDenies    == no merge goes ahead after a guard error
GrantFromPerson     == grant # {} => PersonTyped(saidBy, attended)
```

The [model](../../formal/SessionGuards.tla) and its [configuration](../../formal/SessionGuards.cfg) check these invariants with the earlier ones and no fairness.
The negative control lets `Merge` read `workingAuthority`. It must violate `MergeNeedsAuthority`.
The model takes the base read, the prompt source class and the attended state as true observations.

#### Category composition

The record uses the `artifact` carrier.

```text
mergeGrantIn          : PromptText -> MergeGrant       effects: none
readPullRequestWithGh : PrTarget -> PullRequestState   effects: spawn, network
mergeGuard            : HookCall -> Verdict            effects: fs-read, fs-write, spawn, network
```

`mergeGrantIn` maps the text of a person's prompt to a `MergeGrant`, and the guard saves it only for a person's prompt.
`readPullRequestWithGh` maps a `PrTarget` to a `PullRequestState` that holds a `BaseAuthority`.
`mergeGuard` maps a `HookCall` to a `Verdict`, and it calls the PR read once for each merge.
The dispatcher joins the verdicts of the guards side by side, so the record declares no composite arrow.
This change adds no composition operator, map, functor or monad.
`tests/astack/guard-composition.ts` is the typed witness.

#### Implementation correspondence

| Model concept | Concrete contract |
|---|---|
| `baseAuthority` | `baseAuthorityFrom` in `src/astack/pr/github.ts` gives `committed`, `absent` or `unread` |
| `ProfileCovers` | `grantReasons` with `mergeProfileOf` in `src/astack/pr/merge.ts` |
| `workingAuthority` and `EditProfile` | A write of `.astack/profile.json` in the working tree, which no merge code reads |
| `frame` source | `opensWithHarnessFrame` in `humanPrompt` in `src/astack/ste/session.ts` |
| `channel` | `isMcpMerge` in `src/astack/hook/handlers/merge-guard.ts`, which reads the tool name and the input |
| `fault` | `failed` of the merge guard, which `judgeEach` in `src/astack/hook/dispatch.ts` calls |

These links describe the abstraction relation.
They do not show that the TypeScript code refines the model.

#### Verification

[The proof matrix](../../.astack/proof-coverage.json) links SG-framed-prompt, SG-base-authority, SG-mcp-merge and SG-guard-error of the [session guard requirements](../reference/session-guards.md) to their controls.
The merge guard, dispatch, Cursor hook, STE and hook suites run each control through the normal test gate.
The negative control must violate `MergeNeedsAuthority` with a counterexample, and the unchanged model must pass again with the same state counts.

### D2. A standing profile covers only the PRs of its own repo

The base read takes the profile from the repo of the PR.
So `merge.authority` and `merge.standingBases` of one repo never cover a PR of another repo.

### D3. A framed prompt is harness text

A prompt that opens with a tag, or with a bracket label that is not a Markdown link, is not a person's prompt.
A host `source` field still wins, as ADR 0010 D4 says.
A Cursor prompt is a person's prompt only in an attended session.
A person's prompt that opens with a bracket label, such as a pasted `[Image #1]`, gives no grant. The owner then says the grant again.

> Amended 2026-12-12: In a CoCode SDK session, a user source also needs a direct owner input under ADR 0010 D4. A harness frame gives no grant there.

### D4. Each MCP tool with a merge word gets a deny

The guard splits the server name and the tool name on `_`, `-`, `.`, each case change and each change between a letter and a digit.
It reads the server name too, because an aggregator can put the merge word before the last `__`.
An acronym is one token, so `createPRMerge` holds the token `merge`.
A token that holds `merg` is a merge token.
A merge token that ends in `merged`, `mergeable` or `mergeability` names a state. Each other merge token is a merge word, such as `prmerge` or `automerge`.

A name with a merge token gets a deny on each server, also with a grant.
It passes only when it holds a read verb, such as `get`, `show` or `check`, and no write verb and no merge word.
So `get_and_merge_pr`, `mark_merged` and `ensure_merged` get a deny, and `show_merged_prs` passes.
The rule also denies a merge that is not a PR merge, such as a database branch merge. Such a merge is an owner gate.

The token `merge` before `request` or `requests` names a thing, not an action.
So a read tool on a merge request, such as `list_merge_requests` and `get_merge_request_diffs`, passes.

The guard also reads each key and each value of the input of an MCP call, because a generic API tool can post a merge.
It reads the decoded values, not the JSON text, so a tab or a line break before a mutation name does not hide it.
It also decodes each JSON escape in a value, because the body of a raw request can hold escapes that the forge decodes.

An input value that holds a `gh pr merge` command gets a deny, because a shell tool can run it with no check of the guard.
The guard also reads each array of strings as the arguments of `gh`, because a `gh` tool can take `["pr", "merge", "12"]`.
It also quotes each item, so an item such as `#:x` does not start a comment that hides the items after it.

A `gh api` call on a merge path, in a Bash call or in an MCP input, passes only when its method is provably GET.
gh reads a short-flag cluster as pflag does, so `-iXPUT` sends PUT.
So a short-flag cluster with `X`, `f` or `F` gets a deny, because a field flag sends POST.
`--method`, `--field`, `--raw-field` and `--input`, with `=` or with a separate value, get a deny too.
A tool with `click`, `press` or `tap` in its name gets a deny when its input holds a merge word, such as `Squash and merge`.
A browser tool can click the merge button of the forge.

An input that holds `mergePullRequest`, `enablePullRequestAutoMerge`, `enqueuePullRequest` or `mergeBranch` gets a deny.
A merge queue entry merges the PR later, and a branch merge goes into the base with no PR.

An input with a `pulls/<n>/merge` or `merge_requests/<n>/merge` path and a write method, such as `PUT`, gets a deny too.
A `repos/<owner>/<repo>/merges` path with a write method gets a deny for the same reason as `mergeBranch`.
The `<n>` part can be any path segment, such as the route template `{pull_number}`.
The guard also reads the items of each array as one path, and a method after `-X` or `_`, such as `HTTP_PUT`.
A method in a longer text counts only in upper case, so the word post in a note is not a method.
A value that is only a method counts in each case.

> Amended 2026-12-22: The guard walks an MCP input once, with no recursion, so its work grows linearly with the input. It joins the strings of the outermost array as one path, which also holds the path of each array inside it. Before this change, 30 nested arrays made the guard run out of memory and the merge passed.

> Amended 2026-12-22: An MCP input that names `gh` and holds a step that the guard cannot read gets a deny, because a shell can run it. A closed list of text tools is the exception. It holds a delegated task, a thread message, a comment, an issue and a document. There, a brief or a ticket with a variable at the start of a line passes, when the input has no script key such as `command`, `script`, `args`, `code` or `input`. An unknown tool can type into a terminal or start a process, so it keeps the deny. A readable `gh pr merge`, a merge mutation and a merge path with a write method still get a deny in a text tool, because a delegated task can carry a merge order. The CoCode `send_to_user` tool starts no work, so a `gh pr merge` command in it passes and the owner can copy it. In that list, a step whose text holds `pr merge` keeps the deny. The message to the owner is the one exception.

> Amended 2026-12-22: A `gh api` write passes with a variable when one static endpoint is its only positional word. The endpoint holds only plain path characters and the placeholders `{owner}` and `{repo}`. `{branch}` keeps the deny, because a branch can have the name merge. It holds no `merg` text, no `..` and no empty segment, and it is not `graphql`. Each variable is then a separate value of `--input`, `--field`, `--raw-field` or `--jq`, or of a short form, and it cannot split. An unquoted variable keeps the deny, because a split can bring a second endpoint and a method. An unquoted glob in a word keeps the deny with its own message, because the shell can expand it.

### D5. An error of the merge guard on a merge gives a deny

A handler can name a failure verdict, and the dispatcher uses it when the handler throws.
When the merge guard throws, it denies each MCP merge call and each merge command that its shell parse finds. The deny names the error.
Each other handler still fails open.

> Amended 2026-12-22: The failure verdict of a guard can throw too, for example on text that nests too deep to parse. The dispatcher then denies the call, names the guard and the error, and keeps the verdicts of the other handlers. Before this change, one such error replaced each verdict with an allow. A quality check still fails open, and so does a handler with no failure verdict.

### D6. The merge guard guards against mistakes

The merge guard stops an agent that merges by mistake.
It is not a security boundary against a hostile agent, which can write the grant file or call the REST API with its own tool.
Branch protection and required reviews are the control for a hostile agent.

> Amended 2026-12-22: A step whose program a variable gives is a possible merge when a merge word can reach it. Each word, substitution, redirect target and heredoc body of each step can reach it, because a folder name, a file name and `$PWD` also hand a word on. The subcommand word of `git merge-base` is the one exception. A printed word counts, because `exec`, an open descriptor or the command text can hand it on. A command that reads a variable of the shell itself, such as `$_` or `$PWD`, or that holds `!`, counts in full. So does a command with `$0`, `$$`, `case`, `coproc`, `repeat` or `time`, because the parse hides a word there. A comment does not count, and neither does a longer file name of the hidden program itself, such as `red-merge.sh`. Limit: a hidden step that reads its own command through `fc`, `history` or `ps` can still get a word of a comment. An assignment with a glob still counts, and so does `gh` or `pr merge` in any place of a command that holds a merge word. `eval`, `source` and a shell with an unreadable script keep the search of the full text.

### D7. A turn grant stays until the next prompt of a person

A prompt that is not a person's prompt leaves the grant of the turn as it is.
The next prompt of a person sets the grant again, or ends it.

> Amended 2026-12-22: A clause gives no grant when its sentence ends in a question mark and it opens with a fact word.
> The fact words are `when`, `why`, `what`, `how`, `who`, `which` and `are`. So "When will we merge?" gives no grant.
> "can you merge it?" and "When green, merge it" still give one.

> Amended 2026-12-22: "I allow you to merge" and "I delegate merge to you" give a grant.
> The clause must open with `I` and one of `allow`, `approve`, `authorise`, `authorize`, `delegate`, `give` or `want`.
> Then `you to merge` or `merge to you` must follow with no word between.
> A question gives no grant in this form, and each word after the form must be known.
> The known words are a PR number or link, `and`, `prs` and filler such as `it`, `this`, `now` or `please`.
> One condition can end the clause: `when`, `once`, `if` or `after`, then green CI, such as `green` or `CI is green`.
> Each other clause of the whole prompt must obey the same rule. So "I allow you to merge. Do it after I review." gives none.
> The prompt can hold only letters, digits, `#`, `_`, `/` and sentence marks. So a link with a `-` in its repo name gives none.
> A harmless sentence, such as "Tell me when it is done.", also gives none. The owner can write "merge #12" instead.

> Amended 2026-12-22: Spaces can separate the PR numbers of a grant, so "merge 12 13 14" covers all three.
> The whole prompt must be one plain merge order with letters, digits, `#`, `_`, `/` and sentence marks only.
> Before `merge`, only polite filler such as "please" or "go ahead" can stand, and one "can you" or "could you".
> The "I allow you to merge" form can hold such a list too.
> So "did you merge 12 13?" and "it could merge 12 13" cover only 12, as before.
> Each number must have the same form, with or without `#`. Only known filler or green CI can follow the list.
> A bare number from 2000 to 2099 can follow only a number of the same range, because it can be a year.
> A link or a number after a sentence mark, such as `.13`, never extends the list.
> When one rule fails, only the first number and the numbers that `and` or a comma joins to it count.
> So "merge 12 2 and 3 are blocked" covers only 12.
> A later clause with a number and a negation, `hold`, `skip`, `except` or `wait` removes that number from the grant.
> A count after `no` or `without` stays, such as "All 12 tests pass with no failures.", when the clause orders no hold.

> Amended 2026-12-22: A sentence gives no merge grant when a condition in it waits for the owner or for an approval.
> So "merge once I approve", "merge #12 when approved" and "Once approved, merge it" give none.
> A later clause also takes the grant back in these fixed forms, after lead-in words such as "please" or "but first":
> `hold`, `pause` or `wait`, a check that `I`, `we` or `the owner` must still do, and `my review` with no result word.
> A condition on a check of the owner, such as "Do it after I review.", is one of these forms too.
> Examples are "Merge #12. Wait for my approval." and "Merge it. I need to review it first."
> When such a clause names a PR and each grant lists its PR numbers, only that PR leaves the grant.
> Limit: the parser reads fixed forms, not the meaning. Another wording of a later hold can keep the grant, as before.
> "merge when green", "merge after CI passes" and "I reviewed it. Merge it." still give a grant.

## Consequences

- Easier: the owner can give standing authority and trust that a session write does not widen it.
- Easier: a workflow brief, a relay message and an MCP merge tool cannot merge with no owner word.
- Harder: a merge with no grant reads GitHub before it denies.
- Harder: a profile edit grants nothing until it merges into the base branch, through the same guard.
- Limit: a repo with no branch protection lets a session push a profile edit straight to the base branch.

## Alternatives considered

- Read `origin/<base>` from local git. Rejected because a session can move a remote-tracking ref with `git update-ref` or a fetch.
- Deny each write of the profile. Rejected because shell writes, branch switches and old worktrees are open sets.
- Refuse a dirty profile. Rejected because a local commit or a branch switch changes HEAD.
- Add only the literal prefix `[Workflow harness`. Rejected because the next frame label passes again.
- Keep an exact deny list of MCP merge tools. Rejected because the list missed CoCode and Linear, and it drifts with each host.
- Let each name that starts with a read verb pass. Rejected because `get_and_merge_pr` then merges.
- Keep the allow on a guard error. Rejected because an error then merges with no check.
