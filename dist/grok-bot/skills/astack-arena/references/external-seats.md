# External seats

Use a CLI through Bash for a seat on another model family.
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
The CLI of a runner or a worker can be missing or signed out.
Then use a Claude subagent on `sonnet` for that seat.
Report the fallback and the gap in model diversity.

This fallback is for runners and workers only.
A judge or a reviewer follows the rule of its calling skill.

## Write the brief

Write the full seat prompt to a file, such as `<out>/brief.md`.
Give absolute paths for every skill, reference and principle.
Inline any file that the CLI cannot read from disk.
A gemini seat in plan mode cannot run a shell command, such as `git diff`.
Inline the diff in its brief, or write the diff to `<out>/diff.txt` before the seat starts.

## Run it

Start each seat with a Bash call that sets `run_in_background: true`.
Put those calls in the same message as the Agent spawns.

Use these forms for a read-only reviewer or judge:

```bash
codex exec -s read-only -C <repo> -o <out>/result.md - < <out>/brief.md
cd <repo> && gemini --approval-mode plan --skip-trust --include-directories <out> -m <model> -o text -p 'Follow the instructions on stdin.' < <out>/brief.md > <out>/result.md
cursor-agent -p --mode ask --model <model> --workspace <repo> --output-format text "$(cat <out>/brief.md)" > <out>/result.md
cd <repo> && claude -p --permission-mode plan --add-dir <out> < <out>/brief.md > <out>/result.md
```

In a Codex session, ask for one escalation for `claude` or `gemini`, which need the network and write their session files. A refusal is a blocker.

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
