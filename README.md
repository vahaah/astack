# astack

**From goal to merged PR, with you at every decision.**

Read the write-up: [astack on vahaah.com](https://vahaah.com/astack/).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/hero-dark.svg">
    <img alt="The astack name and the tagline above two rows of steps. The first row is Goal, Plan, Build and Proof. The second row is Review, PR, Harden and Merge. Build starts with a failing test. Merge follows the host rules. A return arrow has the label f compose g. The caption says that this composition is an analogy. astack checks only the parse and admit steps of the proof as a composition." src="docs/hero-light.svg" width="720">
  </picture>
</p>

<p align="center"><a href="#quickstart">Install</a> · <a href="#how-it-works">Workflow</a> · <a href="marketplace/plugins/astack/skills/mode/references/card.md">Rule card</a></p>

astack adds skills and a CLI to coding agents such as Claude Code, Codex and Cursor.
Use a skill on its own or select a workflow for your repo.
The agent follows your instructions and the rules in `AGENTS.md`.
Start with the [Quickstart](#quickstart).

- 28 skills: instructions for plans, builds, reviews, pull requests, tickets, documents and the control of terminal, web and mobile apps.
- 5 subagents: 2 read-only reviewers for TypeScript and PostgreSQL, and 3 helpers that the skills start.
- 5 rules files: the rule card, the coding and comment rules, and the TypeScript and PostgreSQL packs.
- Hooks for Claude Code, Codex, Cursor, Grok Build and Antigravity. Their 12 handlers protect work, check outbound text and run the checks that your repo selects.
- The `astack` CLI for plan sessions and 18 checks. These include the [change proof](#change-proof) for repos that require a contract and a model check.

## Contents

- [What is checked, and where](#what-is-checked-and-where)
- [Quickstart](#quickstart)
- [How it works](#how-it-works)
- [Why astack](#why-astack)
- [Foundations](#foundations)
- [Install by client](#install-by-client)
- [The CLI](#the-cli)
- [Hooks in detail](#hooks-in-detail)
- [Applying astack to a repo](#applying-astack-to-a-repo)
- [Runtimes, files and environment](#runtimes-files-and-environment)
- [Releases](#releases)
- [Hook profiles](#hook-profiles)
- [Language review packs](#language-review-packs)
- [Build and verify](#build-and-verify)
- [Source layout](#source-layout)
- [Private companion](#private-companion)
- [Contribute](#contribute)
- [Licence and credits](#licence-and-credits)

## What is checked, and where

Protection against work loss runs without repo settings. The outbound guard needs a local deny list to recognize private names.
Choose [automatic checks](#hook-profiles) separately from [merge rules](#merges).

| Layer | What runs | Where | What it guarantees |
|---|---|---|---|
| Skills and rules | Instructions the agent follows: plan, TDD, deslop, review, hardening | In the agent | Nothing by itself. They guide the agent, and a model can still ignore them |
| Hooks | `astack hook` for the active client | On agent events | The default guards protect work and outbound text. The repo selects any other checks. Grok Bot has no hooks |
| CLI checks | `astack check …` (see [The CLI](#the-cli)) | Locally and in CI | A pass or a fail for the property that check names. `review-growth` warns and still exits 0. `ci-pins` can exit 3 |
| CI | This repo's Check workflow runs `bun run check` on a push to main and on each pull request. A product repo runs its own workflows. The hardening profile mirrors those jobs and may include `change-proof` | On the runner, and in the hardening run | A pull request workflow tests the merge of the head into the base. GitHub reports the check on the head. The proof gate diffs from the merge base, and the manifest `base` must be an ancestor of it |
| You | The task, scope and any decisions that need your input | In the conversation or repo instructions | The agent follows these instructions and the host rules |

```mermaid
flowchart TD
  goal[Example with all checks] --> plan["Choose a plan with /astack:plan"]
  plan --> spec["Spec and tickets (write-ticket)"]
  spec --> build["Build on a branch, failing test first (tdd)"]
  build --> gates{"Gates: lint, types, tests, astack check …"}
  gates -->|fail| build
  gates --> proof{"change-proof: contract, ADRs, TLC positive, negative and restored runs"}
  proof -->|fail| build
  proof --> review["/astack:code-review: standards and spec"]
  review --> pr[Open the PR]
  pr --> ci{CI on the pushed head}
  ci --> harden["/astack:pr-review-hardening: reproduce each finding"]
  harden --> policy{Repo and host rules}
  policy --> merge[Merge]
  hooks[["Hooks: work loss, outbound text and selected checks"]] -.-> build
  hooks -.-> pr
```

<details>
<summary>Text version of the flow chart</summary>

In this example, the repo uses the full workflow. You name the goal. `/astack:plan` asks for your choices.
Spec and ticket skills split the work. The agent builds on a branch, starting from a failing test.
The gates run lint, types, tests and the astack checks. A failure returns to the build.
The `change-proof` gate checks the contract and ADRs and runs TLC. A failure returns to the build.
The agent reviews the branch and opens the PR.
CI runs on the pushed head. A pull request workflow tests the merge into the base.
Hardening reproduces each finding. The agent follows the merge policy of the base branch.
The host enforces branch protection.

</details>

## Quickstart

Choose a signed tag from [the release list](https://github.com/vahaah/astack/releases). Check its release notes for the hook defaults.

The CLI runs on Node 22 or later, or on Bun. `bun run check` and `bun run apply` need Bun. `astack check proof` and the `change-proof` gate also need Java 17 or later. The checker fetches the pinned TLA+ `tla2tools.jar` v1.7.4 and verifies its SHA-256 on every use. See the [formal-model runbook](docs/runbooks/formal-models.md).

A repo can use the skills and review tools without formal proof.
If your repo requires that gate, follow the [migration guide](docs/runbooks/change-proof-migration.md).

```sh
ASTACK_TAG='<signed tag>'
ASTACK_RELEASE="$HOME/.local/share/astack/releases/$ASTACK_TAG"
git clone --branch "$ASTACK_TAG" --depth 1 https://github.com/vahaah/astack.git "$ASTACK_RELEASE"
```

Before you install, review the tag's commit and verified signature. Use a new folder for each release.

Point a stable link at the release folder. Claude Code and the shared rules read the release through this link, so an [update](#update) only moves the link:

```sh
ASTACK_CURRENT="$HOME/.local/share/astack/current"
ln -sfn "$ASTACK_RELEASE" "$ASTACK_CURRENT"
```

The generated builds under `dist/` are committed, so the checkout is ready to install. For Claude Code:

```sh
claude plugin marketplace add "$ASTACK_CURRENT"
claude plugin install astack@astack
```

To add shared instructions, link the rules you want from [`dist/README.md`](dist/README.md). Use `$ASTACK_CURRENT` as the repository root. Run `doctor` to examine the setup.

```sh
"$ASTACK_RELEASE/dist/claude-code/astack/bin/astack" doctor
```

Describe the task in your own words. To find a playbook, use `/astack:mode` or `/astack-mode` in flat builds such as Cursor.

## How it works

Use only the skills you need. The examples below show a project that selects the full workflow.

### The daily path

```mermaid
flowchart TD
  name[You name the work] --> pick{The requested task}
  pick --> plan["Requested plan with /astack:plan"]
  pick --> build[One clear change: build on a branch]
  pick --> bug[A bug report: show the failure]
  plan --> build
  bug --> cause[Write the root cause]
  cause --> build
  build --> gates[Run the gates]
  gates --> clean[Clean the diff]
  clean --> review[Review the branch]
  review --> openPr[Open the pull request]
  openPr --> harden[Harden when the profile asks]
  harden --> land[Follow repo rules to merge]
  land --> next[Plan the next session]
  classDef cmd font-family:monospace
  classDef gate stroke-width:2px
  class plan cmd
  class gates,review,harden,land gate
```

<details>
<summary>Text version of the daily path chart</summary>

You name the work.
The request selects the route.
An explicit astack plan starts with `/astack:plan`, then a build.
One clear change goes straight to a build on a branch.
A bug report shows the failure, then you write the root cause, then you build.
The build runs the gates.
You clean the diff, review the branch and open the pull request.
You harden when the profile asks.
Merge under the repo rules, then plan the next session.

</details>

For a small change, start with the code and run the relevant repo checks.
The [rule card](marketplace/plugins/astack/skills/mode/references/card.md) names the skill for each kind of work, and the agent opens it before the first edit.
A plain question, a command, a rename or a one-line edit needs no skill.
A ticket key alone starts no planning interview. Use the host plan mode for a native plan.

### One plan session is one pull request

| Shape of the work | Start with |
|---|---|
| One ticket | The `/astack:mode` Feature playbook |
| One plan session | `astack session start <plan>` |
| A stack of pull requests | Autopilot-stack |
| A programme | `astack board <plan>`, then Orchestrate |

```mermaid
flowchart TB
  startNode["astack session start"] --> wave[One wave of steps]
  wave --> land[Land the commits in order]
  land --> more{More waves?}
  more -->|Yes| wave
  more -->|No| point["astack session checkpoint"]
  classDef cmd font-family:monospace
  class startNode,point cmd
```

<details>
<summary>Text version of the session chart</summary>

`astack session start` starts one wave of steps.
That wave lands the commits in order.
When more waves remain, the session starts another wave.
When no wave remains, `astack session checkpoint` records the point.

</details>

For an astack plan, `astack session start <plan>` starts the next session.
Work in sequence by default. For requested parallel work, the main thread integrates commits in plan order.
Use `astack session checkpoint` to format a progress report or `astack board <plan>` to inspect the programme.

### Common requests

| You ask for | What the agent does |
|---|---|
| A bug fix | Reproduce the failure and trace its cause |
| A plan | Use the host plan mode or the requested `/astack:plan` format |
| Status | Read the work state and report pending decisions |
| Review only | Report findings without edits or a merge |
| A PR | Run the repo checks and create or update the PR |
| "babysit" | Watch the PR through CI and review |
| "merge when green" | Merge after the required checks pass under the repo rules |
| "full send" | `astack:full-send` takes the change through merge under the repo rules |
| "full stop" | `astack:full-stop` leaves the PR open and reports readiness |

### Merges

Use the native PR tools. Read the applicable `AGENTS.md` files and the merge settings in `.astack/profile.json` on the target branch.
The host enforces branch protection. The agent follows the task and any repo restrictions.
If the repo has no merge settings, astack adds no approval step.
A review request or a request to stop before merge still ends before the merge.

Set `merge.authority` to `turn` to require explicit approval.
List exceptions in `merge.standingBases`. With `standing`, the profile requires no extra approval.
Set `merge.requireChecks` to `true` to require passing checks on the current head.
Use host rules for mandatory enforcement.

Earlier versions of `astack init` and apply wrote `turn` by default.
Review that setting on upgrade. Keep it only if the repo requires approval.

## Why astack

astack stands on other people's work. It adapts text from four MIT projects, listed file by file in [NOTICE](NOTICE). Each is worth using on its own. The right choice depends on what you need.

| Option | What it gives you | When to choose it |
|---|---|---|
| A plain rules file (`AGENTS.md`, `CLAUDE.md`, Cursor rules) | Your conventions in one file, read every session | Small projects, or when you want no extra tooling |
| [pstack](https://github.com/cursor/plugins/tree/main/pstack) | Lauren Tan's (poteto) skills, principles and multi-model mode for rigorous agent work in Cursor | You want that method as its author maintains it |
| [Matt Pocock's skills](https://github.com/mattpocock/skills) | Small, composable engineering skills (grilling, TDD, review, triage) that work with any model | You want individual skills to pick from |
| [Cursor team kit](https://github.com/cursor/plugins/tree/main/cursor-team-kit) | The Cursor team's skills for CI, PRs and review | You work mainly in Cursor and want its team's flow |
| [tstack](https://github.com/t3dotgg/tstack) | Theo Browne's skills that take a change to a merged PR, watch it, and get reviews from several model families | You want those skills as their author maintains them |
| astack | Skills, hooks and a CLI for several clients | You want the same repo checks across clients |

astack adds the following features.

- `astack check laws` runs the laws behind a name such as `UsageMonoid`, and it kills a planted bug for each one.
- `astack statechart` turns a TLA+ model into a chart for you and a step table for your tests.
- Hooks protect work and check public GitHub text against the outbound deny list. Each repo can enable checks for language, types, comments and workflow.
- Use the native merge tool. A merge needs extra permission only when the task or repo requires it.
- The companion config lists `ciOnlyGates` and `ciParity`. Apply compares the hardening gates with the repo workflows and writes those gates into the hardening profile.
- A capability map decides what each client build receives.


## Foundations

### What ChangeProof proves, and what it does not

`astack check proof` reads the manifest of the change under `.astack/proof/` and admits the change only when all of these hold:

1. The manifest parses as version 1 JSON with only its known keys. Its `base` is a full commit. Without `--base`, that commit is the diff base and an ancestor of `HEAD`. With `--base <ref>`, the diff base is the merge base of the ref and `HEAD`, and the manifest base must be an ancestor of it. So the proof of a PR stays valid when main moves.
2. Its `scope` rows cover every changed, staged, removed and untracked path since the diff base.
3. The domain contract resolves. That is the glossary, the aggregate symbol, the terms and invariants, and each cited ADR decision. A cited ADR must have status Accepted, unless the reference has an `integrated-proposal` ratification. Then the governing ADR stays Proposed and the process ADR stays Accepted. ADR 0007 is superseded by ADR 0008. The code does not limit that route to those two files. `governingMetadata` set to `landed-header-value` is the ADR 0008 option. It allows one `Landed` header value to differ. With `--base <ref>`, the check also reads each ratified record at the merge base. A move of main that changes the authority of that record stops the proof, and the stop names the record and both commits.
4. The spec-drift matrix passes, and each named criterion has a links row.
5. The changed paths give the proof rung. The model registry `formal/models.json` maps each path to the models that cover it. A covered path, a model file or the registry gives R4. A contract-only path gives R0, and each other path gives R1. An uncovered path under a fail-closed glob of the registry stops. The `proof.minRung` floor of `.astack/profile.json` can only raise the rung, and the higher floor of the diff base and the tree applies. A repo with no registry runs its manifest model at R4.
6. Only R4 runs TLC (`tla2tools.jar` 1.7.4, SHA-256 pinned). The manifest model runs first, then each other selected model, one triple each. A triple passes the model, then finds the named violation in the negative mutation, then passes the restored model. Each run uses a temporary copy. Each run has a deadline of at most 60 seconds. The candidate inputs are hashed before and after the runs. The check does not read a stored receipt.

Exit 0 means admitted. Exit 1 means missing or invalid evidence, or a tool failure. Exit 2 means wrong arguments or a schema failure. `--summary` prints the intent as `UNVERIFIED` and runs nothing, so it is never a proof.

The manifest fields are `version`, `change`, `base`, `scope`, `domain`, `category`, `abstraction`, `model`, `negative` and `limits`. The [proof contract](marketplace/plugins/astack/skills/pr-review-hardening/references/proof-contract.md) defines each field.

The receipt names the manifest base, the diff base, the head commit and a digest of the candidate inputs. Those inputs are the index, the worktree files and any ratification history.

What it does **not** prove:

- **That the code matches the model.** Each `relation` row names a function and a model action, and the check reads only those names. A model with a [step table](#one-state-machine-in-the-code-in-tla-and-on-a-chart) has a test that drives the real function. For each other model, tests and review cover that link.
- **Anything beyond the model's bounds.** TLC explores a finite state space under the stated assumptions.
- **That the model is about the change.** A `**` scope with one model admits any path, so the coverage is only as specific as the manifest.
- **Facts outside the model,** such as the truth of an ADR's `Landed` value. ADR 0008 leaves that to human review.

### Name it by its mathematics, prove it by its laws

astack asks an agent to think in Haskell in each language, and to write the idioms of the repo.

```haskell
parse   :: Unknown -> Either E A       -- once, at the system edge
step    :: S -> Event -> Either E S    -- pure and total
run     :: Event -> IO (Either E S)    -- a thin shell
```

A name such as `UsageMonoid` tells a caller that a fold in chunks is safe. So the name needs its laws, and the laws must run.

| The caller | Structure | Law that a test must hold |
|---|---|---|
| folds in chunks on many machines | `Monoid` | `(a <> b) <> c = a <> (b <> c)`, and `mempty` changes nothing |
| gets a message twice or late | `Semilattice` | also `a <> b = b <> a` and `a <> a = a` |
| reads text that a person wrote | `Retract` | `parse . print = Right` |
| drives a state machine | `Coalgebra` | the code takes each step of its TLA+ model, and no other |

`astack check laws --structures` prints all 17 structures.
`.astack/laws.json` maps each one to the code, one symbol for each operation.
`astack check laws` runs each law test on the real code, then plants a bug that the test must catch. A test that still passes proves nothing, and the check says so.
It works with TypeScript, JavaScript, Python, Go, Rust and Swift tests.

The findings are advice. To block on them, set this in `.astack/profile.json`:

```json
{ "laws": { "enforce": "block" } }
```

The check reads a tree and needs no pull request.

### Decisions in one log

[docs/adr/DECISIONS.md](docs/adr/DECISIONS.md) holds each decision of astack as one entry. An agent reads the whole log before a design.

```adr
0035.D3 unreadable record => exit 1 && fullRun && report names error
    unreadable = not JSON | wrong shape | short SHA | read error; missing file = 0035.D2 Full, exit 3
    absent `heads` => valid record, heads == []
    No command overwrites an unreadable record.
    repair = by hand; growth check = unavailable, not zero
    save = write temp file >=> rename; failed save => old record kept
  why stop on one bad file would block each later run
  over stop run on unreadable record
  by control:review-cli-unreadable, control:review-store-atomic
```

The first lines say what holds. Each line is notation or one short sentence, the form that is easier to follow.
`why` gives the reason, `over` the rejected choices, and `by` the test, model or file that holds it.
`astack check adr` refuses people language and evidence that does not exist. It also counts the decisions that only a review holds.
In [our exams](evals/language/README.md), agents acted on the log as well as on the 45 files that it replaces, with 24% fewer tokens.
A person can ask an agent to explain an entry in plain words.

### One state machine in the code, in TLA+ and on a chart

`astack statechart <Model> --write` runs the pinned TLC once and writes two files.
One is a Mermaid chart in the words of a user. The other holds each step of the model as JSON.
A test in any language drives the real function with that table and asks two questions.
Does the code take each step of the model? Is each step of the code a step of the model?
[The SessionRepo chart](formal/SessionRepo.mmd) and [its test](tests/astack/session-repo-model.test.ts) show both.

A law can also name a [Lean 4](https://lean-lang.org) theorem as a second witness. Lean is optional, and a run without it says that nothing checked the theorem.

What stays an analogy:

- The workflow. Plan, build, review and merge are not a category, and a skill is no typed arrow.
- The hero image. `f ∘ g`, `⊢` and `∎` are notation for the idea.

What a pass does not prove:

- A law test covers generated values. It is evidence, not a proof for each value.
- A step table covers the finite states of one view. It says nothing about timing, I/O or a scheduler.
- A Lean theorem covers its own text. The test of the same law covers the code.

## Install by client

One source builds for Claude Code, Codex, Cursor, Antigravity, Grok Build, Grok Bot and other Agent Skills clients. All commands assume `ASTACK_RELEASE` points at your checkout (see [Quickstart](#quickstart)).

### Claude Code

Add the marketplace from the stable link `$ASTACK_CURRENT`, so that an [update](#update) only moves the link:

```sh
ASTACK_CURRENT="$HOME/.local/share/astack/current"
ln -sfn "$ASTACK_RELEASE" "$ASTACK_CURRENT"
claude plugin marketplace add "$ASTACK_CURRENT"
claude plugin install astack@astack
```

The plugin carries its CLI and hooks. Link the shared rules as [`dist/README.md`](dist/README.md) describes, with `$ASTACK_CURRENT` as the repository root.

### Grok Build

Grok Build installs the Claude plugin build from its folder in the release:

```sh
ASTACK_CURRENT="$HOME/.local/share/astack/current"
ln -sfn "$ASTACK_RELEASE" "$ASTACK_CURRENT"
grok plugin install "$ASTACK_CURRENT/dist/claude-code/astack" --trust
```

Grok keeps a copy of the plugin, so the link does not move it to a new release. Grok Build reads the shared rules that you linked for Claude Code.

### Codex

```sh
codex plugin marketplace add "$ASTACK_RELEASE"
codex plugin add astack@astack
```

Then follow [`dist/codex/README.md`](dist/codex/README.md). Trust the four astack hooks in `/hooks` and put the CLI on `PATH`. Add the rules fragment with `astack print codex-agents`. Codex calls skills with `$`, as in `$astack:plan`.

### Cursor

Use the local-copy procedure in [`dist/cursor/astack/README.md`](dist/cursor/astack/README.md). The build includes flat skills, scoped rules, read-only reviewers and hooks. For cloud agents, see [the Cursor cloud guide](docs/runbooks/install-cursor-cloud.md).

### Antigravity

Install the native build with `agy plugin install "$ASTACK_RELEASE/dist/antigravity/astack"`. Then follow [`dist/antigravity/astack/README.md`](dist/antigravity/astack/README.md). Do not let `agy` convert the Claude Code plugin, because the converted hooks protect nothing. CoCode needs its own copy of the plugin, and that README gives the step.

### Grok Bot

Follow [the Grok Bot guide](docs/runbooks/install-grok-bot.md). This target ships no astack hooks. It adds the `astack-rules` and `astack-sync` skills, so it holds 30 skills.

### Other Agent Skills clients

`dist/agentskills/` holds portable skills and a rules fragment. Use a project install and keep each skill's other files. Avoid duplicate global copies when a client already loads the plugin.

### Update

Clone each new signed tag into a new folder, as the [Quickstart](#quickstart) does. Review the commit and the signature of the tag first. Then update each client.

Claude Code reads the marketplace from the folder that you added. `claude plugin marketplace update astack` reads that folder again, and does not find a new release folder. So the [Quickstart](#quickstart) adds the marketplace from the stable link `$ASTACK_CURRENT`. These commands point the link at the new release and update the plugin:

```sh
ASTACK_CURRENT="$HOME/.local/share/astack/current"
ln -sfn "$ASTACK_RELEASE" "$ASTACK_CURRENT"
claude plugin marketplace update astack
claude plugin update astack@astack
```

Then restart Claude Code. The shared rules that you linked through `$ASTACK_CURRENT` follow the link.

Grok Build keeps a copy of the plugin, and `grok plugin update astack` keeps the old copy. These commands remove the copy and install the new release. `--keep-data` keeps the data of the plugin:

```sh
grok plugin uninstall astack --keep-data
grok plugin install "$ASTACK_CURRENT/dist/claude-code/astack" --trust
```

Then restart Grok Build.

An older install that added the marketplace from a release folder needs one move to the link. `claude plugin marketplace remove astack` also removes the plugin and its saved options. These commands add the marketplace from the link and install the plugin again:

```sh
claude plugin marketplace remove astack
claude plugin marketplace add "$ASTACK_CURRENT"
claude plugin install astack@astack
```

Link the shared rules of such an install through `$ASTACK_CURRENT` too.

Codex keeps the real path of the marketplace folder, also when you add a link. These commands move the Codex marketplace to the new release folder and add the plugin again:

```sh
codex plugin marketplace remove astack
codex plugin marketplace add "$ASTACK_RELEASE"
codex plugin add astack@astack
```

Point the `astack` CLI link of the Codex install at the new release. Run step 4 of [`dist/codex/README.md`](dist/codex/README.md) again. It replaces the astack block in `~/.codex/AGENTS.md`. Trust each changed hook again in `/hooks`. Then start a new Codex session.

For Cursor, move the old local copy to a backup. Copy the new build as [`dist/cursor/astack/README.md`](dist/cursor/astack/README.md) says. Then reload Cursor. Start a new cloud agent after an update.

For Antigravity, run `agy plugin uninstall astack`, install the new build and start a new session. With CoCode, do the copy step of [`dist/antigravity/astack/README.md`](dist/antigravity/astack/README.md) again.

For Grok Bot and other Agent Skills clients, install the new files as their guides say.

Then run `astack doctor`. It reports the installed copies and each Codex hook that you must trust again.

## The CLI

```sh
"$ASTACK_RELEASE/dist/claude-code/astack/bin/astack" --help
```

| Command | Purpose |
|---|---|
| `astack session start\|checkpoint\|handoff\|resume` | Run one plan session. Checkpoint prints a package for the skill to post on the PR |
| `astack board <plan>` | Show what to merge, what is active and what can start. Do not commit the board |
| `astack check plan\|pr\|ticket\|ste\|types\|comments` | Run one check |
| `astack check pr-head` | Check that HEAD equals or descends from the PR head fetched with `gh` |
| `astack check ci-pins --base <ref>` | Compare CI tool versions with the merge base. Exit 3 and a `ci_proof:` line only when the diff changes CI files, plus the manifest of the change, a deleted manifest or declared proof records under `formal/`, and the tool versions stay the same. Exit 3 and a `ci_mixed:` line when the diff also changes another file or a proof record fails, with the same tool versions. A changed tool version exits 1 |
| `astack check review-growth` | Report advisory diff growth since the fixed first-review commits. A warning still exits 0 |
| `astack review base --head <ref>` | Read the review record of the branch. Exit 0 and a `delta:` line with the last `stop_clean` head of the record that HEAD holds, else exit 3 and a `full:` line. An unreadable record exits 1 |
| `astack review record --base <ref> --head <ref> [--decision <stop> --launches <n>]` | Create the review record of the branch, or add a reviewed head with its decision and launches. It never writes over an unreadable record |
| `astack check spec-drift` | Check that each declared criterion links to a test control. A pass shows traceability, not coverage. Findings exit 1 |
| `astack check hardening-profile` | Check `.claude/pr-review-hardening.profile.md` with the rules that apply uses. Each problem prints with its repair and exits 1. A missing profile or fenced block exits 2. `astack doctor` runs the same rules |
| `astack check effects [--plan <file>] [--base <ref>] [--json]` | Compare the effect classes of each module with the `pure` lines and caps of the contexts card and with a plan domain block. Each finding is advice, and the check exits 0 |
| `astack check adr [--base <ref>]` | Check the decision log `DECISIONS.md`: its notation, its word caps, the evidence of each entry and the count of decisions that only a review holds. With `--base`, no number leaves the log and no new prose ADR passes. A repo with no log keeps the rules of its prose ADR files. Problems exit 1 |
| `astack check laws [--block]` | Run each law test of `.astack/laws.json` on the real code, then with a planted bug that it must catch. Also run the code mutation of each model in `formal/models.json`. Each finding is advice, and `--block` makes it exit 1. `--structures` prints the signature and the equations of each structure |
| `astack check flakes [--repo <owner/name>] [--runs <n>]` | List the GitHub Actions checks that failed and then passed on the same code, in a rerun or between a pull request and its merge. It reads the last 300 runs. `again` marks a check that did this in 2 runs or more. The list is a signal, and it never reruns or blocks a check |
| `astack statechart <Model> [--steps \| --write \| --check]` | Draw one TLA+ model as a Mermaid statechart in the words of a user, and store each step as JSON. A test in any language drives the real code with that table. `--check` exits 1 when the stored files differ from the model |
| `astack proof init <change> [--base <ref>] [--model <name>] [--plan <file>]` | Write the manifest skeleton of one change and delete each unedited manifest of its base. It leaves each judgment field empty, so the proof still stops |
| `astack check proof [--base <ref>] [--summary]` | Admit a change only with a domain contract, composition records and the model runs of its proof rung. It prints every stop that it can find before the first model run. A cited ADR is Accepted, or Proposed with an integrated-proposal ratification. `--summary` runs nothing and prints `UNVERIFIED`. Needs Java 17 or later |
| `astack check comments\|types [--staged\|--base <ref>]` | Fail when an added comment is in a class that no keep rule covers, or when an unsafe type-pattern count rises in a file |
| `astack check migrations` | Compare the migrations a local Supabase stack applied with the files on the branch. It prints a reset command and never runs it |
| `astack check stack-config` | Compare watched files with the record from `astack stack start`. It prints a restart command and never runs it |
| `astack stack start` | Start a long-lived local Supabase stack and record the watched files of this checkout |
| `astack gates run --base <ref>` | Run the gates of `.claude/pr-review-hardening.profile.md` on a clean tree, as the hardening run does. When each gate that applies exits 0, record HEAD and the profile blob at the merge base in the state folder. A HEAD that changes the profile gets no record. Then a push of that HEAD can skip the git hooks |
| `astack plan …`, `astack plan-ticket` | Plan trail, drafts, the delegation grant, ticket bodies and key write-back. Never calls a tracker |
| `astack watch-pr [--pr <n>]` | Watch one pull request through `gh`, and print each verdict |
| `astack managed <path>` | Print whether apply writes the path or the repo owns it. Exit 0 when the owner is known, and 2 when the profile cannot tell |
| `astack print codex-agents\|cursor-install` | Print install text from the repository build |
| `astack init` | Write `.astack/profile.json` for a repo. It never makes a commit |
| `astack doctor` | Report the runtime, installed copies, duplicate skills and the hook trust that Codex reports. Also count the STE and comment hook findings of the last 7 days by rule, surface and outcome. `--skip-profile <dir>` skips a Claude config folder on purpose. Doctor writes only its skip file, its runtime file and the state that `codex app-server` keeps in `CODEX_HOME` |
| `astack skill-path <plugin>:<skill> [file]` | Print the path of a skill file |

Keep the plugin folder beside the launcher so reference discovery works. The standalone `dist/cli/astack.js` serves checks in CI and git hooks and carries no skill library.

The [review checks runbook](docs/runbooks/review-checks.md) gives the commands for `review-growth` and `spec-drift`.

### Change proof

In repos that use this gate, each change adds its own manifest at `.astack/proof/<change>.json` and deletes each manifest of its base. `astack check proof` reads the one manifest there, and with `--base` the one that the diff adds. A tree with no manifest there reads the legacy `.astack/proof.json`. The manifest names a fixed `base` commit, the `scope` paths and their obligations. It also names the TLA+ model references and the domain contract. That contract is the glossary, the aggregate, the terms and the invariants. The registry `formal/models.json` and the `proof.minRung` floor set the proof rung, so a docs-only diff starts no Java process. The check fails when any part is missing or stale. With `--base <ref>`, the diff starts at the merge base of the ref and `HEAD`. The manifest `base` can be older than that merge base, so a merge to main keeps the proof of a PR valid. Without `--base`, the diff starts at the manifest `base`, so a merge of main puts the paths of main in scope. So pass `--base origin/<base>` in the proof job of CI and in the `change-proof` gate. Do not move `base` after such a merge. Fetch enough git history in CI for `base` and the merge base to resolve.

To require proof, add one gate named `change-proof` to the review profile. That gate must block on failure and cover every path. Its command runs `astack check proof`, such as `astack check proof --base origin/main`. `review-growth` warns and still exits 0. `spec-drift` exits 1 when a link is missing. Neither replaces the proof gate. Add `interrogate` only when you want that review.
The [formal-model runbook](docs/runbooks/formal-models.md) gives the required workflow and the retry tutorial.
The [migration guide](docs/runbooks/change-proof-migration.md) explains adoption in existing repositories.

## Hooks in detail

Claude Code, Codex and Grok Build call `astack hook claude-code <event>`. Their events are session start, prompt submit, tool use and stop. On those clients a deny exits 2 and writes the reason on stderr.

Cursor calls `astack hook cursor <event>`. `encodeCursor` always exits 0 and writes JSON on stdout. A deny before a shell, an MCP call or a tool is `{"permission":"deny"}`. A deny of the prompt is `{"continue":false}`.

Antigravity calls `astack hook antigravity <event>` for session start, tool use and stop. It exits 0 and prints JSON. [The Antigravity page](docs/reference/antigravity-hooks.md) gives the rules and the tested facts.

`afterFileEdit` and `afterAgentResponse` do not block. An edit saves a type, comment or STE finding. The reply event saves text only when the repo enables STE. At `stop`, a saved finding comes back as `followup_message`.

Cursor can refuse a write before it runs or report a problem after the edit. A shell or MCP denial blocks the action.

| Handler | Runs on | What it does | Group |
|---|---|---|---|
| `destructive` | shell, write, edit | Protects uncommitted work and state records. Stops database resets and force-pushes to shared branches. Workflow checks also detect skipped git hooks | Default |
| `duplicate-pr` | prompt, shell, MCP | Denies `gh pr create` for a branch that already has an open PR, or a body that shares a ticket key with an open PR. It also denies a `Part of` link to an open PR, and a second open PR of one session, worktree, repo and base. A stacked base or a split instruction in the last person's prompt passes | `workflow` |
| `outbound` | shell, MCP | Denies a GitHub issue, PR, release, gist, repo or API text with a name of the outbound deny list when a target is public or unknown. The reason names only the hash prefix. Run `bun run deny sync` once on each machine to write the copy | Default |
| `pr-body`, `ticket` | shell, MCP | Check PR headings and issue text, including `Part of` links | `workflow` |
| `plan-file` | write and edit | Denies a plan write over the byte cap, or a new checkbox, `Status:` line or register table | `workflow` |
| `plan-pointer` | session start | Adds a note that points the session at its plan. It does not deny | `workflow` |
| `turn` | session start, prompt, reply | Clears old session records on startup. Keeps turn state for the selected groups | `ste` or `workflow` |
| `ste-reply`, `ste-artifact` | reply; write, edit, shell, MCP | ASD-STE100 checks | `ste` |
| `types` | write, edit, shell | Denies a rise in unsafe type patterns | `types` |
| `comments` | write, edit, shell | Denies a comment that no keep rule covers | `comments` |

## Applying astack to a repo

`bun run apply` is a script in this checkout, not an `astack` command. It reads `projects/<name>.json` from the [private companion](#private-companion). It writes the managed files, `.astack/profile.json` and the hardening profile. The gates live in the hardening profile. Apply does not write a proof manifest. Run a dry run first. See [the repository install guide](docs/install-repo.md). `astack init` writes only a starter `.astack/profile.json` and never makes a commit.

## Runtimes, files and environment

| Need | Used for |
|---|---|
| Node 22 or later (`engines`) | The CLI and hooks. CI uses Node 24.13.1 |
| Bun (CI pins 1.4.3) | `bun run check`, `bun run apply` and the other repo scripts |
| Java 17 or later | `astack check proof` and the `change-proof` gate |
| `gh`, authenticated | `check pr-head`, `watch-pr`, the duplicate PR check and visibility checks for outbound text |

| File or variable | Meaning |
|---|---|
| `.astack/profile.json` | Tracker, merge policy, hook profile, STE mode, plan folders, `domain`, `commentKeep`, `managed`, `neutral`, `types` and `maxCommentLines`. Gates are not in this file |
| `.astack/proof/<change>.json` | The ChangeProof manifest of one change. Prepare it in the repo. Apply does not write it. With none there, the check reads the legacy `.astack/proof.json` |
| `.claude/pr-review-hardening.profile.md` | The hardening profile. Its gates mirror CI, including `change-proof` when the repo selects it |
| `ASTACK_TLC_JAR` | Absolute path of a pinned `tla2tools.jar` outside the repo |
| `ASTACK_PROOF_TIMEOUT_MS` | Whole number from 1 to 60000. It can only lower the 60 second deadline of each TLC run |
| `ASTACK_STATE_DIR` | State folder. Else `$XDG_STATE_HOME/astack`, else `~/.local/state/astack` |
| `ASTACK_COMPANION_DIR` | The private companion folder |
| `ASTACK_RUNTIME` | Optional path to `node` or `bun` for the launcher. `astack doctor --save-runtime` writes the current runtime to `~/.local/state/astack/runtime` |

## Releases

A push of a `v*` tag runs `.github/workflows/release.yml`. `scripts/release.ts` accepts only an annotated tag whose name is `v` plus the package version. GitHub must report the signature as verified, with reason `valid`. The job runs `check:drift`, `check` and a clean-tree check. It then creates a draft release with no assets. The owner reviews that draft and publishes it. Install from the tag source.

## Hook profiles

Without settings, astack protects against work loss and leaks. Choose any additional checks in `.astack/profile.json`.
The `strict` preset enables all four groups. The `minimal` preset enables only `workflow`.
An explicit boolean overrides a preset. An invalid `hooks` section selects no optional checks.
This example adds type checks to the workflow checks.

```json
{
  "hooks": {
    "profile": "minimal",
    "types": true
  }
}
```

Put this in `.astack/profile.json`. See [the hook profile guide](docs/runbooks/hook-profiles.md).

## Language review packs

The TypeScript pack covers `.ts`, `.tsx`, `.mts` and `.cts`. The PostgreSQL pack covers SQL in PostgreSQL repos. The optional `typescript-reviewer` and `postgres-reviewer` agents share those checklists and use only the Read, Grep and Glob tools. The parent agent runs any required proof and makes the fixes. The other three agents, `explorer`, `delegate` and `comment-judge`, are helpers that the skills start. They are not limited to Read, Grep and Glob.

## Build and verify

```sh
bun install --frozen-lockfile
bun run check:drift
bun run check:fast
bun run check
```

Java 17 or later must be on `PATH`, because `check` runs the repo's own change proof once. In CI, `scripts/check-proof.ts` and `scripts/check-adr.ts` pass `--base`. On your machine, it reads `origin/HEAD`. A clean HEAD that the default branch holds diffs from `HEAD^`. Each other HEAD diffs from the merge base with the default branch. With no `origin/HEAD`, the run diffs from the manifest base, so the proof stops on each path that a merge of main brings in.

Each README chart is a `mermaid` block, and `docs/charts/<name>.mmd` keeps its source. When you change a chart, change the `.mmd` file and the README block together. `bun run charts` fails when they differ.

`check:drift` compares fresh build output with the committed files and does not rewrite them. `check` runs formatting, lint and type checks first, so a type error fails in about 1 s. Then it builds every target and runs validation, neutrality and secret scans, STE checks, the skill word budget, the ADR check and the change proof. It runs the tests last, in parallel.

The word budget of `check`, `bun run budget`, counts the words of the Markdown files in each skill tree. It fails when a skill or the total passes its cap in `scripts/lib/budget.json`. `lines` of `scripts/lib/budget.json` caps the longest line of `AGENTS.md`, and the gate also fails over that cap. [ADR 0013](docs/adr/0013-astack-keeps-a-part-only-on-measured-use.md) gives the cap rule. The authenticated Claude load test of `bun run validate` needs an API key or OAuth token. It is reported as skipped without one.

`check:fast` gives a short answer while you work. It runs the type check, lint, build, bundle, the dist build without the external checks, STE precision gate and word budget. Then it runs the tests that `bun test --changed` selects from the merge base with `origin/HEAD`. It also runs each test file that starts the launcher or the bundle. Its fixed cap is 20 s. It does not fail on time, and it does not replace `check`.

## Source layout

| Folder | Purpose |
|---|---|
| `marketplace/plugins/astack/` | Plugin source: skills, agents, hooks, launcher |
| `src/astack/` | CLI and hook implementation |
| `rules/` | The generated rule card `astack.md`, the shared rules `coding.md` and `comments.md`, and the language packs `typescript.md` and `postgres.md` |
| `scripts/` | Build, apply, scans and per-client renderers |
| `dist/` | Generated builds, one folder per client |
| `tests/` | Tests and synthetic fixtures |
| `upstream/` | Frozen snapshots for licence evidence and tests |
| `docs/` | Design, decisions and runbooks |

Change generated files at their source. `AGENTS.md` names each generated path and its build command. Private config stays in the [private companion](#private-companion).

## Private companion

Keep project configs, machine settings, private rules and deny lists in a separate private repository.
Pass its path through `--companion` or `ASTACK_COMPANION_DIR`.
Without one, read commands use the synthetic example.
Write commands refuse that example.

[The companion guide](docs/runbooks/private-companion.md) explains the layout.
[The repository install guide](docs/install-repo.md) covers apply and branch overlays.
Public CI uses synthetic data and cannot identify every private value of an owner.

## Contribute

Read [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately through [SECURITY.md](SECURITY.md).

## Licence and credits

MIT, Copyright (c) 2026 Alex Vakhitov. astack adapts material from [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan, [mattpocock/skills](https://github.com/mattpocock/skills) by Matt Pocock, the [Cursor team kit](https://github.com/cursor/plugins/tree/main/cursor-team-kit) by Cursor and [tstack](https://github.com/t3dotgg/tstack) by Theo Browne, all MIT. [NOTICE](NOTICE) lists the files that hold each project's material.
