export type Upstream = {
	readonly label: string;
	readonly copyright: string;
	readonly repo: string;
	readonly path: string;
	readonly commit: string;
	readonly reviewed?: { readonly commit: string; readonly date: string };
	readonly adoptions?: readonly {
		readonly path: string;
		readonly commit: string;
	}[];
};

export const UPSTREAMS = {
	pstack: {
		label: "pstack",
		copyright: "Copyright (c) 2026 Lauren Tan",
		repo: "https://github.com/cursor/plugins",
		path: "pstack",
		commit: "1e5c90a4b6f249917bd21fe361b3a2a7deb741b8",
		reviewed: {
			commit: "aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb",
			date: "2026-12-29",
		},
		adoptions: [
			{
				path: "pstack/skills/principle-attack-the-premise",
				commit: "e5136d82418d2db3165ea1050d17577cd618cc05",
			},
			{
				path: "pstack/skills/principle-fix-root-causes",
				commit: "e5136d82418d2db3165ea1050d17577cd618cc05",
			},
			{
				path: "pstack/skills/principle-make-operations-idempotent",
				commit: "e5136d82418d2db3165ea1050d17577cd618cc05",
			},
			{
				path: "pstack/skills/principle-test-behavior-not-implementation",
				commit: "e5136d82418d2db3165ea1050d17577cd618cc05",
			},
			{
				path: "pstack/skills/swarm",
				commit: "99743e9c151c8537cbbf1f98bb38f34ef3368453",
			},
			{
				path: "pstack/skills/interrogate",
				commit: "ab1f702ce8e8b6557edb56b09f52cde8bfb83f17",
			},
			{
				path: "pstack/skills/why",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/skills/how",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/skills/reflect",
				commit: "2f87c854fe3e2fcda44ca86b46ede35aad3c46b7",
			},
			{
				path: "pstack/skills/architect",
				commit: "2f87c854fe3e2fcda44ca86b46ede35aad3c46b7",
			},
			{
				path: "pstack/skills/ketchup",
				commit: "16541c6bc1ed6c8d808b2f78a33364003e82b967",
			},
			{
				path: "pstack/skills/maintain-formal-verification-skill",
				commit: "7b353f78f6ec193bdbe48ed8059444eb09b6878e",
			},
			{
				path: "pstack/skills/sharpen",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/agents/comment-sicko.md",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/skills/arena",
				commit: "ab1f702ce8e8b6557edb56b09f52cde8bfb83f17",
			},
			{
				path: "pstack/skills/poteto-mode/playbooks/autopilot-full.md",
				commit: "ab1f702ce8e8b6557edb56b09f52cde8bfb83f17",
			},
			{
				path: "pstack/skills/poteto-mode/playbooks/hillclimb.md",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/skills/poteto-mode/playbooks/investigation.md",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/skills/poteto-mode/playbooks/refactoring.md",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/skills/setup-pstack",
				commit: "bf0c7cd80abdbf7fe47b634978a7d1b4071f71a7",
			},
			{
				path: "pstack/skills/poteto-mode/worker.md",
				commit: "2f87c854fe3e2fcda44ca86b46ede35aad3c46b7",
			},
			{
				path: "pstack/skills/principle-explain-the-number",
				commit: "2f87c854fe3e2fcda44ca86b46ede35aad3c46b7",
			},
			{
				path: "pstack/skills/principle-fix-root-causes",
				commit: "2f87c854fe3e2fcda44ca86b46ede35aad3c46b7",
			},
			{
				path: "pstack/skills/principle-test-behavior-not-implementation",
				commit: "2f87c854fe3e2fcda44ca86b46ede35aad3c46b7",
			},
			{
				path: "pstack/skills/unslop",
				commit: "2f87c854fe3e2fcda44ca86b46ede35aad3c46b7",
			},
			{
				path: "pstack/skills/reframe",
				commit: "9e278fe4d4ecd8bfe98b1b79bf4be662efb338cc",
			},
			{
				path: "pstack/skills/no-prose",
				commit: "aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb",
			},
			{
				path: "pstack/skills/poteto-mode/playbooks/eval.md",
				commit: "aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb",
			},
			{
				path: "pstack/skills/correct",
				commit: "e5136d82418d2db3165ea1050d17577cd618cc05",
			},
			{
				path: "pstack/skills/create-formal-verification-skill",
				commit: "34b1b7c96f09f81a21a6c78f65b7833f7dcb5b24",
			},
			{
				path: "pstack/skills/statechart",
				commit: "eb55343ae3a4756eb49fee9367d1e870992414b4",
			},
		],
	},
	"mattpocock-skills": {
		label: "mattpocock/skills",
		copyright: "Copyright (c) 2026 Matt Pocock",
		repo: "https://github.com/mattpocock/skills",
		path: ".",
		commit: "49dd158d1076134a641b33efb035946536778336",
		reviewed: {
			commit: "688f28b1fffc493a91d0d92f4a41ec1a8a853194",
			date: "2026-12-26",
		},
		adoptions: [
			{
				path: "skills/in-progress/chief-of-staff",
				commit: "419dac71f1dfe95e378bc1009f0b0fad2a3cb6ed",
			},
			{
				path: "skills/engineering/domain-modeling",
				commit: "2b7ab8c9471fad3fca0a9c0c9e1f52153408172b",
			},
			{
				path: "skills/engineering/code-review",
				commit: "665a2d04a818b88e57e5f535f958794134857c25",
			},
			{
				path: "skills/engineering/implement-spec",
				commit: "bc50b96f580a93cca116eb00f8ccba17e9c97ab4",
			},
			{
				path: "skills/engineering/implement",
				commit: "f56ededbf47d58775d2f18985744a6b0b7b06cb9",
			},
			{
				path: "skills/productivity/handoff",
				commit: "4536c43243015826ff5a107fa6379f3f2419ae6c",
			},
			{
				path: "skills/productivity/grilling",
				commit: "1fffdf0c54d934d4cde43044cdf7477ec5284dfd",
			},
			{
				path: "skills/engineering/tdd",
				commit: "5bcbabacf49c8158152a05ce361e0b5b846dd888",
			},
			{
				path: "skills/engineering/wayfinder",
				commit: "61703f8f71d668e40369940cc95e0d758d02e67b",
			},
			{
				path: "skills/engineering/setup-matt-pocock-skills",
				commit: "6634aff3416b6cd9cc6ac825ab68349096ff35eb",
			},
			{
				path: "skills/engineering/domain-modeling",
				commit: "9ea1c1c10c8cb59cb34d2f9f3c9f20199c144280",
			},
		],
	},
	"cursor-team-kit": {
		label: "cursor-team-kit",
		copyright: "Copyright (c) 2026 Cursor",
		repo: "https://github.com/cursor/plugins",
		path: "cursor-team-kit",
		commit: "1e5c90a4b6f249917bd21fe361b3a2a7deb741b8",
	},
	tstack: {
		label: "tstack",
		copyright: "Copyright (c) 2026 Theo Browne",
		repo: "https://github.com/t3dotgg/tstack",
		path: ".",
		commit: "11e37a74d0a6868c121cd0910ab2b3bd9873b92a",
		reviewed: {
			commit: "b4260d887cf22bd26617cdf86847138577d46414",
			date: "2026-12-26",
		},
		adoptions: [
			{
				path: "skills/catch-up",
				commit: "2b470e969b7a34a56a1c602d30539fcecba0efa5",
			},
			{
				path: "skills/council",
				commit: "b4260d887cf22bd26617cdf86847138577d46414",
			},
			{
				path: "skills/sol-loop",
				commit: "b4260d887cf22bd26617cdf86847138577d46414",
			},
			{
				path: "skills/full-stop",
				commit: "1b7c50ecfdd85154180fa0282a75a7f635ea451e",
			},
			{
				path: "skills/leaving-pr-comments",
				commit: "680a65b151827c0844366a1aa03ef419d977dacf",
			},
			{
				path: "skills/babysit-pr",
				commit: "b4260d887cf22bd26617cdf86847138577d46414",
			},
			{
				path: "skills/sol-loop",
				commit: "1a1d7b076a633d31a33b2f3b984b7f9a9351246d",
			},
			{
				path: "skills/full-send",
				commit: "1a1d7b076a633d31a33b2f3b984b7f9a9351246d",
			},
		],
	},
} as const satisfies Readonly<Record<string, Upstream>>;

export type UpstreamName = keyof typeof UPSTREAMS;

function isUpstreamName(name: string): name is UpstreamName {
	return Object.hasOwn(UPSTREAMS, name);
}

export const UPSTREAM_NAMES: readonly UpstreamName[] =
	Object.keys(UPSTREAMS).filter(isUpstreamName);

export const MIT_PERMISSION = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

export function upstreamLicense(name: UpstreamName): string {
	return `MIT License\n\n${UPSTREAMS[name].copyright}\n\n${MIT_PERMISSION}`;
}

export function upstreamOrigin(name: UpstreamName): string {
	const { repo, path, commit, adoptions = [] }: Upstream = UPSTREAMS[name];
	const place = path === "." ? "" : `, path ${path}`;
	const paths = [...new Set(adoptions.map((item) => item.path))];
	const adopted = paths
		.map((adoptedPath) => {
			const commits = adoptions
				.filter((item) => item.path === adoptedPath)
				.map((item) => item.commit);
			const noun = commits.length === 1 ? "commit" : "commits";
			return `, adopted ${adoptedPath} from ${noun} ${commits.join(" and ")}`;
		})
		.join("");
	return `${repo}${place}, commit ${commit}${adopted}`;
}

export const SKILL_ORIGINS: ReadonlyMap<string, readonly UpstreamName[]> =
	new Map([
		["arena", ["pstack"]],
		["catch-up", ["tstack"]],
		["code-review", ["mattpocock-skills"]],
		["codebase-design", ["mattpocock-skills", "pstack"]],
		["coding-rules", ["pstack", "mattpocock-skills"]],
		["control-ui", ["cursor-team-kit"]],
		["council", ["tstack"]],
		["deslop", ["cursor-team-kit"]],
		["diagnosing-bugs", ["mattpocock-skills"]],
		["domain-modeling", ["mattpocock-skills"]],
		["full-send", ["tstack"]],
		["full-stop", ["tstack"]],
		["grilling", ["mattpocock-skills"]],
		["how", ["pstack"]],
		["leaving-pr-comments", ["tstack"]],
		["mode", ["pstack", "tstack", "mattpocock-skills"]],
		["no-comments", ["pstack"]],
		["plan", ["mattpocock-skills", "pstack"]],
		["pr-review-hardening", ["pstack"]],
		["principles", ["pstack"]],
		["setup", ["mattpocock-skills", "pstack"]],
		["sol-loop", ["tstack"]],
		["tdd", ["mattpocock-skills"]],
		["types", ["pstack"]],
		["why", ["pstack"]],
		["write-docs", ["mattpocock-skills", "pstack", "tstack"]],
		["write-ticket", ["mattpocock-skills", "pstack"]],
	]);

export const AGENT_ORIGINS: Readonly<Record<string, readonly UpstreamName[]>> =
	{
		"marketplace/plugins/astack/agents/comment-judge.md": ["pstack"],
		"marketplace/plugins/astack/agents/delegate.md": ["pstack"],
	};

export const PATH_ORIGINS: Readonly<Record<string, readonly UpstreamName[]>> = {
	"rules/coding.md": ["pstack"],
	"rules/comments.md": ["pstack"],
	"src/astack/plan": ["pstack"],
	"src/astack/watch-pr": ["pstack"],
};

export const STATIC_NOTICE: readonly string[] = [
	`The PR evidence guidance in skills/write-docs is adapted from
skills/engineering/pr/SKILL.md of mattpocock/skills, which credits the show-me
skill by Dex Horthy (Humanlayer).`,
	"ASD-STE100 Simplified Technical English:",
	`astack examines prose with STE rules based on ASD-STE100. astack is not
affiliated with or endorsed by ASD. ASD owns the copyright of the standard.
"ASD-STE100" and "Simplified Technical English" are EU trade mark
No. 017966390.`,
	`astack ships no text from the standard: no dictionary entries, no
definitions, no examples and no word list taken from the dictionary. The
word list of astack (src/astack/ste/words.ts in the astack source repo,
bundled into bin/astack.js) is its own work. Each entry names its basis:
a public statement about STE, the agreement of two public checkers, or a
house rule. astack wrote each example sentence in it. astack never says
that a text is compliant with, or certified to, ASD-STE100.`,
	`The astack build examines astack's own skill, rule, README and doc text
with the STE deny rules, and fails on a finding. It does not examine
third-party text, and astack does not rewrite it. That is the pstack and
flow plugins, and the four sections of the comments rule that quote
pstack's Comment Sicko verbatim.`,
];
