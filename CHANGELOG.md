# Changelog

## 0.9.0

- `astack check flakes` lists the GitHub Actions checks that failed and then passed on the same code, in a rerun or between a pull request and its merge. It names the test file and line when the runner gives them, and it marks a check that did this twice. The babysit playbook then asks for an issue or a fix before the next build.
- `astack doctor` no longer calls a branch protected when its only rule requires status checks and names none.
- A project config can set `lint.publicName`. The name scan then lets the public repo name that project. Each other project name stays denied.

## 0.8.0

- Agents now open the right skill by themselves. The rule card has one table from the kind of work to the skill, and each skill description says when to read it. On requests that nobody tuned for, Opus opened the right skill in 95% of the runs, from 33%, and Haiku in 79%, from 2%. No simple request opened a skill. In situations that the skills decide, right answers rose from 74.8% to 79.8%.
- A stack of PRs that lands in one push now gets one proof check from the start of the push. The check compared only the last PR before.
- The decisions of astack are now one file, `docs/adr/DECISIONS.md`. Each entry has a rule, a reason, the rejected choices and the test that holds it. Agents act on it as well as on the 45 old files, with 24% fewer tokens.
- Agents write briefs, handoffs and decisions in astack language: each line is notation or one short sentence. In a chain of three agents, this form passed all hidden tests in 40 of 40 runs, and prose in 36.
- `astack check adr` checks a decision log. It refuses people language, a missing reason and evidence that does not exist, and it counts the decisions that only a review holds.
- astack now asks agents to think in Haskell in each language. `astack:types` covers TypeScript, Python, Rust, Go, Swift, Kotlin and Postgres with one core, and one question picks a structure.
- A value whose laws run carries its structure in its name, such as `UsageMonoid`.
- The skills are 2,900 words shorter and still 28. In our evals they do no harm, and they show no gain of correctness on small tasks. "reframe", "correct", "no prose" and "model this state machine" are new routes.
- 130 skill rules that agents could read in two ways now have one reading. On 137 situations about them, agents act right in 98.9% of the cases, from 79.4%.
- A refresh of a branch with uncommitted changes now runs in a separate worktree and never stashes them.
- "full send" is no approval for a merge when a repo sets `merge.authority: turn`. The agent asks you first.
- Reviews stop after 2 rounds, and a finding blocks only with a live reproduction or a failed check.
- The rule card stops for you before an account, a secret, a purchase, a production write or a client message.
- `astack check laws` runs each law test on your code, then plants a bug that the test must catch. It reports a test that passes with the bug, a name that selects no test, and a structure name with no laws.
- It runs bun, vitest, pytest, cargo, go and swift tests, and it works in a copy, so your files stay as they are.
- `astack check laws --structures` prints 17 structures, such as Monoid, Semilattice, Retract and Coalgebra, with their equations.
- The findings are advice. To block on them, set `laws.enforce` to `block` in `.astack/profile.json`.
- `astack statechart <Model>` draws a TLA+ model as a Mermaid chart in your words. `--write` also stores each step as JSON, so a test in any language can compare the real code with the model.
- A law can name a Lean 4 theorem as a second witness. The check reads its axioms, because Lean exits 0 for `sorry`. Without Lean, it prints a skip line.
- The code mutation that a model in `formal/models.json` declares now runs. No command ran it before.

### Upgrade

- A repo with prose ADRs and no `DECISIONS.md` keeps its rules. To move a repo, say "migrate this repo". The agent looks first, asks which steps to do, and skips the log when it does not pay.
- No new check blocks a PR. The existing gates stay as they are.
- `astack:council` and `astack:sol-loop` had a default of 3 rounds. Ask for 3 when you want them.
- Relink the shared rules, because `rules/astack.md` and `rules/coding.md` changed.
- Agents open skills more often, and each session reads about 220 more words of rules. Expect more tokens for each task.
- In CoCode, update the [Antigravity plugin copy](dist/antigravity/astack/README.md#cocode) too. Run `astack doctor` to check both copies.

## 0.7.0

- Use the native merge tool. Agents follow `AGENTS.md`, the merge settings on the PR base branch and host protection. The merge hook and grant store are gone.
- The default hooks protect work and check outbound text for leaks. Each repo can enable workflow, writing, type and comment checks separately.
- A review profile can omit `change-proof`. A declared gate still covers each change and blocks on failure.
- Doctor accepts host output styles and optional shared rules. A broken rule link still fails.
- The skills use the tools and rules of the repo. The domain modeling skill distinguishes terms that share a name in one context.

### Upgrade

- To restore all optional checks, set `hooks.profile` to `strict` in `.astack/profile.json`. See [Hook profiles](docs/runbooks/hook-profiles.md).
- Review any existing `merge.authority` of `turn`. Earlier versions of init and apply wrote this setting by default. Remove it if the repo needs no extra approval.
- Use branch protection on the host to require checks or reviews.
- In CoCode, update the [Antigravity plugin copy](dist/antigravity/astack/README.md#cocode) too. Run `astack doctor` to check both copies.

## 0.6.5

- Antigravity has its own astack plugin in `dist/antigravity/astack`, with 28 skills, the CLI and hooks that work. The hooks block unsafe commands and add the session note.
- In Antigravity, each `gh pr merge` gets a denial, because no event shows who wrote a message. Merge such a PR yourself, or from another client.
- A tool call that the Antigravity hooks cannot read gets a denial with its cause.
- `astack doctor` fails when the Antigravity plugin holds the hooks of another client. Those hooks protect nothing.
- The terminal driver of `astack:control-ui` sets the window size before the program starts. A fast program could read a size of 0 before.

### Upgrade

- In Antigravity, remove the old astack plugin. Then install `dist/antigravity/astack` from a clone of the release tag with `agy plugin install`.
- Run `astack doctor` after the install. It names the Antigravity plugin that it finds.

## 0.6.4

- `astack check proof` prints each gap that it can find in one run, before a model run. It stopped at the first gap before.
- `astack proof init <change>` starts a proof record. It fills the base, the paths and the model, and it leaves each judgment field empty.
- A blank negative control no longer makes the proof check run without end.
- New trails and agent records go to `~/.local/state/agent-store`. A run with an old file in `~/.local/state/pstack` continues in that file.
- The board of `astack check-plan` marks a block as `merged?` when a commit subject names it. The mark closes nothing.

### Upgrade

- Add `Edit(~/.local/state/agent-store/**)` to the allowed permissions of Claude Code. Without it, an agent can ask before it writes a trail.
- Keep the old `pstack` rule while a run still uses an old file. No data moves.

## 0.6.3

- The skills take 20 changes of the upstream repos. A code review now includes uncommitted and untracked work, and a GitHub close posts its reason first.
- After a pushback on a draft PR, the full-stop watcher continues. A session writes the final PR body before it marks the PR ready.
- Reflect needs an outside signal for each finding, and 2 sessions. A correction of the owner, lost data or a leaked secret counts after 1.
- After a correction, a workaround or lost work, an agent offers reflect in one line. It starts only when you say so.
- The transcript recipes work again, because they use the session variable that Claude Code sets.
- The astack repo has `bun scripts/reflect.ts`, which counts blocked calls with no private text. The plugin does not ship it.

### Upgrade

- A repo with a copied tracker template keeps the old text until its next apply or setup.
- A scan of all projects needs the exact message `reflect across all projects`, at most once in 14 days.

## 0.6.2

- In CoCode, a message that is only a merge order, such as "merge #12 when green", now lasts through CI notifications for at most 24 hours.
- A hold, a close or reopen of the PR, a stop of a run and an owner message that the guard did not read end that grant.
- "merge when green" with no number covers the one open PR of the current branch.
- The CoCode merge tool passes under the same checks as `gh pr merge`. The call must name the PR, the repo and the full head commit.
- The denial names the cause of an ended grant and prints the words that give it again.

### Upgrade

- Other text beside the order keeps the grant in its turn, such as "Fix the lint error, then merge #12". Write "merge #12 when green" alone.
- When the work is in a separate worktree, name the PR number.
- A deployment still needs your words in the same turn.

## 0.6.1

- A question such as "When will we merge?" gives no merge grant. "I allow you to merge" gives one, and "merge 12 13 14" covers all three PRs.
- A condition or a later sentence that waits for the owner stops the grant. Examples are "merge once I approve" and "Merge #12. Wait for my approval."
- The hooks check Linear issues and comments again after the plugin renamed its tools. They also check the PR text that the CoCode tools write.
- A tool call with deeply nested input no longer passes the checks. When a guard and its failure verdict both fail, the call gets a denial.
- The guards stop fewer safe commands. A replay of 1,762 past guard calls gives 777 denials, and 0.6.0 gives 1,171.
- A denial for an unreadable word asks for a literal. Only a real gate asks for the owner.

### Upgrade

- `create_issue` with an id now gets the deny of a new issue. Use a save or an update tool for an old issue.
- Some orders with more text give no grant, such as "I allow you to merge. Then clean up the worktree." Write "merge #12".
- "do not merge yet" is the safe hold, because the guard reads fixed forms and not the meaning.

## 0.6.0

- astack ships 28 skills. 16 skills with little use fold into the skill that already routes their work, and their route words still work.
- The new user-only catch-up skill closes your own old work with clear evidence, or it updates live work with a merge. It never merges, rebases or force-pushes.
- A status ask gets the read-only Status reply. "catch up" starts catch-up.
- council and sol-loop take the newest tstack rules on tests, the `council N` target and a stop when review fixes grow the PR.
- full-stop keeps a PR a draft after a pushback. leaving-pr-comments names the model as the harness reports it.
- Each Claude role names a family alias, so it runs the newest model. setup finds the newest Codex and Gemini models of each login, and a `gemini` seat joins.
- Validate fails on a versioned model id in skill, rule or template text.
- The code roles and `swarm workers` default to `opus`.

### Upgrade

- A folded command is gone. Use its route words, or its new home:
  - `babysit-pr`, `file-pr`, `takeover`, `modernize`, `figure-it-out`, `show-me-your-work` and `reflect`: `astack:mode`.
  - `sharpen` and `in-your-own-words`: `astack:plan`.
  - `recall`: `astack:why`.
  - `benchmark-checklist`: `astack:principles`.
  - `architect`: `astack:codebase-design`.
  - `swarm`: `astack:arena`.
  - `interrogate`: `astack:pr-review-hardening`.
  - `setup-models`: `astack:setup`.
  - `control-cli`: `astack:control-ui`.
- Run `/astack:setup models` once when your `astack-models.md` holds a `sonnet` code role. It replaces the old default with `opus`.

## 0.5.1

- The command guard follows nested package scripts and checks the executable path and version for database resets and shared branch force pushes.
- The work loss guard tracks the selected Git worktree, index changes and clean settings across commands. Write checks follow links before parent folders.
- The merge guard reads a list of PRs after the merge word. It rejects a refusal or a merge the owner reserves.
- Claude Code in CoCode can use a merge request from a person on the active turn. The hook reads local input metadata again before the merge. Automatic prompts give no grant.

## 0.5.0

### Composition and proof

- Plan and review each change as a sequence of typed steps. Compare the result, the first error and the order of side effects. Use names and tests to explain intent.
- `astack check proof --summary` shows effects on each arrow and errors on plan flows. It runs no proof.
- A manifest accepts one `negative` object or a nonempty array. At R4 each mutation must give its own named violation. Upgrade the CI CLI before you use the array.
- A branch with an old manifest base gets a warning with both commits. Pass `--base origin/HEAD` for the default branch.
- `astack check adr` finds controls in nested test folders and tests beside the code.

### Plans and reviews

- `astack session start --base <ref>` overrides plan `base:`. Checkpoints read the recorded branch across worktrees and stop if it is missing.
- Both plan checks ignore table padding. `astack plan keys` leaves block names in notes alone.
- Reviews trace type widening and raw input in errors. Companion checks match branch gates with their own exception rows.
- The guards recognize more read-only commands and GitHub API reads. The hook dispatcher reads repo files through shared ports.

## 0.4.0

This release makes each code plan name its side effects, and checks compare that record with the code. Proof now scales with risk, the merge guard takes authority only from the owner, and the full check ends in about 40 s.

### Domain and effects record

- In a repo with a contexts card, each plan that names a code path holds one `## Domain and effects` section with one `domain` fence. The fence names the context, the aggregates, the invariants, each capability and each step as `A -> Eff<R, E, B>`. ADR 0018 records the record.
- `astack check-plan` parses the fence and checks names, flows, laws and the rung. A tsc witness compares each linked step with its code.
- `astack check effects` compares the effect classes of each module with the contexts card and the plan record. It gives advice today, and a later release makes it fail.
- `Result` gets `map`, `andThen` and `all`. Each claimed law runs as a property test on code, as ADR 0017 says.
- One ADR template gives each new ADR a `Domain and effects` part. `astack check adr` keeps accepted ADR text amend-only.

### Change proof

- Each change carries its own manifest under `.astack/proof/`, as ADR 0016 says.
- The touched paths, the laws and the `proof.minRung` floor give the rung from R0 to R4. Only R4 runs TLC. It runs the manifest model and each model of `formal/models.json` that the paths or a `tla` law select. A docs-only diff that no model names runs no TLC.
- Each proof stop names its cause and the section of its rule.
- A conformance test drives the real guards from the SessionGuards model table, and fast-check commands drive them beside the model.

### Guards

- A merge needs a grant from a person's prompt of this turn or the profile on the PR base branch. A harness brief and a working-tree profile edit give no grant. The guard denies each MCP merge tool, also with a grant.
- A wrapped command gets the verdict of its plain form. A hook skip needs a HEAD whose gates passed with `astack gates run`.
- A broad discard passes in a repo or worktree that this session made.
- Public GitHub text, such as an issue or a PR body, passes the hashed deny list. `bun run deny sync` copies that list from the companion.
- A hook reads a body file as its command leaves it, and a denied chain says that nothing ran.
- The guards stop agent mistakes. Branch protection is the control for a hostile agent.

### Review, plan and text

- Each PR has one review record. A fix after a clean head gets a delta review.
- A session boundary rides in the next session PR, so a session opens no plan-only PR.
- Wrapper skills fold into their homes. Skill text falls from 141,172 to 115,811 words, and each cap of the word budget falls to its count.
- `astack doctor` reports the hook trust that Codex enforces and a drifted review profile.
- The repo review stub holds one install line and no engine copy.

### Speed

- `bun run check` runs biome and tsc first, the proof once and the suite in parallel. It ends in about 40 s.
- `bun run check:fast` gives a short answer while you work.
- CI runs Check on a push to main and on each pull request.

### Upgrade

- Move the proof manifest of an open PR to `.astack/proof/<change>.json`, and pass `--base origin/<base>` to the proof in CI.
- Move each pattern of the `comments` key of a companion profile to `keepPatterns` of `projects/<name>.json`. Then drop the key, because apply now refuses it. Then run `bun run apply --project <name> --worktree --update` for each product repo.
- A code plan in a repo with a contexts card needs its `domain` fence. Run `astack check-plan --template=domain` for the grammar.
- Turn on branch protection for each base branch that grants standing merge authority.

## 0.3.0

This release keeps the proof of a PR valid when main moves, when the proof run gets `--base`. It also cuts the parts with no measured use and adds a word budget for skill text.

### Change proof

- With `--base <ref>`, `astack check proof` diffs from the merge base of the ref and HEAD. The manifest `base` can be older, but it must be an ancestor of that merge base. So a merge to main does not make the proof of an open PR stale. ADR 0012 records the rule.
- A manifest base that is not an ancestor stops the proof, and the stop names both commits. The receipt prints the manifest base and the diff base.
- `astack check ci-pins` applies the same ancestor rule to the CI proof records.
- Each base read and each diff read ignores replace objects and grafts.
- A move of main that changes the authority of a ratified ADR stops the proof. The stop names the ADR, both commits and the repair.
- In the CI of this repo, `scripts/check-proof.ts` passes a base on each push and release run too. A branch push whose event payload has no default branch fails.
- The proof contract names the base of each CI run. The refresh playbook and the modernize skill do not set the manifest base by hand.
- The `change-proof` gate of the profile template and of the example companion passes `--base origin/<base>`.

### Upgrade

- Pass the base branch to the proof in the CI job and in the `change-proof` gate. An example is `astack check proof --base origin/main`. Without `--base`, the diff still starts at the manifest base. Then a merge of main puts the paths of main in scope.
- Do not move the manifest base after a merge of main.

### Removed parts

ADR 0013 records the keep rule. A part stays only with measured use or a live dependent. Each part below had 0 use in 30 days, or no caller.

- The skills `wait-what`, `wizard`, `blast-radius`, `correct`, `create-verification-skill`, `maintain-verification-skill`, `to-spec`, `to-questionnaire`, `implement`, `implement-spec` and `triage`. Each route that named one points to its successor. The plugin now holds 50 skills.
- The `researcher` agent. The research skill starts a background general-purpose agent with the same brief.
- `astack orch`. Its store data on disk stays.
- `astack plan move` and `astack plan import`. `astack plan export`, `drift` and `keys` stay.
- The agent-stack migration module and `docs/migration.md`. `apply --global --dry-run` prints the plan and the verify part only.
- The hook tools `codex` and `grok-build`. Codex and Grok Build run `astack hook claude-code`.
- The read of a string-only problems record in the Cursor stop hook. No astack revision wrote that record.

### Word budget

- `bun run budget` counts the words of the Markdown files in each skill tree. It fails when a skill or the total passes its cap in `scripts/lib/budget.json`, and it names that skill. `bun run check` runs it.
- A cap rises only in a PR that moves text into that skill while the total falls by more. Review enforces that rule.

### Other changes

- The duplicate-skill report names the route successor of each cut skill. It never calls a cut skill superseded.
- `bun run validate` prints a labelled SKIP when `claude` is not on PATH. `bun run dist` prints SKIP, not PASS, for a probe that did not run.
- The README opens with a short description of astack.

## 0.2.0

This release adds the tstack skills and the lessons from an analysis of approximately 3,000 agent sessions.

### New skills from tstack

- `babysit-pr`, `file-pr`, `leaving-pr-comments`, `modernize` and `takeover` run the existing astack playbooks, with the tstack rules that astack did not have.
- `council`, `full-send`, `full-stop` and `sol-loop` are user-only skills. `council` and `sol-loop` take their seats from new `setup-models` roles.
- A typed "full send" is a merge grant for that prompt. "full stop" never is. ADR 0009 records the adoption and these rules.
- `upstream/tstack` holds the frozen snapshot, and `NOTICE` holds its MIT notice.

### Hooks

- The type, comment and doc STE write checks skip a scratch file outside the project with no git work tree or astack profile above it. Commit, PR and ticket checks do not change.
- The destructive guard denies git commands that discard uncommitted work, such as `git reset --hard` or `git checkout -- .` on a dirty tree.
- The merge denial says when a session is unattended and names the setting that made it so. `astack doctor` and the session-start note name it too.
- The plan-file hook notes only the findings that an edit adds.
- The type hook allows the Effect 4 service class helpers, and its message lists a limited number of files.
- Fewer STE false positives for a sentence-final noun, "could not" and a field label with a digit.

### CLI

- Each command and check prints its usage on `--help`.
- `check pr` notes a PR body over 40 lines.
- `skill-path` exits 3 and lists the folder when an installed skill does not hold the file.
- `check proof` names every scope gap and spec-drift finding in one stop.
- `check-plan` resolves a plan outside the repo against the repo of the run.

### Skills and playbooks

- New fork-sync playbook. Shipping reads what a merge starts, examines the base before the merge, follows a release to its end and settles the local state.
- The STE pre-check is a step before each commit message, ticket and PR text.
- Owner calls go in one round with one format in grilling and plan.
- Clearer rules for isolated agents, PR waits, standing orders, loop limits and hardening fixes.
- README has update steps for each client.

## 0.1.0

First public release.

- Skills, shared rules and hooks for the path from a goal to a merged pull request.
- Builds for Claude Code, Codex, Cursor, Grok Build, Grok Bot and other Agent Skills clients.
- CLI checks include `pr-head`, `review-growth`, `spec-drift`, `ci-pins` and `proof`.
- `change-proof` is a mandatory gate on `apply`. A repo that already uses astack needs `.astack/proof.json`, a TLA+ model and a governing ADR before that gate will pass. Follow the [migration guide](docs/runbooks/change-proof-migration.md) in one adoption pull request first.
