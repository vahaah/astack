import { afterEach, describe, expect, test } from "bun:test";
import {
	mkdirSync,
	mkdtempSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { builtFlowSkills } from "../scripts/apply.ts";
import {
	applyAllowlist,
	bareSlashPattern,
	buildCatalog,
	checkBareSlashCommands,
	checkHeadingPointers,
	checkLinks,
	checkLoadGate,
	checkModelIds,
	checkPaths,
	checkPluginNames,
	checkSiblingFallbacks,
	checkSkillToolCallees,
	checkSubagentTypes,
	FLOW_RESIDUAL_PATTERNS,
	loadGateFindings,
	type Plugin,
	parseAllowFile,
	relativeLinkTarget,
	residualGroup,
	scanResiduals,
	validate,
} from "../scripts/validate.ts";
import { err, ok } from "../src/astack/result.ts";
import { envWithoutCompanion } from "./child-env.ts";
import { heavyTestTimeout } from "./heavy-test.ts";

const P = "pstack";
const F = "flow";
const roots: string[] = [];

afterEach(() => {
	for (const root of roots.splice(0))
		rmSync(root, { recursive: true, force: true });
});

function write(path: string, text: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
}

function plugin(name: string, files: Record<string, string>): Plugin {
	const root = mkdtempSync(join(tmpdir(), `validate-${name}-`));
	roots.push(root);
	write(join(root, ".claude-plugin/plugin.json"), JSON.stringify({ name }));
	for (const [relpath, text] of Object.entries(files))
		write(join(root, relpath), text);
	return { name, root };
}

const skill = (name: string, body: string, dmi = false) =>
	`---\nname: ${name}\ndescription: d\n${dmi ? "disable-model-invocation: true\n" : ""}---\n\n${body}\n`;

const lines = (file: string, text: string) =>
	text.split("\n").map((line, index) => ({
		file,
		relpath: file,
		line: index + 1,
		text: line,
	}));

const upstreamSkill = (name: string, body: string) =>
	`---\nname: ${name}\ndescription: d\n---\n\n# ${name}\n\n${body || "Read the workflow."}\n`;

function marketplace(plugins: Record<string, Record<string, string>>): string {
	const root = mkdtempSync(join(tmpdir(), "validate-marketplace-"));
	roots.push(root);
	write(
		join(root, ".claude-plugin/marketplace.json"),
		JSON.stringify({
			name: "astack",
			plugins: Object.keys(plugins).map((name) => ({
				name,
				source: `./plugins/${name}`,
			})),
		}),
	);
	for (const [name, files] of Object.entries(plugins)) {
		const pluginRoot = join(root, "plugins", name);
		write(
			join(pluginRoot, ".claude-plugin/plugin.json"),
			JSON.stringify({ name }),
		);
		for (const [relpath, text] of Object.entries(files))
			write(join(pluginRoot, relpath), text);
	}
	return root;
}

function validateFixture(root: string, allow: { cursor?: string } = {}) {
	if (allow.cursor !== undefined)
		write(join(root, "cursor.allow"), allow.cursor);
	return validate({
		marketplace: root,
		allowFile: join(root, "cursor.allow"),
		flowAllowFile: join(root, "flow.allow"),
		rulesDir: join(root, "rules"),
		claude: false,
	});
}

function reportBlock(text: string, title: string): string[] {
	const all = text.split("\n");
	const start = all.findIndex((line) => line.includes(` ${title}`));
	if (start === -1) return [];
	const end = all.indexOf("", start);
	return all.slice(start, end === -1 ? undefined : end);
}

describe("residuals", () => {
	test("skips the bundled astack CLI, which names every hook tool as data", () => {
		const astack = plugin("astack", {
			"bin/astack.js": 'const TOOLS = ["claude-code", "grok-build"];\n',
			"skills/plan/SKILL.md": skill("plan", "Ask grok for a review."),
		});
		expect(scanResiduals(astack.root).map((found) => found.relpath)).toEqual([
			"skills/plan/SKILL.md",
		]);
	});

	test("accepts the Grok Build plugin root in a hook command", () => {
		const command = `sh -c '"\${CLAUDE_PLUGIN_ROOT:-$GROK_PLUGIN_ROOT}/bin/astack" hook claude-code Stop'`;
		const astack = plugin("astack", {
			"hooks/hooks.json": `${JSON.stringify({ command })}\n`,
		});
		expect(scanResiduals(astack.root)).toEqual([]);
	});

	test("finds Cursor-isms and skips attribution files", () => {
		const pstack = plugin(P, {
			"skills/how/SKILL.md": skill(
				"how",
				'Use `readonly: true` and `environment: "cloud"`.',
			),
			"skills/poteto-mode/scripts/watch-pr/github.ts":
				"const endCursor = page.endCursor;\n",
			NOTICE: "A port of a Cursor plugin.\n",
		});
		const found = scanResiduals(pstack.root).map(
			(r) => `${r.relpath}:${r.line}:${r.patternId}`,
		);
		expect(found).toEqual([
			"skills/how/SKILL.md:6:cloud-environment",
			"skills/how/SKILL.md:6:readonly-mode",
		]);
	});

	test("flags the Cursor Automations host's tools, docs and UI", () => {
		const pstack = plugin(P, {
			"automations/benny/SKILL.md": [
				"Forbid `SendSlackMessage` in every child.",
				"Use built-in `/automate` and the Automations editor.",
				"Read https://cursor.com/docs/skills first.",
				"Type `/in-cloud` before the task.",
				"Hand work to cloud subagents.",
				"Post through the claude.ai Slack connector.",
			].join("\n"),
		});
		expect(scanResiduals(pstack.root).map((found) => found.patternId)).toEqual([
			"cursor-slack-tools",
			"cursor-automations",
			"cursor-docs",
			"in-cloud",
			"cursor-projects",
		]);
	});

	test("an allow entry covers matching lines in matching files and counts its use", () => {
		const pstack = plugin(P, {
			"skills/poteto-mode/scripts/watch-pr/github.ts":
				'author.includes("bugbot")\n',
			"skills/poteto-mode/references/bugbot-triage.md": "# Bugbot triage\n",
		});
		const { entries, errors } = parseAllowFile(
			"# header\nskills/poteto-mode/scripts/**/*.ts:bugbot:the watcher reads review-bot threads on GitHub\n",
		);
		expect(errors).toEqual([]);
		const { unallowed, allowed } = applyAllowlist(
			scanResiduals(pstack.root),
			entries,
		);
		expect(allowed.map((r) => r.relpath)).toEqual([
			"skills/poteto-mode/scripts/watch-pr/github.ts",
		]);
		expect(unallowed.map((r) => r.relpath)).toEqual([
			"skills/poteto-mode/references/bugbot-triage.md",
		]);
		expect(entries[0]?.used).toBe(1);
	});

	test("allow entries keep colons inside the regex", () => {
		const { entries } = parseAllowFile(
			'skills/swarm/SKILL.md:environment: "cloud":explained in the overlay\n',
		);
		expect(entries[0]?.regex.source).toBe('environment: "cloud"');
		expect(entries[0]?.reason).toBe("explained in the overlay");
	});

	test("malformed allow entries are errors", () => {
		expect(parseAllowFile("skills/x.md:no-reason\n").errors).toHaveLength(1);
		expect(parseAllowFile("skills/x.md:(:bad regex\n").errors).toHaveLength(1);
	});

	test("groups files the way overlay work is split", () => {
		expect(residualGroup("skills/poteto-mode/SKILL.md")).toBe(
			"skills/poteto-mode/SKILL.md",
		);
		expect(residualGroup("skills/poteto-mode/playbooks/babysit.md")).toBe(
			"skills/poteto-mode/playbooks/",
		);
		expect(residualGroup("skills/principle-prove-it-works/SKILL.md")).toBe(
			"skills/principle-*",
		);
		expect(residualGroup("skills/reflect/references/synthesizer.md")).toBe(
			"skills/reflect/",
		);
		expect(residualGroup("agents/poteto-agent.md")).toBe(
			"agents/poteto-agent.md",
		);
	});
});

describe("subagent types and names", () => {
	const pstack = () =>
		plugin(P, {
			"skills/how/SKILL.md": skill("how", "", true),
			"skills/no-comments/SKILL.md": skill("no-comments", ""),
			"agents/comment-sicko.md":
				"---\nname: comment-sicko\ndescription: d\n---\n",
		});

	test("accepts built-ins and namespaced plugin agents", () => {
		const catalog = buildCatalog([pstack()]);
		const result = checkSubagentTypes(
			lines(
				"x.md",
				`subagent_type: general-purpose\n\`subagent_type: "${P}:comment-sicko"\`\nsubagent_type: Explore`,
			),
			catalog,
		);
		expect(result.findings).toEqual([]);
	});

	test("rejects bare plugin agents and unknown types", () => {
		const catalog = buildCatalog([pstack()]);
		const result = checkSubagentTypes(
			lines(
				"x.md",
				'subagent_type: "comment-sicko"\nsubagent_type: generalPurpose',
			),
			catalog,
		);
		expect(result.findings.map((finding) => finding.message)).toEqual([
			"subagent_type comment-sicko is not a built-in or a plugin agent (plugin agents need <plugin>:<agent>)",
			"subagent_type generalPurpose is not a built-in or a plugin agent (plugin agents need <plugin>:<agent>)",
		]);
	});

	test("skips templates and only warns about plugins outside the marketplace", () => {
		const catalog = buildCatalog([pstack()]);
		const result = checkSubagentTypes(
			lines(
				"x.md",
				`\`subagent_type: "pr-review-toolkit:<agent>"\`\n\`subagent_type: "other-plugin:reviewer"\`\n\`subagent_type: "${P}:missing"\``,
			),
			catalog,
		);
		expect(
			result.findings.map(
				(finding) => `${finding.severity} ${finding.message}`,
			),
		).toEqual([
			"warning subagent_type other-plugin:reviewer names a plugin outside this marketplace, so it cannot be checked",
			`error subagent_type ${P}:missing is not a built-in or a plugin agent`,
		]);
	});

	test("names must exist, and the Skill tool cannot reach a DMI skill", () => {
		const catalog = buildCatalog([pstack()]);
		const result = checkPluginNames(
			lines(
				"x.md",
				[
					`Run \`/${P}:no-comments\` before opening a PR.`,
					`Invoke ${P}:no-comments with the Skill tool.`,
					`Invoke ${P}:how with the Skill tool.`,
					`Read ${P}:how by path.`,
					`Use ${P}:missing.`,
				].join("\n"),
			),
			catalog,
		);
		expect(
			result.findings.map((finding) => `${finding.line}: ${finding.message}`),
		).toEqual([
			`3: ${P}:how has disable-model-invocation, so the Skill tool refuses it; read its SKILL.md by path instead`,
			`5: ${P}:missing is not a skill or agent in ${P}`,
		]);
	});

	test("a DMI skill that the model is told to run, use or invoke is an error", () => {
		const catalog = buildCatalog([pstack()]);
		const result = checkPluginNames(
			lines(
				"astack/skills/deslop/SKILL.md",
				[
					`Run \`/${P}:how\` over the touched module.`,
					`Use /${P}:how on the old shape.`,
					`Invoke \`${P}:how\` on the diff.`,
					`Tell the user to run \`/${P}:how\`.`,
					`Read \`${P}:how\` by path and run it on the diff.`,
					`A running system answers it | \`${P}:how\` |`,
				].join("\n"),
			),
			catalog,
		);
		expect(result.findings.map((finding) => finding.line)).toEqual([1, 2, 3]);
		const guide = checkPluginNames(
			lines(`${P}/guide/01-setup.md`, `Run \`/${P}:how\` on it.`),
			catalog,
		);
		expect(guide.findings).toEqual([]);
	});
});

describe("paths", () => {
	test("resolves CLAUDE_SKILL_DIR from the skill and CLAUDE_PLUGIN_ROOT from the plugin", () => {
		const pstack = plugin(P, {
			"skills/how/SKILL.md": skill(
				"how",
				`Read \`\${CLAUDE_SKILL_DIR}/../why/SKILL.md\` and \`\${CLAUDE_SKILL_DIR}/../gone/SKILL.md\`.`,
			),
			"skills/why/SKILL.md": skill(
				"why",
				`Template \`\${CLAUDE_SKILL_DIR}/../<name>/SKILL.md\`.`,
			),
			"agents/poteto-agent.md": `---\nname: poteto-agent\ndescription: d\n---\n\nRead \`\${CLAUDE_PLUGIN_ROOT}/skills/how/SKILL.md\`, not \`\${CLAUDE_SKILL_DIR}/x\`.\n`,
			"skills/how/references/note.md": `See \`\${CLAUDE_PLUGIN_ROOT}/skills/why/SKILL.md\`.\n`,
		});
		const messages = checkPaths([pstack]).findings.map(
			(finding) =>
				`${finding.severity} ${finding.file}:${finding.line} ${finding.message}`,
		);
		expect(messages).toEqual([
			`error ${P}/agents/poteto-agent.md:6 \${CLAUDE_SKILL_DIR} is substituted only in SKILL.md bodies; use \${CLAUDE_PLUGIN_ROOT} in agents`,
			`error ${P}/skills/how/SKILL.md:6 missing \${CLAUDE_SKILL_DIR}/../gone/SKILL.md`,
			`warning ${P}/skills/how/references/note.md:1 \${CLAUDE_PLUGIN_ROOT} stays literal in a file read by path`,
		]);
	});

	test("a JSON-escaped quote ends a CLAUDE_PLUGIN_ROOT path", () => {
		const command = (bin: string) =>
			`"\${CLAUDE_PLUGIN_ROOT}/bin/${bin}" hook claude-code PreToolUse`;
		const astack = plugin("astack", {
			"bin/astack": "#!/bin/sh\n",
			"hooks/hooks.json": JSON.stringify(
				{
					hooks: [{ command: command("astack") }, { command: command("gone") }],
				},
				null,
				"\t",
			),
		});
		const messages = checkPaths([astack]).findings.map(
			(finding) => `${finding.line} ${finding.message}`,
		);
		expect(messages).toEqual([`7 missing \${CLAUDE_PLUGIN_ROOT}/bin/gone`]);
	});
});

describe("flow", () => {
	const flow = () =>
		plugin(F, {
			"skills/grilling/SKILL.md": skill("grilling", ""),
			"skills/implement/SKILL.md": skill("implement", "", true),
			"skills/teach/SKILL.md": skill("teach", "", true),
		});

	test("Skill tool calls must name the plugin, and astack:<name> names resolve", () => {
		const catalog = buildCatalog([flow()]);
		const text = [
			'Call the Skill tool with "grilling".',
			`Call the Skill tool with "${F}:grilling", then \`research\` notes.`,
			`Call the Skill tool with \`${F}:implement\`.`,
			`Tell the user to run \`/${F}:teach\`, not ${F}:missing.`,
		].join("\n");
		const callees = checkSkillToolCallees(lines(`${F}/x.md`, text), F, catalog);
		expect(callees.findings.map((finding) => finding.message)).toEqual([
			`"grilling" is a bare skill name in a Skill tool call; name it ${F}:grilling`,
		]);
		const names = checkPluginNames(lines(`${F}/x.md`, text), catalog);
		expect(
			names.findings.map((finding) => `${finding.line}: ${finding.message}`),
		).toEqual([
			`3: ${F}:implement has disable-model-invocation, so the Skill tool refuses it; read its SKILL.md by path instead`,
			`4: ${F}:missing is not a skill or agent in ${F}`,
		]);
	});

	test("a flow line that names astack or pstack says what to do without it", () => {
		const result = checkSiblingFallbacks(
			lines(
				`${F}/skills/implement/SKILL.md`,
				[
					"The PR body follows `astack:write-docs`.",
					`Run \`/${P}:no-comments\` when ${P} is installed.`,
					"The PR body follows the template, else `astack:write-docs`.",
				].join("\n"),
			),
		);
		expect(result.findings.map((finding) => finding.line)).toEqual([1]);
		expect(
			checkSiblingFallbacks(
				lines(`${F}/skills/ask-matt/SKILL.md`, `Use \`/${P}:how\`.`),
			).findings,
		).toEqual([]);
	});

	test("pstack slash commands name the plugin outside headings", () => {
		const catalog = buildCatalog([
			plugin(P, { "skills/how/SKILL.md": skill("how", "", true) }),
		]);
		const result = checkBareSlashCommands(
			lines(
				`${P}/guide/03-understand.md`,
				`## Trace behavior with \`/how\`\nRun /how on it.\nRun /${P}:how on it.`,
			),
			P,
			catalog,
		);
		expect(result.findings.map((finding) => finding.line)).toEqual([2]);
	});

	test("flags upstream names and bare slash commands", () => {
		const root = flow().root;
		write(
			join(root, "skills/grilling/notes.md"),
			[
				"Run `/setup-matt-pocock-skills` and edit GLOSSARY.md.",
				`Then /teach, \`/${F}:teach\`, \`/prototype/<name>\` and \`/pr\`.`,
			].join("\n"),
		);
		const patterns = [
			...FLOW_RESIDUAL_PATTERNS,
			bareSlashPattern(F, ["grilling", "teach", "prototype"]),
		];
		expect(
			scanResiduals(root, patterns)
				.filter((residual) => residual.relpath.endsWith("notes.md"))
				.map((residual) => `${residual.line} ${residual.patternId}`),
		).toEqual([
			"1 upstream-setup-name",
			"1 glossary-file",
			"2 pr-skill",
			`2 bare-${F}-slash`,
		]);
	});

	test("a bare slash pattern with no skill names matches no line", () => {
		const { pattern } = bareSlashPattern(F, []);
		expect(
			["Split a/b and c / d.", "End with a slash /", "Quote `/`."].filter(
				(line) => pattern.test(line),
			),
		).toEqual([]);
	});

	test("links inside code fences are examples, not links", () => {
		const docs = plugin(F, {
			"skills/x/SKILL.md": skill(
				"x",
				"```md\n- [Ordering](./src/ordering/CONTEXT.md)\n```\n\nSee [gone](./gone.md).",
			),
		});
		expect(
			checkLinks([docs]).findings.map((finding) => finding.message),
		).toEqual(["link ./gone.md has no target"]);
	});
});

describe("upstream checks", () => {
	const residual = "Run `/setup-matt-pocock-skills` first.";

	test("a flow item under an astack path still gets the flow residual check, and astack text does not", () => {
		const root = marketplace({
			astack: {
				"skills/grilling/SKILL.md": upstreamSkill("grilling", residual),
				"skills/plan/SKILL.md": upstreamSkill("plan", residual),
				"skills/notes/SKILL.md": skill("notes", `# Notes\n\n${residual}`),
			},
		});
		const report = validateFixture(root);
		expect(report.errors).toBe(1);
		const block = reportBlock(report.text, "residual upstream names in flow");
		expect(block[0]).toBe(
			"FAIL residual upstream names in flow (1 errors, 0 warnings)",
		);
		expect(block.slice(-2)).toEqual([
			"  astack/skills/grilling/SKILL.md",
			`    8: upstream-setup-name: ${residual}`,
		]);
	});

	test("a Skill tool call in a flow item names the plugin that holds the item", () => {
		const call = 'Call the Skill tool with "grilling".';
		const root = marketplace({
			astack: {
				"skills/grilling/SKILL.md": upstreamSkill("grilling", call),
				"skills/notes/SKILL.md": skill("notes", `# Notes\n\n${call}`),
			},
		});
		const report = validateFixture(root);
		expect(
			reportBlock(report.text, "Skill tool calls in astack name their plugin"),
		).toEqual([
			"FAIL Skill tool calls in astack name their plugin (1 errors, 0 warnings)",
			"  1 bare callees found",
			"  astack/skills/grilling/SKILL.md",
			'    8: "grilling" is a bare skill name in a Skill tool call; name it astack:grilling',
		]);
		expect(report.errors).toBe(1);
	});

	test("an allow entry of the Cursor check covers a pstack item that the astack plugin holds", () => {
		const root = marketplace({
			astack: {
				"skills/arena/SKILL.md": upstreamSkill(
					"arena",
					"Ask with `AskQuestion` here.",
				),
			},
		});
		const report = validateFixture(root, {
			cursor: "skills/arena/SKILL.md:AskQuestion:the seat names the tool\n",
		});
		expect(reportBlock(report.text, "residual Cursor-isms")).toEqual([
			"PASS residual Cursor-isms",
			"  astack: 0 unallowed in 0 files, 1 allowed",
		]);
		expect(report.errors).toBe(0);
	});

	test("builtFlowSkills names the flow items of each plugin, and fails when it finds 0", () => {
		const root = marketplace({
			astack: {
				"skills/grilling/SKILL.md": upstreamSkill("grilling", ""),
				"skills/plan/SKILL.md": upstreamSkill("plan", ""),
				"skills/notes/SKILL.md": skill("notes", ""),
			},
			[F]: {
				"skills/tdd/SKILL.md": upstreamSkill("tdd", ""),
			},
		});
		expect(builtFlowSkills(root)).toEqual(ok(["grilling", "tdd"]));
		const none = marketplace({
			astack: { "skills/notes/SKILL.md": skill("notes", "") },
		});
		expect(builtFlowSkills(none)).toEqual(
			err(`no skill in ${none} has the origin mattpocock-skills`),
		);
	});
});

describe("model ids", () => {
	test("[control:sc-model-id] a versioned model id in astack text is an error, and an alias or a seat value passes", () => {
		const result = checkModelIds(
			lines(
				"astack/skills/x/SKILL.md",
				[
					"Run the seat on `claude-opus-5-5`.",
					"Use Opus 5.5 for judgment.",
					"Use `codex:gpt-6.3-astra` as the reviewer.",
					"Pick `gemini-4-neon` for the panel.",
					"The panel holds Gemini 4 Carbon.",
					"Set `model` to `opus`, `sonnet`, `haiku` or `fable`.",
					"Use `codex`, `codex:<model>`, `gemini:<model>` or `cursor-agent:<model>`.",
					"Read GEMINI.md and the gpt-researcher notes.",
					"Run `claude-3-5-sonnet` or `claude-3-opus` as the judge.",
					"Install `claude-code` and run `claude -p`.",
					"Set `cursor-agent:sonnet-4.5-thinking`, `opus-4.1`, Opus-4 or `opus-5-5-xhigh`.",
					"Set `cursor-agent:opus` or the `opus-plan` alias.",
					"Claude 3.5 Sonnet wrote the brief.",
					"Claude Code reads the brief.",
					"Use `o3`, `codex:o4-mini` or `cursor-agent:o3`.",
					"Pass `-o text` and read row o3 of the table.",
					"GPT 6 reviews the diff, and gpt5 or chatgpt-4o-latest checks it.",
					"A GPT seat reviews the diff.",
					"Grok 4 reviews the diff.",
					"Grok Build reads the skill.",
				].join("\n"),
			),
		);
		const pins = (line: number, id: string) =>
			`${line}: ${id} pins a model version. Name a family alias or a seat value, so that the host runs the newest model.`;
		expect(
			result.findings.map((finding) => `${finding.line}: ${finding.message}`),
		).toEqual([
			"1: claude-opus-5-5 pins a model version. Name a family alias or a seat value, so that the host runs the newest model.",
			"2: Opus 5.5 pins a model version. Name a family alias or a seat value, so that the host runs the newest model.",
			"3: gpt-6.3-astra pins a model version. Name a family alias or a seat value, so that the host runs the newest model.",
			"4: gemini-4-neon pins a model version. Name a family alias or a seat value, so that the host runs the newest model.",
			"5: Gemini 4 pins a model version. Name a family alias or a seat value, so that the host runs the newest model.",
			pins(9, "claude-3-5-sonnet"),
			pins(9, "claude-3-opus"),
			pins(11, "sonnet-4.5-thinking"),
			pins(11, "opus-4.1"),
			pins(11, "Opus-4"),
			pins(11, "opus-5-5-xhigh"),
			pins(13, "Claude 3.5"),
			pins(15, "o3"),
			pins(15, "o4-mini"),
			pins(15, "o3"),
			pins(17, "GPT 6"),
			pins(17, "gpt5"),
			pins(17, "chatgpt-4o-latest"),
			pins(19, "Grok 4"),
		]);
		expect(
			result.findings.every((finding) => finding.severity === "error"),
		).toBe(true);
	});

	test("validate reads the template Markdown that apply writes into each repo", () => {
		const root = marketplace({
			astack: { "skills/x/SKILL.md": skill("x", "Read the brief.") },
		});
		write(
			join(root, "templates/pr-review-hardening.stub.SKILL.md"),
			"# Stub\n\nRun the reviewer on `claude-opus-5-5`.\n",
		);
		const report = validate({
			marketplace: root,
			allowFile: join(root, "cursor.allow"),
			flowAllowFile: join(root, "flow.allow"),
			rulesDir: join(root, "rules"),
			templatesDir: join(root, "templates"),
			claude: false,
		});
		expect(reportBlock(report.text, "no versioned model ids")).toEqual([
			"FAIL no versioned model ids (1 errors, 0 warnings)",
			"  2 files checked",
			"  templates/pr-review-hardening.stub.SKILL.md",
			"    3: claude-opus-5-5 pins a model version. Name a family alias or a seat value, so that the host runs the newest model.",
		]);
	});
});

describe("relative links", () => {
	test("only paths count as link targets", () => {
		expect(relativeLinkTarget("./01-setup.md#install")).toBe("./01-setup.md");
		expect(relativeLinkTarget("../skills/how/SKILL.md")).toBe(
			"../skills/how/SKILL.md",
		);
		expect(relativeLinkTarget("https://example.invalid/x.md")).toBeUndefined();
		expect(relativeLinkTarget("#anchor")).toBeUndefined();
		expect(relativeLinkTarget("url")).toBeUndefined();
		expect(relativeLinkTarget("<path>/SKILL.md")).toBeUndefined();
	});

	test("missing targets and links that leave the plugin are errors", () => {
		const pstack = plugin(P, {
			"guide/README.md": "x",
			"guide/01-setup.md":
				"[ok](./README.md) [gone](../skills/make-bot-ui/SKILL.md) [out](../../README.md)\n",
		});
		expect(
			checkLinks([pstack]).findings.map((finding) => finding.message),
		).toEqual([
			"link ../skills/make-bot-ui/SKILL.md has no target",
			`link ../../README.md points outside the ${P} plugin`,
		]);
	});
});

describe("heading pointers", () => {
	test("a quoted pointer that names no heading of its own file is an error", () => {
		const astack = plugin("astack", {
			"skills/x/SKILL.md":
				'See "Rules" below.\nSee "Per-repo overlays" below.\n\n```md\nSee "Fenced" above.\n```\n\n## Rules\n',
		});
		expect(checkHeadingPointers([astack]).findings).toEqual([
			{
				severity: "error",
				file: "astack/skills/x/SKILL.md",
				line: 2,
				message: '"Per-repo overlays" names no heading of this file',
			},
		]);
	});
});

describe("load gate", () => {
	test("skips with no key, so it never runs against the owner's config", () => {
		const saved = {
			key: process.env.ANTHROPIC_API_KEY,
			token: process.env.CLAUDE_CODE_OAUTH_TOKEN,
		};
		delete process.env.ANTHROPIC_API_KEY;
		delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
		try {
			const result = checkLoadGate([]);
			expect(result.skipped).toBe(true);
			expect(result.findings).toEqual([]);
		} finally {
			if (saved.key !== undefined) process.env.ANTHROPIC_API_KEY = saved.key;
			if (saved.token !== undefined)
				process.env.CLAUDE_CODE_OAUTH_TOKEN = saved.token;
		}
	});

	test(
		"[control:wb-validate-skip] bun run validate with a key and no claude on PATH prints a labelled SKIP and exits 0",
		() => {
			const bin = mkdtempSync(join(tmpdir(), "validate-bin-"));
			roots.push(bin);
			symlinkSync(process.execPath, join(bin, "bun"));
			const {
				ANTHROPIC_API_KEY: _key,
				CLAUDE_CODE_OAUTH_TOKEN: _token,
				...env
			} = envWithoutCompanion();
			const run = Bun.spawnSync(["bun", "scripts/validate.ts"], {
				cwd: join(import.meta.dir, ".."),
				env: {
					...env,
					PATH: `${bin}:/usr/bin:/bin`,
					ANTHROPIC_API_KEY: "unused",
				},
			});
			const out = run.stdout.toString();
			expect({
				code: run.exitCode,
				stderr: run.stderr.toString(),
				skip: out.includes(
					"SKIP load gate (claude -p --plugin-dir ... --debug-file)\n  no claude on PATH, so the gate cannot run\n",
				),
				claudeValidate: out.includes("claude plugin validate"),
			}).toEqual({ code: 0, stderr: "", skip: true, claudeValidate: false });
		},
		heavyTestTimeout,
	);

	test("fails on warnings and errors that name a checked plugin, and on skill counts", () => {
		const pstack = plugin(P, {
			"skills/how/SKILL.md": skill("how", ""),
			"agents/poteto-agent.md":
				"---\nname: poteto-agent\ndescription: d\n---\n",
		});
		const log = [
			`2026-10-14T14:18:13.311Z [WARN] Plugin agent file ${pstack.root}/agents/poteto-agent.md has a frontmatter key Claude Code does not recognize or apply: "is_background"`,
			"2026-10-14T14:18:13.347Z [ERROR] NON-FATAL: Lock acquisition failed for /x (expected in multi-process scenarios)",
			`2026-10-14T14:18:13.311Z [DEBUG] Loaded 1 agents from plugin ${P} default directory`,
			`2026-10-14T14:18:13.315Z [DEBUG] Loaded 0 skills from plugin ${P} default directory`,
			`2026-10-14T14:18:13.400Z [ERROR] Failed to load skill ${P}:how`,
		].join("\n");
		const { findings, summary } = loadGateFindings(log, [pstack]);
		expect(findings.map((finding) => finding.message)).toEqual([
			expect.stringContaining('"is_background"'),
			expect.stringContaining(`Failed to load skill ${P}:how`),
			`${P}: loaded 0 skills, expected 1`,
		]);
		expect(summary).toContain(`${P}: loaded 1 agents, expected 1`);
	});
});
