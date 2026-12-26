# External seats

Prefer the host tools for an authorized external reviewer or worker. Use these CLI examples only when explicitly permitted.
The `astack-models.md` rule uses these external values:

- `codex` runs `codex exec` on codex's configured default model.
- `codex:<model>` runs `codex exec -m <model>`.
- `gemini` runs `gemini -p` on the default model of the Gemini CLI, and `gemini:<model>` adds `-m <model>`.
- `cursor-agent:<model>` runs `cursor-agent -p --model <model>`.
- `claude` runs `claude -p`, and `claude:<model>` adds `--model <model>`. Only the `sol-loop reviewer` takes them.

`codex` is OpenAI, `gemini` is Google, `claude` is Anthropic, and `cursor-agent:<model>` takes the family of its model.

## Check the CLI

Before fan-out, run `command -v <cli>`.
For cursor-agent, check sign-in with `cursor-agent status` too.
Report missing tools or access. Never replace a named model without permission.

## Write the brief

Write the full seat prompt to a file, such as `<out>/brief.md`.
Give absolute paths for every skill, reference and principle.
Inline any file that the CLI cannot read from disk.
A gemini seat in plan mode cannot run a shell command, such as `git diff`.
Inline the diff in its brief, or write the diff to `<out>/diff.txt` before the seat starts.

## Run it

Use the host scheduling rules. Keep commands within the trusted workspace and permission limits.
Do not use examples that require permission the user or host has withheld.

Use these forms for a read-only reviewer or judge:

```bash
codex exec -s read-only -C <repo> -o <out>/result.md - < <out>/brief.md
cd <repo> && gemini --approval-mode plan --skip-trust --include-directories <out> -m <model> -o text -p 'Follow the instructions on stdin.' < <out>/brief.md > <out>/result.md
cursor-agent -p --mode ask --model <model> --workspace <repo> --output-format text "$(cat <out>/brief.md)" > <out>/result.md
cd <repo> && claude -p --permission-mode plan --add-dir <out> < <out>/brief.md > <out>/result.md
```

Respect the host rules for network access, file writes and escalation. A refusal is a blocker.

Give a runner or worker its own worktree before it writes:

```bash
git worktree add <dir> <base>
codex exec -s workspace-write -C <dir> -o <out>/result.md - < <out>/brief.md
cd <dir> && gemini --approval-mode yolo --skip-trust -m <model> -o text -p 'Follow the instructions on stdin.' < <out>/brief.md > <out>/result.md
cursor-agent -p --force --model <model> --workspace <dir> --output-format text "$(cat <out>/brief.md)" > <out>/result.md
```

Use `--approval-mode yolo` only inside the worktree of that seat.
Pass `--skip-trust` on each gemini call, because a headless gemini stops in a folder that it does not trust.
For `codex:<model>`, add `-m <model>` to codex.
For `gemini`, leave out `-m <model>`.
Set codex effort with `-c model_reasoning_effort=<level>` to match the job.
A cursor-agent model name includes its effort token.

## Collect

Read `<out>/result.md` after the process exits.
A non-zero exit or empty result is a dropout.
Apply the calling skill's dropout rule.
Use the configured value, such as `codex:<model>`, wherever the output names the seat's model.
After a candidate is merged or rejected, remove each worktree that you created with `git worktree remove <dir>`.
