# Set up models

Use this reference for `/astack:setup models`, a model choice or a budget change.
Write the user rule `${CLAUDE_CONFIG_DIR:-~/.claude}/rules/astack-models.md`.
Claude Code loads it in every session.
Its role values override the astack skill defaults.

## Accepted values

- A Claude alias: `opus`, `sonnet`, `haiku`, or `fable`.
  The Agent call sets that `model`.
  The host maps each alias to the newest model of its family, so a Claude role names the alias and never a model id.
- `inherit-parent` or `auto`.
  The Agent call omits `model` and uses the parent chat model.
- An external seat: `codex`, `codex:<model>`, `gemini`, `gemini:<model>`, or `cursor-agent:<model>`. The `sol-loop reviewer` also takes `claude` and `claude:<model>`.
  Follow the file that `astack skill-path astack:arena references/external-seats.md` prints for that CLI.

External seats are valid only for `arena runners`, `architect runners`, `interrogate reviewers`, `council members`, `sol-loop reviewer`, and `arena cross-judge pool`.
Every other role runs as a Claude subagent with the session's tools.
Code roles need the astack agents.

## 1. Detect available models

Read the Agent tool's `model` enum for the Claude models available in this session.

Check each external CLI and record it only after a working run:

- Run `command -v codex`.
  Check login with `codex exec -s read-only --skip-git-repo-check "Reply OK"`.
  Run `codex debug models`. The newest model is the first entry with `visibility` `list` by `priority`.
  When `~/.codex/config.toml` pins no `model`, write `codex`. Otherwise offer `codex:<slug>` with the slug of that entry.
- Run `command -v gemini`.
  Check login with `gemini --approval-mode plan --skip-trust -o text -p "Reply OK"`.
  Offer `gemini` for a reviewer or a judge, because plan mode sends `gemini` to the Pro model of the CLI.
  After the login check passes, list the models with `gemini --list-models`, because a failed login gives a default catalog.
  Offer `gemini:<model>` only for a Pro model of a newer generation than the Pro model that the `auto` entry names.
  When the login lists no model of the newest Gemini generation, tell the user.
- Run `command -v cursor-agent`.
  Check login with `cursor-agent status` and list models with `cursor-agent models`.
- Run `command -v claude`.
  Check login with `claude -p --permission-mode plan "Reply OK"`.

If detection cannot find a requested model, ask the user for its name.
Never write an external value without a successful run.

## 2. Read current choices

Start from the default role map in step 5.
If the rule already exists, read its `# budget` line and role values as the current choices.
Drop a role absent from the step 5 map, such as retired `how critics`.
Mark a value outside the accepted forms as needing a choice.
A model slug from another tool is not a Claude alias.

A rule without the `# defaults: 1` line comes from an older setup.
In it, replace each value that equals an old default with the step 5 value.
The old defaults are `sol-loop reviewer: codex` and `sonnet` in `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb` and `swarm workers`.
Keep each other value, because the user chose it.
Tell the user each value that you replaced.
When a step 5 default changes, raise the marker and add the old value here.

## 3. Choose the budget and roles

### Ask for the budget

Prefer AskUserQuestion over free text.
Show the current budget if the rule records one.
Without a rule, explain that `large` matches the skill defaults.
Offer these exact labels:

- `unlimited — max reasoning`
- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

### Apply the budget

Build the working table from skill defaults.
On a later run, keep role overrides, including values, lists, `inherit-parent`, and `auto`.
The budget sets target effort to `max`, `xhigh`, `high`, or `medium`.

Claude, `codex` and `gemini` values contain no effort token, so their values stay unchanged.
Pass target effort through the Agent call's `effort` for a Claude seat.
Pass `-c model_reasoning_effort=<level>` for a codex seat.

For a `cursor-agent:<model>` slug with an effort suffix, replace that token with the target.
The token is last, or immediately before a trailing `fast`.
The ladder is `max` > `xhigh` > `high` > `medium` > `low`.
If the result is not listed, use that family's highest listed effort at or below the target.
If none fits, mark the role as needing a choice.

If step 1 found no working codex, replace each `codex` default with `sonnet`.
The `council members` and `sol-loop reviewer` roles are the exceptions.
Mark each of them as needing a choice, because each needs a seat from another model family.

### Show the role map

Show every role and its value.
Mark values outside the detected set as needing a choice.
List every role that step 2 dropped or replaced.

Ask whether to accept the map or change specific roles.
Offer detected values, `inherit-parent`, and `auto`.
Explain that both aliases use the parent chat model.
For `sol-loop reviewer`, offer only the detected external seats and no line.
Prefer AskUserQuestion.

Panel roles use lists.
Each entry starts one seat, including alias entries, so list length sets the count.
`arena cross-judge pool` is a list too.
Arena takes the first entry from another family than the parent.
For a Claude parent, put an available external seat first.
`swarm workers` sets worker defaults unless a race or comparison assigns a model to an arm.

`council members` is a panel list.
Offer one entry from each of three model families when step 1 found them.

## 4. Validate choices

Require each Claude value to appear in the Agent tool's `model` enum.
Require each external value to have passed step 1.
For `sol-loop reviewer`, accept only a list of `codex`, `codex:<model>`, `gemini`, `gemini:<model>`, `claude`, `claude:<model>` or `cursor-agent:<model>`.
`inherit-parent` and `auto` pass for each other role.
When the owner chooses no external seat, leave the `sol-loop reviewer` line out of the rule.
If a choice is unavailable, stop and ask again.

## 5. Write the rule

Write plain Markdown without frontmatter so the rule loads in every session.
Include the selected `# budget` label and target effort, and the `# defaults: 1` marker.
Use the mode's exact role labels below.
Replace the whole file on each run so repeated runs stay idempotent.

```conf
# astack model configuration. astack skills read these lines; nothing else does.
# One line per role. Delete a line to fall back to the skill default.
# `inherit-parent` or `auto` as a value: the role runs on the parent chat model (omit Agent `model`). Alias entries in a panel list still count toward its fan-out.
# External seats (codex, codex:<model>, gemini, gemini:<model>, cursor-agent:<model>) are valid only on the panel lines, the sol-loop reviewer and the cross-judge pool. The sol-loop reviewer also takes claude and claude:<model>.
# budget: large (xhigh)
# defaults: 1
feature, refactoring: opus
bug-fix: opus
perf-issue: opus
hillclimb: opus
judgment and prose: opus
hardest tasks: opus
arena runners: opus, codex
arena cross-judge pool: codex, opus
swarm workers: opus
architect runners: opus, codex
interrogate reviewers: opus, codex
council members: opus, codex
sol-loop reviewer: codex, claude
```

## 6. Confirm the result

Report that the rule was written and applies to new sessions.
When the user runs `/astack:setup models` again, the rule changes.

If `CLAUDE_CODE_EFFORT_LEVEL` is set, Claude Code runs all subagents at that level.
The Agent tool then has no `effort` parameter.
The budget affects external seats only.
Report that limit and name the variable.

## 7. Offer verification when useful

Check for a `.claude/skills/verify-*` skill or an existing real-app driver.
If none exists, name `astack:control-ui` once.
It drives a web, mobile or terminal app as a user and proves changes.
