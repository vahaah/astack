import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { runAgent, type Version, versionOf } from "../evals/discovery/agent.ts";

const root = mkdtempSync(join(tmpdir(), "astack-discovery-"));
const saved = { ...process.env };
const TOKENS = [
	"ANTHROPIC_API_KEY",
	"ANTHROPIC_AUTH_TOKEN",
	"CLAUDE_CODE_OAUTH_TOKEN",
];
const version: Version = {
	arm: "new",
	plugin: "plugin",
	rules: "",
	digest: "d",
};

beforeAll(() => {
	const bin = join(root, "bin");
	mkdirSync(bin);
	writeFileSync(
		join(bin, "claude"),
		`#!/bin/sh\necho x >> "${root}/starts"\necho "$CLAUDE_CONFIG_DIR" > "${root}/config"\ncat "${root}/events"\n`,
	);
	chmodSync(join(bin, "claude"), 0o755);
	process.env.PATH = `${bin}:${saved.PATH}`;
	process.env.CLAUDE_CONFIG_DIR = join(root, "mine");
	for (const name of TOKENS) delete process.env[name];
	process.env.ANTHROPIC_API_KEY = "test";
});
afterAll(() => {
	for (const name of ["PATH", "CLAUDE_CONFIG_DIR", ...TOKENS])
		if (saved[name] === undefined) delete process.env[name];
		else process.env[name] = saved[name];
	rmSync(root, { recursive: true, force: true });
});

let made = 0;
function repo(text: string): string {
	const folder = join(root, `repo-${++made}`);
	mkdirSync(folder);
	writeFileSync(join(folder, "a.txt"), text);
	return folder;
}

type Call = {
	readonly name: string;
	readonly input: Readonly<Record<string, unknown>>;
	readonly failed?: boolean;
};

function play(calls: readonly Call[], tools = 9) {
	const events = [
		...calls.flatMap(({ name, input, failed }, at) => [
			{
				type: "assistant",
				message: { content: [{ type: "tool_use", id: `t${at}`, name, input }] },
			},
			{
				type: "user",
				message: {
					content: [
						{
							type: "tool_result",
							tool_use_id: `t${at}`,
							is_error: failed ?? false,
						},
					],
				},
			},
		]),
		{ type: "result", is_error: false, result: "done" },
	];
	writeFileSync(
		join(root, "events"),
		`${events.map((event) => JSON.stringify(event)).join("\n")}\n`,
	);
	const folder = repo(String(made));
	return runAgent(folder, join(root, "cache"), version, "m", "p", 0, tools);
}

const FILE = "/x/skills/types/SKILL.md";

describe("the runner of the discovery eval", () => {
	test("[control:de-opened] only a load of the text opens a skill, and a search, a path or a failed load does not", async () => {
		const opens = async (call: Call) => (await play([call])).opened;
		expect(
			await opens({ name: "Skill", input: { skill: "astack:types" } }),
		).toEqual(["types"]);
		expect(await opens({ name: "Read", input: { file_path: FILE } })).toEqual([
			"types",
		]);
		for (const command of [
			`cat ${FILE}`,
			'sed -n 1,80p "$(astack skill-path astack:types)"',
		])
			expect(await opens({ name: "Bash", input: { command } })).toEqual([
				"types",
			]);
		for (const call of [
			{ name: "Glob", input: { pattern: "**/skills/types/SKILL.md" } },
			{ name: "Grep", input: { pattern: "x", path: FILE } },
			{ name: "Bash", input: { command: `ls ${FILE}` } },
			{ name: "Bash", input: { command: "astack skill-path astack:types" } },
			{ name: "Skill", input: { skill: "astack:types" }, failed: true },
			{ name: "Read", input: { file_path: FILE }, failed: true },
			{ name: "Skill", input: { skill: "code-review" } },
		])
			expect([call, await opens(call)]).toEqual([call, []]);
	});

	test("[control:de-late] a skill in the message of the first change is too late, and the last allowed call still counts", async () => {
		const skill = { name: "Skill", input: { skill: "astack:types" } };
		const late = await play([{ name: "Write", input: {} }, skill]);
		expect([late.end, late.opened]).toEqual(["change", []]);
		const last = await play([skill], 1);
		expect([last.end, last.opened]).toEqual(["limit", ["types"]]);
	});

	test("[control:de-config] each run has its own config folder, which goes away, and a run with no token does not start", async () => {
		await play([]);
		const used = (await Bun.file(join(root, "config")).text()).trim();
		expect(used).not.toBe("");
		expect(used).not.toBe(join(root, "mine"));
		expect(existsSync(used)).toBe(false);
		delete process.env.ANTHROPIC_API_KEY;
		const run = play([]);
		await expect(run).rejects.toThrow("ANTHROPIC_API_KEY");
		process.env.ANTHROPIC_API_KEY = "test";
	});

	test("[control:de-path] a relative checkout gives the agent the full path of its plugin", () => {
		const checkout = join(import.meta.dir, "..");
		const { plugin, digest } = versionOf(
			`new=${relative(process.cwd(), checkout) || "."}`,
		);
		expect(plugin).toBe(join(checkout, "marketplace/plugins/astack"));
		expect(digest).toBe(versionOf(`new=${checkout}`).digest);
	});

	test("[control:de-cache] a change of the repo starts the agent again, and the same repo does not", async () => {
		await play([]);
		const folder = repo("original");
		const run = () =>
			runAgent(folder, join(root, "cache"), version, "m", "same", 0, 9);
		const starts = async () =>
			(await Bun.file(join(root, "starts")).text()).length;
		await run();
		const once = await starts();
		await run();
		expect(await starts()).toBe(once);
		writeFileSync(join(folder, "a.txt"), "changed");
		await run();
		expect(await starts()).toBe(once + 2);
	});
});
