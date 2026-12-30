# Astack delivery assurance

This context governs evidence and admission for engineering changes.
Product contexts keep their own terms, code, and decisions.

## Contexts

Each card context groups the code owners of one area under this glossary.

```domain
context Kernel shared : src/astack/result.ts, src/astack/one-line.ts, src/astack/glob.ts, src/astack/git.ts, src/astack/ports.ts, src/astack/process.ts, src/astack/json-format.ts, src/astack/headings.ts, src/astack/print.ts
context Proof : src/astack/change-proof/**, src/astack/domain/**, src/astack/laws/**, src/astack/statechart/**, src/astack/cli/commands/check/laws.ts, src/astack/adr.ts, src/astack/decision-log.ts, src/astack/spec-drift.ts, src/astack/cli/commands/check/proof.ts, src/astack/cli/commands/check/spec-drift.ts, src/astack/cli/commands/check/effects.ts, src/astack/cli/commands/check/adr.ts, src/astack/cli/commands/check/adr-base.ts
context Guards : src/astack/hook/**, src/astack/pr/**, src/astack/deny-*.ts, src/astack/outbound.ts, src/astack/mcp-input.ts, src/astack/shell.ts, src/astack/git-command.ts, src/astack/gh.ts, src/astack/mcp-tool.ts, src/astack/attended.ts, src/astack/cocode.ts, src/astack/absolute-path.ts, src/astack/state.ts, src/astack/gates.ts, src/astack/paths.ts, src/astack/session-repos.ts, src/astack/cli/commands/check/pr.ts, src/astack/cli/commands/check/pr-head.ts, src/astack/cli/commands/check/body.ts
context Writing : src/astack/ste/**, src/astack/comments/**, src/astack/types/**, src/astack/cli/commands/check/comments.ts, src/astack/cli/commands/check/ste.ts, src/astack/cli/commands/check/types.ts
context Plan : src/astack/plan/**, src/astack/cli/commands/check/plan.ts, src/astack/cli/commands/check/ticket.ts
context Delivery : src/astack/watch-pr/**, src/astack/ci-pins.ts, src/astack/stack-config.ts, src/astack/stack-edge.ts, src/astack/migrations.ts, src/astack/review-growth.ts, src/astack/flakes.ts, src/astack/review-record.ts, src/astack/review-store.ts, src/astack/pr-review-profile.ts, src/astack/cli/commands/check/ci-pins.ts, src/astack/cli/commands/check/stack-config.ts, src/astack/cli/commands/check/migrations.ts, src/astack/cli/commands/check/review-growth.ts, src/astack/cli/commands/check/flakes.ts, src/astack/cli/commands/check/hardening-profile.ts
context Install : src/astack/cli/*.ts, src/astack/cli/commands/*.ts, src/astack/cli/commands/check/index.ts, src/astack/codex-hooks.ts, src/astack/codex-trust.ts, src/astack/commit-style.ts, src/astack/doctor.ts, src/astack/hook-profile.ts, src/astack/init.ts, src/astack/managed.ts, src/astack/marketplace.ts, src/astack/profile.ts, src/astack/public-repo.ts, src/astack/repo-facts.ts, src/astack/rules.ts, src/astack/skill-path.ts
cap  TypeCheck [fs-read, fs-write, spawn, env] @ src/astack/domain/witness-run.ts: typeCheck(write)
cap  LawRun [fs-read, fs-write, spawn, env] @ src/astack/laws/run.ts: runLaws(write)
cap  Sources [fs-read, spawn] @ src/astack/domain/sources.ts: moduleSources(read)
cap  ReviewStore [fs-read, fs-write] @ src/astack/review-store.ts: loadRecord(read), saveRecord(write)
cap  DenyStore [fs-read, fs-write] @ src/astack/deny-store.ts: readDenyList(read), writeDenyList(write)
cap  SessionStore [fs-read, fs-write] @ src/astack/pr/session-prs.ts: loadSessionPrs(read), saveSessionPrs(write)
cap  Files [fs-read] @ src/astack/ports.ts: readText(read), pathKind(read), realPath(read), relativePath(read), isScratch(read), workTree(read), listDir(read), isExecutable(read), folderId(read)
cap  Git [fs-read, spawn] @ src/astack/ports.ts: gitRun(read), gitText(read), gitRoot(read), gitBranch(read), gitOrigin(read), gitChanges(read)
cap  Profile [fs-read] @ src/astack/ports.ts: readProfile(read)
cap  Process [spawn] @ src/astack/process.ts: runProcess(write)
pure src/astack/domain/notation.ts
pure src/astack/domain/profile.ts
pure src/astack/domain/rules.ts
pure src/astack/domain/witness.ts
pure src/astack/domain/imports.ts
pure src/astack/domain/effects.ts
pure src/astack/domain/effect-change.ts
pure src/astack/pr/split.ts
pure src/astack/review-record.ts
pure src/astack/flakes.ts
pure src/astack/deny-list.ts
pure src/astack/outbound.ts
pure src/astack/decision-log.ts
pure src/astack/laws/structures.ts
pure src/astack/laws/runners.ts
pure src/astack/laws/registry.ts
pure src/astack/laws/names.ts
pure src/astack/laws/check.ts
pure src/astack/laws/profile.ts
pure src/astack/laws/lean.ts
pure src/astack/statechart/graph.ts
pure src/astack/statechart/render.ts
pure src/astack/statechart/view.ts
```

## Language

### ChangeProof

A contract that links one candidate change to its domain, composition, decisions, formal model, and implementation controls.
_Avoid_: Reasoning transcript, proof receipt
_Code_: `src/astack/change-proof/`

### Proof admission

The decision that the required artifacts and current model controls satisfy the delivery contract.
It does not establish every property of the implementation.
_Avoid_: Code correctness certificate

### Candidate inputs

The current source, configuration, model closure, and contract that a proof run binds together.
_Avoid_: Last successful commit

### Manifest base

The fixed commit that a ChangeProof names in its `base` field.
Ratification history stays bound to it. It must be an ancestor of the diff base.
_Avoid_: Current main tip
_Code_: `ProofBase.manifest`

### Change manifest

The ChangeProof of one change at `.astack/proof/<change>.json`, which the change adds as a new file.
The change deletes each manifest of its manifest base. A tree with no change manifest uses `.astack/proof.json`.
_Avoid_: Shared proof file, default proof manifest
_Code_: `chooseManifest`

### Diff base

The commit that the scope check and the input snapshots read from.
With a `--base` ref, it is the merge base of that ref and HEAD. Without a ref, it is the manifest base.
_Avoid_: Pinned base
_Code_: `ProofBase.diff`

### Model control

A fresh positive model run or a named mutation that must produce its expected violation.
_Avoid_: Any failed command

### Proof rung

The level of evidence that the changed paths and the profile floor give a ChangeProof, from R0 to R4.
Only R4 runs TLC. A pull request cannot lower the floor of its diff base.
_Avoid_: Proof level that the author picks, skip flag
_Code_: `deriveLadder`

### Model registry

The file `formal/models.json`, which maps each path to its models, a fail-closed stop, an unmodelled control or a contract-only rung.
_Avoid_: Model list in the profile, verdict cache
_Code_: `ModelRegistry`

### Domain block

The one `domain` fence under `## Domain and effects` of a code plan.
It names the context, caps, steps, flows and laws of the change, and check-plan, the tsc witness and the rung read it.
_Avoid_: Prose effect list, category section
_Code_: `DomainBlock`

### Contexts card

The one `domain` fence under `## Contexts` of the context map, else of the glossary file.
Each card context groups code owners under one glossary.
_Avoid_: Card path key, a glossary for each code owner
_Code_: `parseCard`

### Effect class

One of fs-read, fs-write, spawn, network, env, clock and random.
A module gets a class from a value import of a node module or from a named global. It also gets the classes of each module that it imports by value.
`astack check effects` compares the classes with the `pure` lines, the caps and the step rows.
_Avoid_: Side effect list, capability
_Code_: `src/astack/domain/imports.ts`

### Composition record

The declared objects, typed arrows, effects, equality, laws, and witnesses for a candidate change.
_Avoid_: Private reasoning

### Abstraction relation

The mapping between a concrete contract or implementation action and its selected model representation.
_Avoid_: Same name means same behavior

### Implementation control

A test or probe that checks an observable implementation contract.
_Avoid_: Model result

### Law control

An implementation control that examines a claimed law on the real function with generated inputs.
A manifest cites it as the witness of the law.
_Avoid_: Model law, sample loop
_Code_: `tests/property/`

### Law instance

One row of `.astack/laws.json` that maps a structure, such as Monoid, to a module and the code symbol of each operation.
Each law of the structure names one test and one planted bug.
_Avoid_: Type class, trait implementation
_Code_: `Instance` in `src/astack/laws/registry.ts`

### Planted bug

An exact text change of real code that breaks one law or one model conformance.
Its test must fail with the change. A test that still passes is vacuous.
_Avoid_: Generic mutation, chaos test
_Code_: `Break` in `src/astack/laws/registry.ts`

### Step table

The JSON file `formal/<Model>.steps.json` with each step that a model run takes, seen through its view.
A conformance test drives the real code with it and asks both questions.
_Avoid_: Trace, golden file
_Code_: `stepTable` in `src/astack/statechart/render.ts`

### Statechart view

The file `formal/<Model>.view.json` that names the variables of a chart state and gives user words to states and actions.
_Avoid_: Chart config, legend
_Code_: `View` in `src/astack/statechart/view.ts`

### Conformance test

A test that reads the tables of a model and drives the real guards with each row.
It compares each verdict of the code with the verdict of the model, and each count both ways.
_Avoid_: Trace replay, model copy
_Code_: `tests/astack/session-guards-model.test.ts`

### Restating invariant

An invariant whose check only repeats one guard or one update of a model action.
TLC cannot fail it on a code change, so the invariant audit of its record names an implementation control.
_Avoid_: Proof of the code, vacuous invariant
_Code_: `tests/astack/model-audit.test.ts`

### ReviewRun

A bounded review whose ledger owns findings, recurrence, and iteration use.
Its fixed growth record survives resumes and later runs.
_Avoid_: Proof admission

### Review record

The one record of a PR at `pr-review-hardening/<branch>.review.json` in the git common dir.
It keeps `baseSha` and `firstReviewedHead`, and each reviewed head joins the end with its stop decision and its reviewer launches.
_Avoid_: Growth file, review log
_Code_: `src/astack/review-record.ts`

### Delta review

A hardening run whose reviewers get only the diff from the last `stop_clean` head of the review record that HEAD holds.
The run keeps the ledger, the comment gate and each gate.
_Avoid_: Partial review, quick review
_Code_: `deltaBase`

### Mixed CI mode

The mode `ci_mixed` of a hardening run whose PR changes CI and another file with the same tool versions.
Each gate blocks, and a clean stop needs the CI read-back.
_Avoid_: CI proof mode
_Code_: `ciMode`

### Effective decision

A current accepted ADR decision or a ratified proposal with checked authority and history.
Its history remains available after a later ADR replaces it.
_Avoid_: Deleted decision

### Decision log

The one file `docs/adr/DECISIONS.md` that holds each decision of today as an entry in astack language.
An entry has a stable number, a claim, a reason, the rejected choices and its evidence. A `gone` line names the successor.
_Avoid_: ADR index, summary of ADRs
_Code_: `parseLog` in `src/astack/decision-log.ts`

### Astack language

The form in which agents write decisions, briefs and handoffs. Each line is notation or one short STE sentence.
It is not for people. An agent translates it to plain words for a person.
_Avoid_: Pseudocode, shorthand

### ADR template

The one form of a new prose ADR, in a repo with no decision log.
It has the header lines, then Context, Decisions, Domain and effects, Consequences and Alternatives considered.
Its Domain and effects part names glossary terms on a `Terms.` line and holds one `domain` fence.
_Avoid_: ADR format, record skeleton
_Code_: `templateProblems` in `src/astack/adr.ts`

### Dated block

A blockquote that starts with `> Note YYYY-MM-DD:` or `> Amended YYYY-MM-DD:` and changes the words of a prose ADR past Proposed.
In a repo with no decision log, it is the only way that the prose of an accepted decision changes.
_Avoid_: Inline edit, errata
_Code_: `amendProblems` in `src/astack/adr.ts`

### Ratified proposal

A Proposed ADR integrated under a ratification process before the fixed implementation base.
Its governing authority remains bound to that integrated record.
Its status does not claim completed implementation.
_Avoid_: New self-approved proposal
_Code_: `AdrRatification`

### Landing metadata

A factual lifecycle value whose permitted change leaves decision authority unchanged.
Its selected Accepted process defines that duty.
_Avoid_: Mutable decision authority
_Code_: `AdrRatification.governingMetadata`

### Ratification process

An accepted decision that defines when an integrated proposal has authority for implementation.
Review must examine its meaning and the actual owner grant.
Git history alone cannot establish that grant.
_Avoid_: Automatic approval from ancestry

### CI proof record

A separate current proof explanation used beside a CI change.
It supplies no authority, implementation, model, or control input.
_Avoid_: Arbitrary formal document
_Code_: `ciProofRecords`

### Session guard

A hook handler that judges one tool call or prompt of an agent session and returns one verdict.
A deny of one guard stays a deny when the dispatcher joins the verdicts of all guards.
_Avoid_: Linter, advisory check
_Code_: `Handler`

### Hook ports

The files, git and profile reads that one hook call gives to each handler through its Context.
`processPorts` binds them once for each call, and the call reads the profile and the git root of a canonical folder once.
_Avoid_: Hook IO, disk helpers
_Code_: `src/astack/ports.ts`

### Hook policy

The four hook groups that a repo selects for its workflow, writing, types and comments.
The checks for work loss and leaks always run.
_Avoid_: Merge grant, global preset
_Code_: `HookPolicy`

### Outbound deny list

The state copy of the hashed names of the companion deny list, which the outbound guard reads before GitHub text leaves the machine.
`bun run deny add` and `bun run deny sync` write it. No copy gives no check, and a bad line denies each GitHub text write.
_Avoid_: Client list, blocklist
_Code_: `src/astack/deny-store.ts`

### Tracker write

A Linear MCP call whose tool name holds a write verb and ends with the word issue or comment.
Snake case and camel case names give the same write. A bulk update is no tracker write. Update and edit get advice, and a new text gets a deny.
_Avoid_: Tool name list
_Code_: `linearWrite`

### Split instruction

A clause in the last person's prompt of a session that asks to open a second or separate PR.
It lets that session open a second PR from one worktree to one base. A negation, a question or a clause that joins PRs gives none.
_Avoid_: Split grant, split permission
_Code_: `splitInstructionIn`

### Base branch authority

The merge rules of the repo at the tip of the PR base branch.
The agent reads them before merging. A local edit changes no rule on the base branch.
_Avoid_: Local profile, working-tree grant
_Code_: `MergeConfig`

### Harness frame

A tag, or a bracket label that is not a Markdown link, at the start of a prompt that a host relays.
Only an explicit `user` source can mark a framed prompt as a direct request from a person.
_Avoid_: Wrapper text, system prompt
_Code_: `humanPrompt`

### Unattended session

A session that the host starts with `CLAUDE_CODE_SESSION_ATTENDED=0` or with an `sdk` entrypoint.
In this session, only a direct prompt with a `user` source counts as a person's input.
_Avoid_: Background mode, headless override
_Code_: `unattendedReason`

### Scratch file

A file outside the project with no `.git` or `.astack/profile.json` at or above it.
A file in the OS temp folder follows the same rule, so a git clone there keeps each check.
A worktree with an external Git folder also keeps each check. The write-time quality hooks skip a scratch file. A commit of it keeps every check.
_Avoid_: Ignored file, temp file
_Code_: `isScratchPath`

### Work-loss command

A git command that discards uncommitted work that `git status` shows in the whole tree or in a folder.
It is an owner gate.
_Avoid_: Destructive command, cleanup
_Code_: `workLossReasons`

### Session repo

A repo or worktree that a static `git init`, `git clone` or `git worktree add` of this session made in a new or empty folder.
A broad discard passes there, and each other gate stays.
_Avoid_: Scratch repo, temp repo
_Code_: `sessionRepoAt`

### Plain form

The command that a shell step runs, after astack drops reserved words and braces and unwraps a known wrapper or a static shell body.
A step that a variable hides is unreadable.
So is a shell that reads its script from a file, an fd or a second stdin source.
_Avoid_: Normalized command, raw command
_Code_: `shellSteps`

### Staged body

The text of a `--body-file` or `git commit -F` file as the earlier steps of its command leave it.
A body hook judges it in place of the disk text. A write that can skip gives an unread body, and the hook judges the disk.
_Avoid_: Pending body, future body
_Code_: `stagedText`

### Hook skip

A git commit or push that runs without the git hooks of the repo.
It is `--no-verify`, `HUSKY=0`, `LEFTHOOK=0` or a `core.hooksPath` folder that does not hold the active hooks. Such a folder needs each active hook in HEAD as an executable file with the same bytes, and no working-tree change. A `core.hooksPath` with a `..` segment or a symlink is a hook skip too. Git config from the environment and an include key are hook skips, unless static `GIT_CONFIG_KEY_<n>` pairs set no hook key. So are an exported or a dynamic `HUSKY` or `LEFTHOOK` value.
_Avoid_: Bypass, quiet push
_Code_: `skipForm`

### Gate record

The record that `astack gates run` writes in the state folder when each gate that applies exits 0 at a clean HEAD.
It holds the blob of the hardening profile at the merge base of the base and HEAD.
A hook-skip push of a recorded source passes when the source and its merge base hold that blob.
It is a mistake guard, not a security boundary.
_Avoid_: Green stamp, gate cache
_Code_: `GateRecord`

### Skill word budget

The cap on the `*.md` words of each skill tree and on their total, in `scripts/lib/budget.json`.
`bun run budget` fails when a skill or the total passes its cap.
_Avoid_: Size limit, token budget
_Code_: `budgetReport`

### Skill eval ledger

The list `evals/skills/ledger.json` with the text hash, the verdict and the evidence of each skill edit.
A judgment edit names a result file, and a mechanical edit names its reason.
_Avoid_: Test report, benchmark
_Code_: `LedgerEntry` in `scripts/lib/skill-ledger.ts`

### Installed copy

A skill folder that an install or a build wrote, such as a plugin cache or `dist/`.
An agent reads it, but never edits it, because the next install or build replaces it.
_Avoid_: Plugin copy, local skill
_Code_: `marketplace/plugins/astack/skills/mode/playbooks/reflect.md`

### Source checkout

A git work tree that tracks a skill, outside an installed copy and the apply `managed` list.
An accepted skill edit goes there. With no source checkout, the edit goes to Backlog.
_Avoid_: Source copy, repo copy
_Code_: `marketplace/plugins/astack/skills/mode/playbooks/reflect.md`

### Finding event

One JSON line in the `events.jsonl` file of a session folder for one STE or comment finding of a hook.
It holds the rule, the surface, the outcome and a fingerprint, and no sentence, comment or path.
_Avoid_: Fire log, telemetry record
_Code_: `FindingEvent`

### Zero-use part

A skill, agent, command or module with no measured use in 30 days and no live dependent.
A live dependent is code, a route, a test or an accepted ADR that needs the part.
_Avoid_: Unused code, dead skill

### Session boundary

The plan edits that follow the merge of a `now` session PR. They run once and commit first on the next session branch.
The last session PR carries the close and deletes the plan.
_Avoid_: Plan sync, plan-only PR
_Code_: `marketplace/plugins/astack/skills/plan/references/upkeep.md`

### Graduated row

A decision row that shrinks to `Graduated to NNNN.Dm` when that decision resolves.
It leaves the live rows, and its handle never becomes live again.
_Avoid_: Deleted row
_Code_: `Retirement`

### Plan state folder

The folder `astack/plans/<slug>/` in the git common dir of a plan. It holds the trail, the drafts and the session records.
A plan path finds it from any folder.
_Avoid_: Plan cache
_Code_: `planStateFor`

### Codex hook trust

The trust status that Codex reports for one hook in its `hooks/list` reply: `trusted`, `managed`, `modified` or `untrusted`.
Codex binds it to the hook hash and to a content hash that changes in each release, so a pinned hook hash proves no trust.
_Avoid_: Trusted hash, pin match
_Code_: `CodexHooksRead`

### Hardening profile rule

A rule that a review profile must pass before a hardening run loads it.
Apply, `astack check hardening-profile` and doctor read one list of these rules, and each problem has a repair.
_Avoid_: Profile lint, profile schema
_Code_: `reviewProfileProblems`

### Review stub

The thin `pr-review-hardening` skill that apply writes into a repo and each skill mirror.
It invokes the engine `astack:pr-review-hardening`, and it holds no copy of the loop.
With no plugin, it runs no step and gives one install line.
_Avoid_: Fallback loop, loop copy
_Code_: `renderReviewCopies`

### Fixture template

A git repo, or a folder of repos, that a heavy test file builds once and copies for each test.
Each copy points its git config at itself, so a write in a copy never reaches the template or another copy.
_Avoid_: Shared repo, golden repo
_Code_: `buildTemplate`

### Waiting item

A call that only the owner can take.
Examples are a PR that needs a review under the repo rules, an open question, a draft finding and an owner gate.
A status ask lists each waiting item on its own line. A checkpoint reply names up to 3 and gives their count past 3.
_Avoid_: Pending call, owner todo
_Code_: `marketplace/plugins/astack/skills/mode/references/resume.md`

### Head check

The run of `astack check pr-head` before a text acts on a PR.
A text goes on only after exit 0 with an `ok:` last line, or exit 3 with a `no_pr:` last line.
After `stop: HEAD does not hold PR_HEAD`, the one next step is a pull of the PR branch and a second run.
Each other result stops the text.
_Avoid_: Manual head check, head compare
_Code_: `src/astack/cli/commands/check/pr-head.ts`

### Source scan

The one pass that splits a TS or JS file into tokens and comments for the comment hook and the type hook.
A slash after a value is a division. A word after `.` or `?.` ends a value, and so does a keyword that takes no operand.
A scan that a token does not close gives no comments, and the comment hook reads no part of that file.
_Avoid_: Comment lexer, JS lexer
_Code_: `src/astack/types/scan.ts`

### Worker card

The short rule file `references/worker.md` of `astack:mode`, capped at 300 words, that every delegate reads after `SKILL.md`.
Its first rule keeps the four fixed rules in every bar, and its remaining rules make the brief's bar the whole bar.
_Avoid_: Delegate manual, worker prompt
_Code_: `marketplace/plugins/astack/skills/mode/references/worker.md`

### Delegate read set

The explicit direct-file read set for `astack:delegate` and any unclear role, measured by `scripts/skill-load-report.ts`.
It holds `mode/SKILL.md` and `mode/references/worker.md`, capped at 2,000 source words in total.
_Avoid_: Full mode load, prompt token count
_Code_: `scripts/skill-load-report.ts`
