# Antigravity hooks

astack ships no working hooks for Antigravity yet.
This page holds the facts that a build needs.
The tests ran on 2026-12-22 with `agy` 1.6.2 on macOS, in print mode, with a hook file in `.agents/hooks.json` of a scratch folder.

## Tested facts

| Question | Result |
|---|---|
| Can `PreToolUse` block a command? | Yes. `{"decision":"deny","reason":"..."}` with exit 0 stops it, and the agent gets the reason. |
| What does `{}` mean? | No opinion. The command ran. |
| What does a hook with exit 1 and no output do? | Nothing. The command ran. |
| Can `SessionStart` add text? | Yes, with `injectSteps` and a `systemMessage`. |
| Does `PostToolUse` get the result? | Yes, in `result` and `error`. |
| Does `Stop` run at the end of a turn? | Yes. It gets `terminationReason` and `continuationActive`. |

## Input

- The event is one JSON object on stdin with camelCase names.
- A shell command is in `toolCall.args.CommandLine`, and the tool name is `run_command`.
- `cwd` in the event is the folder of the agent. The process of the hook starts in the folder of the hook file.
- `lastUserInput` holds the last prompt of the user in each event.
- The environment holds `ANTIGRAVITY_CONVERSATION_ID`.

## A converted Claude plugin gives no protection

`agy plugin install` can convert the Claude plugin, and the converted hooks call `astack hook claude-code`.
That decoder reads `tool_name` and `tool_input`, and it ignores `toolCall`.
A captured `run_command` event with a force-push to `main` got exit 0 and no output.
The same command in the Claude format got a denial.
The denial of the Claude format uses exit 2, and Antigravity reads only a printed decision.
So a converted package that lists astack hooks is no proof that the guards work.

## What a build must do

- Print a `deny` for each internal error, a missing runtime and a timeout. Antigravity ignores a hook that fails, so a crashed guard permits the command.
- Set a time limit in the launcher that is shorter than the limit in the hook file. The default limit there is 30 seconds.
- Read the working folder from the event, never from the process.
- Decode `run_command`, `write_file`, `edit_file` and `call_mcp_tool`. [The hook documentation](https://antigravity.google/docs/hooks/) lists their arguments.
- Put `hooks.json` at the root of the plugin. Antigravity does not read `hooks/hooks.json` in a native plugin.
- Use `SessionStart` for the plan list and the rules.

## Not tested

- Hooks from an installed plugin. The tests used only a workspace file.
- The Antigravity app and the IDE.
- `continue` from a `Stop` hook, and an order that reaches a subagent.
- A merge grant from `lastUserInput`. The event does not say who wrote that text, so it is no proof of an owner message.
