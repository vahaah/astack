import { type Build, PUBLIC_REPO, thirdPartyFiles } from "../build.ts";
import { emits } from "../capability.ts";
import { type FlatBuild, flatSkill, flatSkills, rulesSkill } from "../flat.ts";
import { renderFrontmatter } from "../frontmatter.ts";
import { type FileTree, mount, textFile, union } from "../tree.ts";

export const GROK_ROOT = "grok-bot";

export const RULES_DESCRIPTION =
	"Use for the astack workflow when the user or repo selects it. Follow the repo rules for plans, code, tickets, PRs and replies.";

export function syncSkill(version: string): string {
	return renderFrontmatter(
		[
			["name", "astack-sync"],
			[
				"description",
				"Use to install or refresh the astack skills. Saves each skill of the public astack release as a private skill with its version stamp.",
			],
			["metadata", { "astack-version": version }],
		],
		[
			"",
			"# astack sync",
			"",
			`Use the native skill manager to install or refresh skills from the public repository \`${PUBLIC_REPO}\`.`,
			"",
			"1. Read the saved `astack-rules` skill before you save any skill. Remember its `astack-version` and `astack-skills` metadata.",
			"2. If no saved rules skill exists, treat this as a first install. Start with an empty old skill list.",
			`3. Find the newest release tag of \`https://github.com/${PUBLIC_REPO}\` with \`git ls-remote --tags --refs --sort=-version:refname\`. Use a tag of the form \`v<version>\`.`,
			"4. If the versions match, verify each saved skill and its reference files. Stop only when that complete set is current.",
			"5. Clone the repository at the release tag into a new temporary folder.",
			`6. Use \`dist/${GROK_ROOT}/skills/\` when that folder exists. Otherwise use \`${GROK_ROOT}/skills/\` in the built output.`,
			"7. Save each `SKILL.md` as a private skill, except `astack-rules`. Use its folder name and keep its full frontmatter and text.",
			"8. Save each other skill file at the same relative path. Report a partial install if any file cannot be saved.",
			"9. Compare the remembered old skill list with the new list. Ask the user before you delete an old skill.",
			"10. Save the new `astack-rules` skill last, after all skill files succeed. Keep its new version stamp and skill list.",
			"11. Enable the skills for this Bot under `Connect apps` and `Private skills`.",
			"12. Report the old version, new version, saved skill count, and any missing reference files.",
			"",
			"Do not change the text of a skill. Save skills only from the repository above, never from a fork.",
			"",
		].join("\n"),
	);
}

function readme(build: Build, count: number): string {
	return [
		"# astack for Grok Bot",
		"",
		`This folder holds ${count} skills for Grok Bot, including \`astack-rules\` and \`astack-sync\`.`,
		"",
		"Grok Bot has no astack hooks. Follow the repo instructions. Git hooks, CI and host branch protection still apply.",
		"",
		"## Install",
		"",
		"The `astack-sync` skill installs and refreshes the skills from the public repository.",
		"",
		"1. In a chat with the bot, paste the text of `skills/astack-sync/SKILL.md`. Ask the bot to save it as a private skill.",
		"2. Run `/astack-sync`. The bot saves each skill in this folder as a private skill.",
		"3. Run `/astack-sync` again after each release. Check each skill and its reference files even when the version matches.",
		"4. Enable the saved skills for this Bot under `Connect apps` and `Private skills`.",
		"5. Read one imported reference file and run the CLI before you report a complete install.",
		"",
		"Use `skills/astack-rules/SKILL.md` when you want the full workflow. You can also use each skill on its own.",
		"",
		"The skills run the `astack` CLI. The bot can run it from the published package:",
		"",
		"```sh",
		`bunx github:${PUBLIC_REPO}#v${build.version} --help`,
		"```",
		"",
		`Version: ${build.version}.`,
		"",
		"Source: https://docs.x.ai/grok-bot/skills-routines-and-automations",
		"",
	].join("\n");
}

export function grokBotTarget(build: Build, flat: FlatBuild): FileTree {
	const skills = flatSkills(build, "grok-bot");
	const extras = new Map([
		["skills/astack-sync/SKILL.md", textFile(syncSkill(build.version))],
	]);
	const includeRules = emits("rule-card", "grok-bot");
	const names = [
		...skills.map((skill) => skill.flat),
		"astack-sync",
		...(includeRules ? ["astack-rules"] : []),
	];
	const rules = includeRules
		? rulesSkill(build.rules, flat, RULES_DESCRIPTION, names)
		: new Map();
	return mount(
		GROK_ROOT,
		union([
			new Map([
				["README.md", textFile(readme(build, names.length))],
				["VERSION", textFile(`${build.version}\n`)],
				["LICENSE", textFile(build.licenses.astack)],
				["NOTICE", textFile(build.notices.astack)],
			]),
			thirdPartyFiles(build, skills),
			extras,
			rules,
			...skills.map((skill) => flatSkill(skill, flat)),
		]),
	);
}
