# Set up models

Use this reference for `/astack-setup models`, a model choice or a budget change.
Use the host model and effort when the user has no overrides. Prefer native model settings.
Configure only the roles that the user requested. Never start agents or change providers to apply a default.
For a requested Claude Code rule, use `${CLAUDE_CONFIG_DIR:-~/.claude}/rules/astack-models.md`.
Claude Code loads it in every session.

## Accepted values

- A Claude alias: `opus`, `sonnet`, `haiku`, or `fable`.
  The Agent call sets that `model`.
  The host maps each alias to the newest model of its family, so a Claude role names the alias and never a model id.
- `inherit-parent` or `auto`.
  The Agent call omits `model` and uses the parent chat model.
- An external seat: `codex`, `codex:<model>`, `gemini`, `gemini:<model>`, or `cursor-agent:<model>`. The `sol-loop reviewer` also takes `claude` and `claude:<model>`.
  Follow the file that `astack skill-path astack:arena references/external-seats.md` prints for that CLI.

External seats are valid only for `arena runners`, `architect runners`, `interrogate reviewers`, `council members`, `sol-loop reviewer`, and `arena cross-judge pool`.
Other roles inherit the host model unless the user chooses an available alias.

## 1. Detect available models

Read the available models from the host. Check an external CLI only when the user requests it and permits a test call.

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

Report an unavailable model without substituting another one.

## 2. Read current choices

Preserve existing role values, budgets and unrelated settings. A missing role inherits the host settings.

## 3. Choose the budget and roles

Use the requested effort when supported. Leave it unset otherwise and report any unsupported request.
A panel list defines one seat per entry for an explicitly requested panel.
`inherit-parent` and `auto` keep the host model.

## 4. Validate choices

Validate a requested alias against the host model list.
Require each external value to have passed step 1.
For `sol-loop reviewer`, accept only a list of `codex`, `codex:<model>`, `gemini`, `gemini:<model>`, `claude`, `claude:<model>` or `cursor-agent:<model>`.
`inherit-parent` and `auto` pass for each other role.
When the owner chooses no external seat, leave the `sol-loop reviewer` line out of the rule.
If a choice is unavailable, stop and ask again.

## 5. Write the rule

Change only requested entries. Preserve other lines. The following example shows the format for a host model.

```conf
# astack model configuration. astack skills read these lines; nothing else does.
# External seats (codex, codex:<model>, gemini, gemini:<model>, cursor-agent:<model>) are valid only on the panel lines, the sol-loop reviewer and the cross-judge pool. The sol-loop reviewer also takes claude and claude:<model>.
feature, refactoring: inherit-parent
```

Verify the saved values. Report the changed settings and when they take effect.
