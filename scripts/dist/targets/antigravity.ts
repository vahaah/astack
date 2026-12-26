import {
	ANTIGRAVITY_EVENTS,
	ANTIGRAVITY_MATCHER,
	type AntigravityEvent,
} from "../../../src/astack/hook/decode/antigravity.ts";
import { type Build, thirdPartyFiles } from "../build.ts";
import { type FlatBuild, flatSkill, flatSkills } from "../flat.ts";
import { type FileTree, mount, textFile, union } from "../tree.ts";
import { AGENTSKILLS_ROOT } from "./agentskills.ts";
import { buildStamp } from "./claude-code.ts";

export const ANTIGRAVITY_ROOT = "antigravity/astack";

export function antigravityHookCommand(event: AntigravityEvent): string {
	return `./bin/astack hook antigravity ${event}`;
}

export function antigravityHooks(): string {
	const events = Object.fromEntries(
		ANTIGRAVITY_EVENTS.map((event) => {
			const run = {
				type: "command",
				command: antigravityHookCommand(event),
				timeout: 10,
			};
			return [
				event,
				event === "PreToolUse"
					? [{ matcher: ANTIGRAVITY_MATCHER, hooks: [run] }]
					: [run],
			];
		}),
	);
	return `${JSON.stringify({ astack: events }, null, "\t")}\n`;
}

function readme(build: Build, count: number): string {
	return [
		"# astack for Antigravity",
		"",
		`This plugin holds ${count} astack skills, the astack CLI and the astack hooks.`,
		"",
		"## Install",
		"",
		"Run this command in the folder that holds `antigravity/`:",
		"",
		"```sh",
		`agy plugin install ./${ANTIGRAVITY_ROOT}`,
		"```",
		"",
		"For an update, uninstall the old plugin first with `agy plugin uninstall astack`. Then start a new session, and run `/hooks` to see the three astack hooks.",
		`Add the text of \`${AGENTSKILLS_ROOT}/AGENTS.fragment.md\` to \`~/.gemini/GEMINI.md\`. It holds the astack rules.`,
		"The CLI needs Node 22 or later, or Bun.",
		"",
		"Do not let `agy plugin install` convert the astack plugin of another client. Its hooks run, but they protect nothing.",
		"",
		"## CoCode",
		"",
		"CoCode starts Antigravity with its own folder, and `agy plugin install` does not write there. Without a copy of the plugin in that folder, the installed plugin guards no Antigravity thread of CoCode.",
		"After each install or update, run these commands in the folder that holds `antigravity/`:",
		"",
		"```sh",
		`test -f ./${ANTIGRAVITY_ROOT}/plugin.json &&`,
		"for config in ~/.cocode/userdata/providers/antigravity/*/config; do",
		'  test -d "$config" || continue',
		'  mkdir -p "$config/plugins"',
		'  rm -rf "$config/plugins/astack"',
		`  cp -R ./${ANTIGRAVITY_ROOT} "$config/plugins/astack"`,
		"done",
		"```",
		"",
		"Then start a new thread. `astack doctor` compares the copy with the plugin in `~/.gemini`. It warns when the copy is absent or has another version.",
		"",
		"## Hooks",
		"",
		"By default, the hooks protect work and check outbound text. Select other groups in `.astack/profile.json`. The table includes all groups.",
		"",
		"| Event | What astack does |",
		"|---|---|",
		"| `PreToolUse` | Examines each shell command, each text for a running command, file write, file edit and MCP call. It denies a proven problem. |",
		"| `SessionStart` | Adds the plan pointer when workflow checks are active. |",
		"| `Stop` | With STE active, reads the final reply and asks for one rewrite if needed. |",
		"",
		"A call that astack cannot read gets a deny. So does a call when the CLI stops with an error.",
		"With no Node or Bun, with a Node older than 22, or after the time limit of 10 seconds, the call continues with no check.",
		"",
		"## Limits",
		"",
		"- Use the native merge tool under the repo rules. The host enforces branch protection.",
		"- Advice that does not block is not visible, because Antigravity drops it.",
		"- astack reads each text for a running command alone. A command that is split over two texts gets no check.",
		"",
		`Version: ${build.version}.`,
		"",
	].join("\n");
}

export function antigravityTarget(build: Build, flat: FlatBuild): FileTree {
	const skills = flatSkills(build, "agentskills");
	const astack = build.source.plugins.astack;
	const files = union([
		new Map([
			["hooks.json", textFile(antigravityHooks())],
			["README.md", textFile(readme(build, skills.length))],
			["LICENSE", textFile(build.licenses.astack)],
			["NOTICE", textFile(build.notices.astack)],
		]),
		new Map(
			["bin/astack", "bin/astack.js", "bin/package.json"].flatMap((path) => {
				const entry = astack.get(path);
				return entry === undefined ? [] : [[path, entry] as const];
			}),
		),
		thirdPartyFiles(build, skills),
		...skills.map((skill) => flatSkill(skill, flat)),
	]);
	const manifest = {
		name: "astack",
		version: `${build.version}+${buildStamp(files)}`,
		description: "Plan, build and review with astack.",
	};
	return mount(
		ANTIGRAVITY_ROOT,
		union([
			new Map([
				["plugin.json", textFile(`${JSON.stringify(manifest, null, "\t")}\n`)],
			]),
			files,
		]),
	);
}
