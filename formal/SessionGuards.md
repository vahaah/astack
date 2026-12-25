# Session guards

This record holds the proof sections of the session guards.
[ADR 0009](../docs/adr/0009-astack-adopts-tstack-as-a-frozen-upstream.md) D4 governs the "full send" merge grant.
[ADR 0010](../docs/adr/0010-session-guards-skip-scratch-writes-and-deny-broad-work-loss.md) D1 to D4 govern scratch writes, commit checks, work loss and attended detection.
The proof sections of both ADRs moved here on 2026-11-22.
[ADR 0011](../docs/adr/0011-merge-authority-comes-from-the-owner-and-the-base-branch.md) keeps its own sections.
[ADR 0028](../docs/adr/0028-a-broad-discard-passes-in-a-repo-that-this-session-made.md) amends ADR 0010 D3 with the session repo rule, and this record holds its proof.
[ADR 0029](../docs/adr/0029-the-guards-read-each-stdin-fd-dollar-and-environment-config-form.md) amends ADR 0010 D3 with the profile blob of the gate record, and this record holds its proof.

[ADR 0039](../docs/adr/0039-a-merge-grant-for-named-prs-lasts-through-notifications.md) amends ADR 0011 D4 and D7 with the lasting grant and the CoCode merge tool, and this record holds its proof.

### Formal claim

`formal/SessionGuards.tla` examines four groups of finite behaviors under one specification.
The merge group covers attended and unattended sessions, the three merge authorities of the profile and prompts of one or two clauses.
The clauses are a merge word, a merge word with one PR number, a negated merge, "full send", a negated "full send", "full stop" and other text.
The six source classes are user, absent, frame, machine, verified CoCode input and automatic CoCode input.
An automatic input clears the earlier turn grant. A machine handoff outside CoCode leaves it alone.

`lasting` holds the PRs that the guard keeps for a wake, and `owed` holds the PRs that the owner still allows.
Only a verified CoCode prompt adds a PR to them.
The model leaves out an order with no number, for which the code reads the one open PR of the branch. The merge guard tests cover it. A clause that withholds a merge empties them.
An order beside any other clause adds no PR and empties them too, because the other clause can change its meaning.
`Wake` stands for a notification. It drops the turn grant and keeps the lasting one.
`Lapse` stands for each fact that the saved file does not show.
These facts are an unread owner message, a stop of a run, 24 hours, a close and a reopen.
It empties `owed` at once, and the guard sees it as `stale`. `run` tells an owner run and a wake from each other run.
A merge through the CoCode tool is the channel `cocode`. It has the same guard as `gh`.

A merge grant names PRs that a merge word or an un-negated "full send" clause of a person's prompt covers.
A "full stop" clause, a negated clause and a machine prompt add no PR to the grant.
A "full stop" clause or a negated clause also withholds the full-send grant of the whole prompt, as `Withholds` and `PromptGrant` say.

A prompt whose only instruction is "full stop" starts the full-stop run, from each source. That prompt stands for the command form `/astack:full-stop` too. It also stands for a prompt that adds only filler words, such as "ok" or "please".
A harness frame opens the prompt with its own label, so a framed prompt never has "full stop" as its only instruction. `StartsFullStop` says so.
Only a person's prompt that does not start the run ends it.
The full-stop procedure never merges, also when `merge.authority` or `merge.standingBases` of the profile gives a grant.

The write group covers each combination of four path facts: in the project, in the temp folder, under `.git` and under a profile.
The temp-folder fact changes no verdict, so a git work tree in the temp folder keeps each write check.

The git group covers 16 git commands.
It covers each set of tracked, staged, mixed and untracked changes in a named file, a folder and the rest of the tree.
It also covers one repo that the session makes, the record of its path, the settle window and a repo of another process.

The push group covers a HEAD whose gates pass or fail, a gate run and one push or commit.
The profile of the gate run is the profile of the merge base, or an edited profile that can record red gates.
The push or commit skips the hooks or keeps them. It goes to a head, to refs that a record cannot cover, or into a new commit.

```tla
GrantFromWords       == \A n \in grant : OwnerCovers(said, n)
GrantFromPerson      == grant # {} => PersonTyped(saidBy, attended)
MergeNeedsAuthority  == each merge has a profile grant, a covering prompt of a person or a lasting grant that the owner still allows
FullStopNeverMerges  == no merge happens after a prompt that starts the full-stop run, until a person's prompt that does not start it
WriteChecksKept      == a write outside the scratch class gets the write checks
ScratchSkipped       == a write of a scratch file gets no write check
CommitSurfaceChecked == each commit gets the commit checks
BroadLossDenied      == no command on the tree or a folder of a repo that the session did not make discards a change and passes
DenialNeedsLoss      == each denial names a change that git discards
HookSkipNeedsGates   == a hook skip goes ahead only on a head whose gates pass
SessionRepoPasses    == no broad discard gets a deny in the repo of a bound session record
```

`MakeRepo` records a pending path and opens the settle window. The command makes a repo there or does not run.
`Shell` stands for each later shell call. It settles the record and closes the window.
`Appear` puts a repo of another process at the path after the window, also over a session repo.
`RunGit` settles the record first. `Exempt` passes a discard only when the bound record names the repo at the path.

The session repo rule holds under three premises.
- No other process makes a repo at a pending path between the call that makes it and the next Bash call of the session.
- The host runs a Bash call to its end before the PreToolUse hook of the next Bash call.
- The host keeps one session id for the life of a session, also across a compaction.

The model takes the identity of a repo as one value. The code compares the root, the git dir, the device, the inode and the birth time.
It also compares the device, the inode and the birth time of the git dir.
The settle also needs the git dir, the `.git` marker, `HEAD`, each index entry and the first reflog entry at or after the call.

The [model](SessionGuards.tla) and its [configuration](SessionGuards.cfg) examine these invariants with no fairness.
The model takes the observations of the hooks as true: the clause grammar, the prompt source, the path facts and the `git status` entries.
The model takes the plain form of each shell step as given.
The control of the plain form is the wrapper law `verdict(w c) = verdict(c)`, which a property test examines.

`sudo` and `doas` reset the environment by default, and `exec -c` clears it.
So the merge guard reads each of them before `gh pr merge` as an environment change, unless `sudo` has `-E` or `--preserve-env`.
The merge part of the wrapper law leaves out `env -i`, `sudo` and `doas` with no such flag. The destructive part keeps them.

### Category composition

The record uses the `artifact` carrier.
Each guard maps one decoded hook call `HookCall` to one `Verdict`, and the dispatcher encodes that verdict for the host.
A guard returns a plain value and reads files, git and the environment at the hook edge, so no Result or Promise carrier fits.

```data
ownerInput   : (Env, SessionId, PromptText?) -> Digest | undefined      effects: env, fs-read
ownerWake    : (Env, SessionId) -> OwnerWake | undefined      effects: env, fs-read
mergeGrantIn : PromptText -> MergeGrant   effects: none
nextLasting  : (LastingGrant, OwnerPrompt) -> LastingGrant    effects: none
coversWake   : (LastingGrant, WakeMerge) -> boolean           effects: none
coCodeMergeCall : unknown -> Result<CoCodeMerge, string>      effects: none
saveLasting  : (LastingGrant, GrantStore) -> Result<void, GrantSaveStop>   effects: fs-write
loadLasting  : GrantStore -> LastingGrant                     effects: fs-read
startsFullStop : PromptText -> boolean    effects: none
saveGrant    : (MergeGrant, GrantStore) -> Result<void, GrantSaveStop>   effects: fs-write
loadGrant    : GrantStore -> Result<MergeGrant, never>                   effects: fs-read
saveFullStop : (boolean, GrantStore) -> Result<void, GrantSaveStop>      effects: fs-write
loadFullStop : GrantStore -> FullStopRecord                              effects: fs-read
mergeGuard   : HookCall -> Verdict        effects: fs-read, fs-write, clock, spawn, network
handler      : HookCall -> Verdict        comments: fs-read, fs-write, spawn, env
handler      : HookCall -> Verdict        types: fs-read, spawn, env
handler      : HookCall -> Verdict        ste-artifact: fs-read, fs-write, spawn, env
handler      : HookCall -> Verdict        destructive: fs-read, fs-write, spawn, env
shellSteps   : HookCall -> ShellStep      effects: none
readGit      : ShellStep -> GitRead       effects: none
workLoss     : (GitInvocation, Treeish) -> WorkLoss | undefined          effects: none
madeRepoTarget   : ShellStep -> AbsolutePath | undefined                   effects: none
settleRepos      : (SessionRepos, Map<Path, MadeProbe>) -> SessionRepos      effects: none
sessionRepoAt    : (SessionRepos, Root, RepoIdentity) -> boolean            effects: none
probeRepo        : Path -> RepoProbe | undefined                           effects: spawn, fs-read
probeMadeRepo    : Path -> MadeProbe | undefined                           effects: spawn, fs-read
loadSessionRepos : (Env, SessionId) -> SessionRepos                        effects: fs-read
saveSessionRepos : (Env, SessionId, SessionRepos) -> Result<void, string>   effects: fs-write
runGates     : ProfileGate -> GateRun     effects: spawn, fs-read, fs-write, env
recordOf     : GateRun -> GateRecord      effects: none
sameProfile  : (GateRecord, string, string) -> boolean   effects: none
```

`mergeGrantIn` is pure. It joins the grants of the clauses of one prompt with `joinGrants`.
`startsFullStop` is pure. It is true for the full-stop command at the start of a prompt, or for a prompt whose only instruction is "full stop".
Filler words, such as "ok", "please" and "now", can stand beside it.

The CoCode reader uses a read-only query before the grant write. A second read must give the same digest before the PR read.
A changed attempt or message makes the old grant unusable, even if a write failed.
The Git guard reads the selected worktree, clean settings and index before it predicts the effect of the next step.
The model takes each resulting change set as input. Tests cover index transitions, shell paths, script expansion and CoCode data.

`mergeGuard` saves that grant for a person's prompt with `saveGrant`. It saves the full-stop record with `saveFullStop` for each prompt that starts the run, and removes it for a person's prompt that does not. It reads both back with `loadGrant` and `loadFullStop` when a `gh pr merge` call arrives.
For a verified CoCode prompt, it reads the lasting grant, the thread and the origin. Then it reads the PR of the branch when the grant has no number. It saves the next lasting grant last.
A failed save leaves the old file, whose owner message is no longer the newest, so a merge from it gets a deny.
`src/astack/pr/grant-store.ts` holds the six store functions. `src/astack/pr/grant.ts` holds only the pure grant rules.
A save that fails returns an error. The prompt still passes, and the earlier grant file stays. A failed full-stop save also skips the grant save.
`workLoss` is pure. It takes the treeish reader as a parameter, and the destructive `handler` passes a reader that runs `git rev-parse`.

`shellSteps` and `readGit` stay pure. The destructive `handler` reads the gate record, so it gets the env effect.
It also saves the session repo record, so it gets the fs-write effect.
`madeRepoTarget`, `settleRepos` and `sessionRepoAt` are pure. The probe, the load and the save are the edge of `src/astack/session-repos.ts`.
The handler chains them by early returns, and it adds no composite arrow, map or monad.
`runGates` runs the gates of the hardening profile, and `recordOf` keeps a record only when each gate that applies passes.
The `turn` handler keeps its effects, and its attended note reads only `event.human`.

The guards run side by side on one hook call, and `combineAll` keeps the verdict of the highest rank.
The record declares no composite arrow, so the identity and associativity laws of arrow composition do not apply.
This change adds no map, functor or monad, so those laws do not apply either.
The wrapper law is not one of the eight category laws, so the proof matrix lists it as a control.
`tests/astack/guard-composition.ts` is the typed witness. The repo type check examines the signatures of each arrow there.

### Implementation correspondence

| Model concept | Concrete contract |
|---|---|
| `Prompt` and `ClauseGrant` | `mergeGrantIn` and `FULL_SEND_COMMAND` read the clauses, and `mergeGuard` saves the grant of a person's prompt with `saveGrant` in `src/astack/pr/grant-store.ts` |
| `Withholds` and `PromptGrant` | `withholdsFullSend`, which drops the full-send grant of each clause when one clause of the prompt withholds it |
| `HumanPrompt` | `humanPrompt` with `replyInteractive` or `ownerInput` in `src/astack/cocode.ts`, and `unattendedReason` in `src/astack/attended.ts` |
| `Merge` | `preflightReasons`, `stateReasons` and `grantCovers` in `src/astack/pr/merge.ts` and `src/astack/pr/grant.ts`, and `loadGrant` in `src/astack/pr/grant-store.ts` |
| `lasting`, `NamedPRs` and `LastingAfter` | `nextLasting` in `src/astack/pr/lasting-grant.ts`, and `saveLasting` in `src/astack/pr/grant-store.ts` |
| `run`, `Wake` and the unread message of `Lapse` | `ownerWake` in `src/astack/cocode.ts` |
| `stale` and the times of `Lapse` | `refusal` in `src/astack/pr/lasting-grant.ts`, and `life` of the PR read in `src/astack/pr/github.ts` |
| The channel `cocode` of `Merge` | `coCodeMergeCall` in `src/astack/pr/cocode-merge.ts`, and `coCodeMergeVerdict` of the merge guard. With `stack: true`, `stackReasons` denies a PR in no GitHub stack and a PR with an unmerged PR below |
| `ModeOf`, `StartsFullStop` and the `mode` of `Merge` | `startsFullStop` and `saveFullStop`, which write the full-stop record for each prompt that starts the run. `preflightReasons` denies each merge while `loadFullStop` gives `present`. `--disable-auto` passes |
| The `fault` of `Merge` | A guard error, and a session with no path for the full-stop record. Then `loadFullStop` gives `unknown`, and `grantReasons` denies a merge that rests only on a standing grant. With no path, no grant record exists either, so each merge gets a deny |
| `Scratch` and `Write` | `scratchWrite` and `isScratchPath` in the comment, type and doc STE hooks |
| `Commit` | `commitScopes` and the commit checks of the comment and type hooks, with no scratch test |
| `CodeLost` and `RunGit` | `workLoss`, which gives the kind and the pathspecs that one git call loses, and `workLossReasons` with its status reader in `src/astack/hook/handlers/destructive.ts` |
| `MakeRepo` | `madeRepoTarget` in `src/astack/git-command.ts`, and `rememberRepos` in `src/astack/session-repos.ts`, which records a free target as pending |
| `Shell` and `Settle` | `settledRepos` and `settleRepos` in `src/astack/session-repos.ts`, which bind a pending repo root with its own git dir that the call made, and drop each other pending path |
| `Exempt` | `isSessionRepo` and `sessionRepoAt` in `src/astack/session-repos.ts`, which `lostPaths` reads through the session repo test of each step |
| `Appear` | A repo that another process makes. No function of astack maps to it |
| `GitLost` and `After` | The documented effect of each git command on the index, the work tree and untracked files |
| `GatesRun` and `green` | `runGates`, `recordOf` and `saveGateRecord` in `src/astack/gates.ts`. A gate run records HEAD only when each gate that applies exits 0 |
| The `edited` profile of `GatesRun` | A profile at HEAD that differs from the profile at the merge base. `astack gates run` records nothing then, and the record holds the blob of the merge base |
| `Push` and `Targets` | `gitReasons` in `src/astack/hook/handlers/destructive.ts`, which reads `loadGateRecord` for each pushed source |
| The `~edited` guard of `Push` | `sameProfile` in `src/astack/gates.ts`, which needs the blob of the record at the source and at its merge base with the record base |
| The plain form, which the model takes as given | `shellSteps` in `src/astack/shell.ts` and `readGit` in `src/astack/git-command.ts` |

These links describe the abstraction relation.
They do not show that the TypeScript code refines the model.
ADR 0009 D1, D2, D3, D5 and D6 change skills, credits and upstream files only.
They change no guard code, so they map to the preservation relation.

### Verification

The input mutation accepts an automatic prompt as a person. TLC must violate `GrantFromPerson`.
The manifest negative of the lasting grant lets an automatic prompt add its PR to `lasting`. TLC must violate `MergeNeedsAuthority`.
The SQLite tests use synthetic rows. They check a valid merge first, then a notification and a stale attempt.

[The proof matrix](../.astack/proof-coverage.json) links each criterion of the [session guard requirements](../docs/reference/session-guards.md) to its controls.
The merge guard, hook, STE hook, guard and doctor suites run each control through the normal test gate.
The normal test gate also runs the tests of the notice, the upstream snapshot and the skill shape for ADR 0009 D1, D2, D5 and D6.

The registry negative of the model in `formal/models.json` must give its named violation with a counterexample.
The `conformance` field of the registry names `tests/astack/session-guards-model.test.ts` and a code mutation of `grantReasons`. The conformance test reads the tables of the model and drives the real guards with each row. With the mutation, it fails.
`tests/property/session-guards-merge.test.ts` and `tests/property/session-guards-work-loss.test.ts` drive the merge guard, the destructive guard and real git beside the model with fast-check commands.
The manifest negative of the session repo change cuts the identity compare of `Exempt`, and TLC must report `BroadLossDenied`.
The unchanged model must pass again with the same state counts.
`tests/property/shell-wrapper-law.test.ts` examines the wrapper law on both guards, and `tests/fixtures/guard-bypass.json` holds the probe forms.
Current results belong to CI and the proof receipt, so this record does not copy a pass result.

## Invariant audit

The audit of 2026-11-22 reads `formal/SessionGuards.cfg`. Each row names an invariant or a property other than `TypeOK`.

| Invariant | Class | Action | Controls |
|---|---|---|---|
| `GrantFromWords` | restates | `Prompt` | `sg-grant-words`, `sg-conformance-merge` |
| `GrantFromPerson` | restates | `Prompt` | `sg-unattended-denial`, `sg-machine-prompt`, `sg-cocode-owner` |
| `MergeNeedsAuthority` | independent | It joins the grants that `Prompt` saves with the guard of `Merge`, and `owed` with the `stale` and `run` that the guard sees |  |
| `McpMergeDenied` | restates | `Merge` | `sg-mcp-merge`, `sg-conformance-merge` |
| `GuardErrorDenies` | restates | `Merge` | `sg-guard-error`, `sg-conformance-merge` |
| `FullStopNeverMerges` | restates | `Merge` | `sg-full-stop-merge`, `sg-model-merge` |
| `WriteChecksKept` | restates | `Write` | `sg-scratch-write`, `sg-conformance-scratch` |
| `ScratchSkipped` | restates | `Write` | `sg-scratch-write`, `sg-conformance-scratch` |
| `CommitSurfaceChecked` | restates | `Commit` | `sg-commit-staged` |
| `BroadLossDenied` | independent | It compares `CodeLost` with `GitLost`, and the record of `MakeRepo` and `Shell` with the repo that `Appear` can put at the path |  |
| `DenialNeedsLoss` | independent | It compares `CodeLost` of the hook with `GitLost` of git over each command row |  |
| `HookSkipNeedsGates` | independent | It joins the record of `GatesRun` with the guard and the update of `Push` |  |
| `SessionRepoPasses` | restates | `RunGit` | `sg-session-repo`, `sg-session-repo-bundle` |
