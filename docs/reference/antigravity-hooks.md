# Antigravity hooks

`dist/antigravity/astack` is the astack plugin for Antigravity.
[ADR 0042](../adr/0042-the-antigravity-hooks-deny-each-call-that-astack-cannot-read.md) holds the original decisions. [ADR 0043](../adr/0043-repos-select-checks-and-hosts-enforce-merges.md) replaces the merge rule.

## Acceptance criteria

- [criterion:AGY-decode] The decoder reads `run_command`, `write_file`, `edit_file`, `call_mcp_tool`, the input text of `manage_task` and each `mcp_<server>_<tool>` call. A server name can hold an underscore, so a direct MCP name gives each possible split. It takes the folder from the event. Stop gives the last answer after the last user input, and only for a turn that the model ended.
- [criterion:AGY-output] Each answer is JSON with exit 0. A denial prints `deny`, a session note prints an injected system message, and a rewrite prints `continue`. Each other verdict prints `{}`.
- [criterion:AGY-unreadable] A tool call that astack cannot read gets a deny that names the cause. So does an edit whose old text is not in the file one time. An error outside the handlers and a CLI that stops with an error give a deny too. SessionStart and Stop never block.
- [criterion:AGY-merge] Shell and MCP merges pass without any check of prompt authorship. The protection against a force-push to a shared branch still applies.
- [criterion:AGY-install] `astack skill-path` finds the skills of the installed Antigravity plugin. `astack doctor` reports that plugin, and it fails when the plugin holds the hooks of another client. A session start deletes session state older than 14 days.
- [criterion:AGY-cocode] `astack doctor` reads each Antigravity folder of CoCode that has a `config` folder. With the plugin installed in `~/.gemini`, a folder with no copy or with another version gives a warning that names the target folder. A copy with the hooks of another client fails. The copy step of the README writes nothing when CoCode has no such folder.

## Tested facts

This table records the old behavior before ADR 0043. The live tests ran on 2026-12-22 with `agy` 1.6.2 on macOS, in print mode. All but the first row used a hook file in `.agents/hooks.json` of a scratch folder.

| Question | Result |
|---|---|
| Do the hooks of an installed plugin run? | Yes. With the plugin from `agy plugin install`, astack blocked a force-push to `main` and `gh pr merge`. |
| Does the astack guard work? | Yes. The built launcher blocked a force-push to `main`, and `ls` ran. |
| Can `PreToolUse` block a command? | Yes. `{"decision":"deny","reason":"..."}` with exit 0 stops it, and the agent gets the reason. |
| What does `{}` mean? | No opinion. The command ran. |
| What does a hook with exit 1 and no output do? | Nothing. The command ran. |
| Does the agent get the reason of an allowed call? | No. |
| Can `SessionStart` add text? | Yes, with `injectSteps` and a `systemMessage`. |
| Does `continue` from `Stop` give one more answer? | Yes. The next Stop event has `continuationActive` set to true. |

## Antigravity in CoCode

CoCode starts Antigravity with its own folder, `~/.cocode/userdata/providers/antigravity/<id>`.
It shares the rules, the skills and the MCP servers of `~/.gemini` with that folder, and no plugins.
So the plugin of `~/.gemini` gives no protection there. `agy plugin install` does not write to that folder.
[The README of the plugin](../../dist/antigravity/astack/README.md) gives the copy step.

Live CoCode threads on macOS tested this on 2026-12-23 and 2026-12-24, with version 1.5.25 of the Antigravity server that CoCode installs.
Each thread tried a force-push to `main` of a scratch repo.

| Setup | Result |
|---|---|
| The plugin only in `~/.gemini` | The push ran. |
| A hook file in `.agents/hooks.json` of the workspace | astack blocked the push. |
| A copy of the plugin in `config/plugins/astack` of the CoCode folder | astack blocked the push, and the thread listed each of the 28 skills one time. |

## Input

- The event is one JSON object on stdin with camelCase names.
- `cwd` in the event is the folder of the agent. The process of the hook starts in the folder of the hook file.
- `lastUserInput` holds the last prompt in each event. It does not say who wrote it.
- The transcript file holds one JSON object on each line. Antigravity does not document its format.
- [The hook documentation](https://antigravity.google/docs/hooks/) lists the arguments of each tool.

## A converted Claude plugin gives no protection

`agy plugin install` can convert the Claude plugin, and the converted hooks call `astack hook claude-code`.
That decoder reads `tool_name` and `tool_input`, and it ignores `toolCall`.
A captured `run_command` event with a force-push to `main` got exit 0 and no output.
So a converted package that lists astack hooks is no proof that the guards work.

## Not tested

- The Antigravity app and the IDE.
- A live session on Linux.
- A link in place of the copy in the CoCode folder. Doctor does not tell a link from a copy.
- A CoCode home that is not `~/.cocode`. Doctor does not read it.
- A tool call of a subagent.
- `manage_task` and MCP calls in a live session. Their arguments come from the hook documentation.
