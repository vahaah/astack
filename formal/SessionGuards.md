# Session guards

[ADR 0043](../docs/adr/0043-repos-select-checks-and-hosts-enforce-merges.md) gives the hook policy.
[ADR 0010](../docs/adr/0010-session-guards-skip-scratch-writes-and-deny-broad-work-loss.md) D1 to D3 give the rules for scratch writes, commit checks and work loss.
[ADR 0028](../docs/adr/0028-a-broad-discard-passes-in-a-repo-that-this-session-made.md) adds the session repo rule.
[ADR 0029](../docs/adr/0029-the-guards-read-each-stdin-fd-dollar-and-environment-config-form.md) binds the gate record to its base profile.

### Formal claim

`formal/SessionGuards.tla` examines four groups of finite behaviors under one specification.

`SelectHooks` reads one of 325 inputs on each step.
One input has no `hooks` section.
The other inputs have an object with no profile, the `strict` or `minimal` profile, or an invalid profile.
Each of the four flags can have the value `true` or `false`, or the object can omit it.
An invalid profile represents each invalid section, including a section with other valid flags.

The selection always includes the guards for work loss and outbound data.
A missing or invalid section selects no optional checks.
With no profile, only the flags that have the value `true` enable checks.
The `strict` profile enables all four groups. The `minimal` profile enables only `workflow`.
Each flag overrides its profile for that group.

`Configured` starts with the set in `DefaultGroups`.
It removes the groups with a false flag and adds the groups with a true flag.
No profile selects a merge handler. Branch protection belongs to the host.

The write group starts with the `strict` profile.
It covers all combinations of four path facts.
A file can be in the project, in a temporary folder, under `.git` or under a profile.
A Git worktree in a temporary folder keeps each write check.

The Git group starts with no hook settings and covers 16 Git commands.
It covers each set of tracked, staged, mixed and untracked changes in a named file, a folder and the rest of the tree.
It also covers one repo that the session makes, the record of its path, the settle window and a repo of another process.

The push group starts with the `minimal` profile, which enables workflow checks.
It covers a HEAD whose gates pass or fail, a gate run and one push or commit.
The profile of the gate run is the profile of the merge base, or an edited profile that can record red gates.
The push or commit skips the hooks or keeps them. It goes to a head, to refs that a record cannot cover, or into a new commit.

```tla
OnlyConfiguredChecks == the selection contains exactly the two native guards and the groups that the repo enables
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

The rule for a session repo has three premises.

- No other process makes a repo at a pending path between the call that makes it and the next Bash call of the session.
- The host runs a Bash call to its end before the PreToolUse hook of the next Bash call.
- The host keeps one session id for the life of a session, also across a compaction.

The model takes the identity of a repo as one value. The code compares the root, the git dir, the device, the inode and the birth time.
It also compares the device, the inode and the birth time of the git dir.
The settle also needs the git dir, the `.git` marker, `HEAD`, each index entry and the first reflog entry at or after the call.

The [model](SessionGuards.tla) and its [configuration](SessionGuards.cfg) examine these invariants with no fairness.
The model assumes that the hooks classify settings, paths and `git status` entries correctly.
The model takes the plain form of each shell step as given.
The control of the plain form is the wrapper law `verdict(w c) = verdict(c)`, which a property test examines.

### Category composition

The record uses the `artifact` carrier.
Each guard maps one decoded hook call `HookCall` to one `Verdict`, and the dispatcher encodes that verdict for the host.
A guard returns a plain value and reads files, git and the environment at the hook edge, so no Result or Promise carrier fits.

```data
hookPolicy   : unknown -> HookPolicy     effects: none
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

`hookPolicy` is pure. It maps the raw hook section to one Boolean per group.
The dispatcher selects the handlers for the event before any handler runs.
The Git guard reads the selected worktree, clean settings and index before it predicts the effect of the next step.
The model takes a set of changes as input. Tests cover changes to the index, shell paths and script expansion.

`workLoss` is pure. It takes the treeish reader as a parameter, and the destructive `handler` passes a reader that runs `git rev-parse`.

`shellSteps` and `readGit` stay pure. The destructive `handler` reads the gate record, so it gets the env effect.
It also saves the session repo record, so it gets the fs-write effect.

`madeRepoTarget`, `settleRepos` and `sessionRepoAt` are pure. The probe, the load and the save are the edge of `src/astack/session-repos.ts`.
The handler chains them by early returns, and it adds no composite arrow, map or monad.
`runGates` runs the gates of the review profile. `recordOf` keeps a record only when each gate that applies passes.

The guards run side by side on one hook call, and `combineAll` keeps the verdict of the highest rank.
The record declares no composite arrow, so the identity and associativity laws of arrow composition do not apply.
This change adds no map, functor or monad, so those laws do not apply either.
The wrapper law is not one of the eight category laws, so the proof matrix lists it as a control.
The type check examines the guard signatures in `tests/astack/guard-composition.ts`.

### Implementation correspondence

| Model concept | Concrete contract |
|---|---|
| `HookInputs` and `SelectHooks` | `parseHookConfig` and `hookPolicy` in `src/astack/hook-profile.ts` parse the section and select each group |
| `NativeGuards` and `selected` | `judgeEach` in `src/astack/hook/dispatch.ts` selects the handlers of `HANDLERS` in `src/astack/hook/handlers/index.ts` for each event |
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
| `Push` and `Targets` | With workflow checks active, `gitReasons` in `src/astack/hook/handlers/destructive.ts` checks the gate record for each source of a push that skips hooks |
| The `~edited` guard of `Push` | `sameProfile` in `src/astack/gates.ts`, which needs the blob of the record at the source and at its merge base with the record base |
| The plain form, which the model takes as given | `shellSteps` in `src/astack/shell.ts` and `readGit` in `src/astack/git-command.ts` |

These links describe the abstraction relation.
They do not show that the TypeScript code refines the model.

### Verification

[The proof matrix](../.astack/proof-coverage.json) links the [session guard requirements](../docs/reference/session-guards.md) to their controls.
The `sg-conformance-hook-policy` control in `tests/astack/session-guards-model.test.ts` compares `hookPolicy` with each row of the model.
It also compares the exact set of handlers that `judgeEach` selects for a shell call.
This check covers selection. The handlers have separate tests for the commands and data that they examine.

The code mutation in `formal/models.json` applies `strict` by default. The conformance test must fail.
The same default in `SelectHooks` must give a counterexample for `OnlyConfiguredChecks`.

The registry mutation of `Push` accepts a record from a different profile. TLC must report `HookSkipNeedsGates`.
If `Exempt` omits the comparison of repo identities, TLC must report `BroadLossDenied`.
The unchanged model must pass again with the same state counts.

`tests/property/session-guards-work-loss.test.ts` compares the destructive guard and real Git with the model for generated commands.
`tests/property/shell-wrapper-law.test.ts` examines the wrapper law. `tests/fixtures/guard-bypass.json` holds the probe forms.

## Invariant audit

The audit of 2026-12-26 reads `formal/SessionGuards.cfg`. Each row names an invariant other than `TypeOK`.

| Invariant | Class | Action | Controls |
|---|---|---|---|
| `OnlyConfiguredChecks` | independent | It compares the selection of `SelectHooks` with both native guards and the profile table with explicit overrides | `sg-conformance-hook-policy` |
| `WriteChecksKept` | restates | `Write` | `sg-scratch-write`, `sg-conformance-scratch` |
| `ScratchSkipped` | restates | `Write` | `sg-scratch-write`, `sg-conformance-scratch` |
| `CommitSurfaceChecked` | restates | `Commit` | `sg-commit-staged` |
| `BroadLossDenied` | independent | It compares `CodeLost` with `GitLost`, and the record of `MakeRepo` and `Shell` with the repo that `Appear` can put at the path |  |
| `DenialNeedsLoss` | independent | It compares `CodeLost` of the hook with `GitLost` of git over each command row |  |
| `HookSkipNeedsGates` | independent | It joins the record of `GatesRun` with the guard and the update of `Push` |  |
| `SessionRepoPasses` | restates | `RunGit` | `sg-session-repo`, `sg-session-repo-bundle` |
