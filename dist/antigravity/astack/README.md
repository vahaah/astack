# astack for Antigravity

This plugin holds 28 astack skills, the astack CLI and the astack hooks.

## Install

Run this command in the folder that holds `antigravity/`:

```sh
agy plugin install ./antigravity/astack
```

For an update, uninstall the old plugin first with `agy plugin uninstall astack`. Then start a new session, and run `/hooks` to see the three astack hooks.
Add the text of `agentskills/AGENTS.fragment.md` to `~/.gemini/GEMINI.md`. It holds the astack rules.
The CLI needs Node 22 or later, or Bun.

Do not let `agy plugin install` convert the astack plugin of another client. Its hooks run, but they protect nothing.

## CoCode

CoCode starts Antigravity with its own folder, and `agy plugin install` does not write there. Without a copy of the plugin in that folder, the installed plugin guards no Antigravity thread of CoCode.
After each install or update, run these commands in the folder that holds `antigravity/`:

```sh
test -f ./antigravity/astack/plugin.json &&
for config in ~/.cocode/userdata/providers/antigravity/*/config; do
  test -d "$config" || continue
  mkdir -p "$config/plugins"
  rm -rf "$config/plugins/astack"
  cp -R ./antigravity/astack "$config/plugins/astack"
done
```

Then start a new thread. `astack doctor` compares the copy with the plugin in `~/.gemini`. It warns when the copy is absent or has another version.

## Hooks

By default, the hooks protect work and check outbound text. Select other groups in `.astack/profile.json`. The table includes all groups.

| Event | What astack does |
|---|---|
| `PreToolUse` | Examines each shell command, each text for a running command, file write, file edit and MCP call. It denies a proven problem. |
| `SessionStart` | Adds the plan pointer when workflow checks are active. |
| `Stop` | With STE active, reads the final reply and asks for one rewrite if needed. |

A call that astack cannot read gets a deny. So does a call when the CLI stops with an error.
With no Node or Bun, with a Node older than 22, or after the time limit of 10 seconds, the call continues with no check.

## Limits

- Use the native merge tool under the repo rules. The host enforces branch protection.
- Advice that does not block is not visible, because Antigravity drops it.
- astack reads each text for a running command alone. A command that is split over two texts gets no check.

Version: 0.9.0.
