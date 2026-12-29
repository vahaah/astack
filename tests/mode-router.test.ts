import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	measure,
	scenarios,
	workingTree,
} from "../scripts/skill-load-report.ts";
import { rowFor } from "./supervision-text.test.ts";

const ROOT = join(import.meta.dir, "..");
const MODE = "marketplace/plugins/astack/skills/mode";
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const flat = (text: string) => text.replace(/\s+/g, " ");

function tableRows(text: string, heading: string): readonly string[] {
	const start = text.indexOf(`\n## ${heading}\n`);
	if (start === -1) return [];
	const end = text.indexOf("\n## ", start + 1);
	const body = text.slice(start, end === -1 ? undefined : end);
	return body
		.split("\n")
		.filter((line) => line.startsWith("| "))
		.slice(1);
}

function ownerWords(row: string): readonly string[] {
	const cell = (row.split("|")[1] ?? "").trim();
	return cell
		.split(",")
		.map((item) =>
			item
				.trim()
				.replace(/^["'`]+|["'`]+$/g, "")
				.toLowerCase(),
		)
		.filter((item) => item !== "");
}

function heldByCard(cardText: string, routesText: string): readonly string[] {
	const cardItems = tableRows(cardText, "Open the skill before the work").map(
		ownerWords,
	);
	return tableRows(routesText, "Route table")
		.filter((row) => {
			const items = ownerWords(row);
			return (
				items.length > 0 &&
				cardItems.some((cardRow) =>
					items.every((item) => cardRow.includes(item)),
				)
			);
		})
		.map((row) => (row.split("|")[1] ?? "").trim());
}

const NO_ROW = ["coding-guide"];

function unmappedSkills(
	cardText: string,
	skills: ReadonlyMap<string, string>,
): readonly string[] {
	return [...skills]
		.filter(([, text]) => !text.includes("\ndisable-model-invocation: true\n"))
		.flatMap(([name, text]) => [
			...(NO_ROW.includes(name) || cardText.includes(`\`astack:${name}\``)
				? []
				: [`${name}: no row in the card`]),
			...(/\ndescription: '?Read (?:before|when|first|for) /.test(text)
				? []
				: [`${name}: the description does not say when to read it`]),
		]);
}

function fallbackModePlaybooks(routesText: string): readonly string[] {
	return tableRows(routesText, "Fallbacks")
		.map((row) => (row.split("|")[1] ?? "").trim())
		.filter((cell) => /playbook\b/i.test(cell));
}

export type RuleHome =
	| { readonly phrase: string; readonly home: string }
	| { readonly phrase: string; readonly cut: string };

const RULE_HOMES: readonly RuleHome[] = [
	{
		phrase: "Use the host plan mode",
		home: `${MODE}/references/card.md`,
	},
	{
		phrase: "Keep execution and delegation decisions separate",
		home: "marketplace/plugins/astack/skills/plan/SKILL.md",
	},
	{
		phrase: "Write the file only when the task permits it",
		home: "marketplace/plugins/astack/skills/plan/SKILL.md",
	},
	{
		phrase: "Continue the next step in scope",
		home: `${MODE}/SKILL.md`,
	},
	{
		phrase:
			"Use [ChangeProof](references/change-proof.md) only when the user or repo requires it",
		home: `${MODE}/SKILL.md`,
	},
	{
		phrase: "Use STE only on request or under repo rules",
		home: `${MODE}/SKILL.md`,
	},
	{
		phrase: "Protect private data and unrelated changes",
		home: `${MODE}/references/card.md`,
	},
	{
		phrase: "Use only the parts of a playbook that fit the task",
		home: `${MODE}/SKILL.md`,
	},
	{
		phrase: "Without astack fallback lines in Triggers",
		cut: "astack-only triggers omit without-astack fallback clauses",
	},
	{
		phrase: "Review directly unless the task calls for an independent judge",
		home: "marketplace/plugins/astack/skills/no-comments/SKILL.md",
	},
	{
		phrase:
			'Use `triage` for "comments", "check github comments", and "fix CI"',
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Classify each open thread: Fix (true and in scope)",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Resolve each handled thread:",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "follow the managed-file rule in `references/fix.md`",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "The plan, the tracker and git hold the state",
		home: `${MODE}/references/resume.md`,
	},
	{
		phrase: "One grill round at most",
		cut: "The user chooses whether to run a planning interview.",
	},
	{
		phrase: "Keep the steps together in one run",
		cut: "plan SKILL.md gives the quick tier one session",
	},
	{
		phrase: "Reproduce the failure before a fix",
		home: `${MODE}/references/card.md`,
	},
	{
		phrase: "Read a tester report critically before you accept its scope",
		home: `${MODE}/playbooks/bug-fix.md`,
	},
	{
		phrase: "Use one reviewer per requested role",
		home: "marketplace/plugins/astack/skills/council/SKILL.md",
	},
	{
		phrase: "Keep fixes within scope",
		home: "marketplace/plugins/astack/skills/sol-loop/SKILL.md",
	},
	{
		phrase: "shows a concrete failure that the PR introduces",
		home: "marketplace/plugins/astack/skills/pr-review-hardening/references/review.md",
	},
	{
		phrase: "Check the actual base branch policy and the current head",
		home: "marketplace/plugins/astack/skills/full-send/SKILL.md",
	},
	{
		phrase: "Walk the journey as a real persona",
		cut: "the card already asks for a persona walk and a measure first",
	},
	{
		phrase: 'Give this prompt for "pause" and "prompt for next session"',
		home: `${MODE}/references/resume.md`,
	},
	{
		phrase: "The script reads paths from `git worktree list`",
		home: `${MODE}/playbooks/worktree-cleanup.md`,
	},
	{
		phrase: "Bug fix playbook fallback",
		cut: "a mode playbook cannot be missing when mode loads",
	},
	{
		phrase: "Babysit playbook fallback",
		cut: "a mode playbook cannot be missing when mode loads",
	},
	{
		phrase: "Shipping playbook fallback",
		cut: "a mode playbook cannot be missing when mode loads",
	},
	{
		phrase: "Pause safely playbook fallback",
		cut: "a mode playbook cannot be missing when mode loads",
	},
	{
		phrase: "Orchestrate playbook fallback",
		cut: "a mode playbook cannot be missing when mode loads",
	},
	{
		phrase: "Only the session that owns the PR watches it",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "A wake gives news, not a merge decision.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Stop the watcher before you hand off or ask the owner a",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "`astack watch-pr` accepts a PR that is behind its base.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "All watchers of a GitHub account share one GraphQL limit.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Act only on checks and comments that are newer than the last",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Treat CodeRabbit as advisory.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Attach a screenshot or a video when it proves a claim.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Prefer a fix that removes or narrows code.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "Ask the owner whether the PR can grow, with the counts.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: "When another PR makes this PR obsolete, stop the watcher.",
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase: '"watch this PR", "monitor this PR"',
		home: `${MODE}/playbooks/babysit.md`,
	},
	{
		phrase:
			"Examine the title, the body, each quote and each attachment for secrets",
		home: `${MODE}/references/create-pr.md`,
	},
	{
		phrase: "Follow the requested draft or ready state.",
		home: `${MODE}/references/create-pr.md`,
	},
	{
		phrase: "## The GraphQL limit",
		home: `${MODE}/references/create-pr.md`,
	},
	{
		phrase: "Post a PR comment only when the request of the owner needs",
		home: `${MODE}/references/create-pr.md`,
	},
	{
		phrase: '"file a PR" and "open a PR"',
		home: `${MODE}/references/create-pr.md`,
	},
	{
		phrase: "Update a tracker only when the task includes that action.",
		home: `${MODE}/references/create-pr.md`,
	},
	{
		phrase: "8. Examine the title, the body, each quote and each attachment",
		home: `${MODE}/references/create-pr.md`,
	},
	{
		phrase: "In the title, say why the change matters and name a benefit",
		home: "marketplace/plugins/astack/skills/write-docs/SKILL.md",
	},
	{
		phrase: "Start with the problem in the words of the owner's request, then",
		home: "marketplace/plugins/astack/skills/write-docs/SKILL.md",
	},
	{
		phrase: "Keep only the attribution line of the harness.",
		home: "marketplace/plugins/astack/skills/write-docs/SKILL.md",
	},
	{
		phrase: "#### Take over the work of another person",
		home: `${MODE}/playbooks/session-pickup.md`,
	},
	{
		phrase: "For a requested replacement, open a replacement PR.",
		home: `${MODE}/playbooks/session-pickup.md`,
	},
	{
		phrase:
			"Change, close or merge the original PR only with the permission of",
		home: `${MODE}/playbooks/session-pickup.md`,
	},
	{
		phrase:
			"When the duplicate-pr hook denies `gh pr create`, stop for the owner.",
		home: `${MODE}/playbooks/session-pickup.md`,
	},
	{
		phrase:
			"Add a `Co-authored-by:` trailer only for an identity that `git log` shows.",
		home: `${MODE}/playbooks/session-pickup.md`,
	},
	{
		phrase: "An attribution of a model does not replace the credit of a",
		home: `${MODE}/playbooks/session-pickup.md`,
	},
	{
		phrase: '"Modernize a named PR" below is the one exception.',
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "The request in this turn must name the PR.",
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "Run `git worktree add --detach <dir>` outside this checkout.",
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "A PR is not current only because git reports no conflict.",
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "Never close the PR without the permission of the owner.",
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "git range-diff <BASE_SHA>..<HEAD_SHA> origin/<baseRefName>..HEAD",
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "git push --force-with-lease=refs/heads/<headRefName>:<HEAD_SHA>",
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "Use this part when the owner asks to modernize or rebase a",
		home: `${MODE}/references/refresh.md`,
	},
	{
		phrase: "The head check lines of The head of the PR",
		cut: 'babysit.md already holds the exact ADR 0025 head line and failure line in "PR head checks"',
	},
	{
		phrase: "Never write your own poll loop or a second watcher",
		cut: 'babysit.md step 6 holds "Never add a second sleep loop" and the new section says one watcher',
	},
	{
		phrase: "Start the watcher again after each push and each verdict",
		cut: 'babysit.md step 6 holds "Rearm after each push wave and each verdict you act on". Only the resume clause moved',
	},
	{
		phrase:
			"Examine each bot finding against the source with review-bot-triage, fix real findings",
		cut: "babysit.md steps 7 and 8 hold them",
	},
	{
		phrase: "Post each comment through leaving-pr-comments",
		cut: "babysit.md step 8 holds it",
	},
	{
		phrase:
			"Merge only on an explicit owner request through Shipping, never rebase or",
		cut: "babysit.md steps 4 and 9 hold them",
	},
	{
		phrase: "Follow the repo title form, read merged PRs and the git log",
		cut: "write-docs holds the commitlint and repo commit rule and applies the subject rules to PR titles",
	},
	{
		phrase: "Weak and strong body example",
		cut: "The title example stays in write-docs. The body rule stays as one sentence. The example cost words with no new rule",
	},
	{
		phrase: "Continue with a babysit when the owner also asked for one",
		cut: "create-pr.md Babysit section holds the start rule for a babysit pass",
	},
	{
		phrase:
			"Read the transcript or remote session of another agent, map the hand-off",
		cut: "session-pickup steps 1 to 3 and resume.md Read the state step 4 hold them",
	},
	{
		phrase:
			"Never overwrite unrelated work, simplify but keep each behavior, add no unrelated",
		cut: 'The coding-rules scope fence and resume.md step 4 hold them. The section keeps "Change only what the goal needs"',
	},
	{
		phrase: "Use modernize steps 1 to 4 only read-only on the original PR,",
		cut: "The section says never force-push the original branch, and the Modernize part says a takeover request is not a modernize request",
	},
	{
		phrase: "Run gates and astack check proof as coding-guide steps 3 to 5",
		cut: "create-pr.md steps 2 and 3 and the card Proof rule hold them",
	},
	{
		phrase:
			"Separate observed facts from judgment, name each unexamined claim, past work is",
		cut: 'The card Proof rule holds the fact rule. The section keeps "Age alone is not evidence"',
	},
	{
		phrase:
			"Keep a real failure apart from an old failure and an infrastructure",
		cut: "babysit.md step 7 holds the CI failure classes",
	},
	{
		phrase:
			"Rule 20 local rebase of an unpushed branch, and the range-diff check",
		cut: "The plan exit says catch-up holds no rebase step. catch-up updates every branch with the refresh.md merge",
	},
	{
		phrase:
			"Use this playbook also for a large migration, for unattended work and",
		home: `${MODE}/playbooks/autonomous-run.md`,
	},
	{
		phrase: "A request to try harder is not a predicate.",
		home: `${MODE}/playbooks/autonomous-run.md`,
	},
	{
		phrase: "Design the phases before a long run.",
		home: `${MODE}/playbooks/autonomous-run.md`,
	},
	{
		phrase: "`INCONCLUSIVE` is not a pass.",
		home: `${MODE}/playbooks/autonomous-run.md`,
	},
	{
		phrase:
			"Report the final predicate state, the proof level and the trail path.",
		home: `${MODE}/playbooks/autonomous-run.md`,
	},
	{
		phrase: "| `evidence` | Pointers only, such as a commit SHA, PR number,",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase:
			"Run the script at the path that `astack skill-path astack:mode scripts/log.sh` prints",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "When the log already has rows, give your first row the phase",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "When a `start` row of another run follows your last row,",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "or at the first row when this run created the log.",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "Audit each stretch of this run.",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "Never edit or remove a row.",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "Before the final report, compare the rows of this run with its",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "For a requested review, share the scoped trail and evidence.",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: "Keep private session history out of the brief.",
		home: `${MODE}/references/decision-trail.md`,
	},
	{
		phrase: 'Use this playbook only when the user says "reflect".',
		home: `${MODE}/playbooks/reflect.md`,
	},
	{
		phrase: "Examine the environment in these 7 categories.",
		home: `${MODE}/playbooks/reflect.md`,
	},
	{
		phrase: "With no source checkout, the edit goes to Backlog.",
		home: `${MODE}/playbooks/reflect.md`,
	},
	{
		phrase: "A source checkout is a git work tree that tracks the skill,",
		home: `${MODE}/playbooks/reflect.md`,
	},
	{
		phrase: "Never open a PR or push.",
		home: `${MODE}/playbooks/reflect.md`,
	},
	{
		phrase: "Restate the goals of the user and the problem to solve in",
		home: "marketplace/plugins/astack/skills/plan/references/sharpen.md",
	},
	{
		phrase: 'Use this before the work starts, at plan S0, and for "sharpen"',
		home: "marketplace/plugins/astack/skills/plan/references/sharpen.md",
	},
	{
		phrase: "Keep one independent check that the result is correct.",
		home: "marketplace/plugins/astack/skills/plan/references/sharpen.md",
	},
	{
		phrase: "Never return only a rewritten prompt.",
		home: "marketplace/plugins/astack/skills/plan/references/sharpen.md",
	},
	{
		phrase: "Leave each owner decision open for the owner.",
		home: "marketplace/plugins/astack/skills/plan/references/sharpen.md",
	},
	{
		phrase: 'For "in your own words", run only step 1. Then stop',
		home: "marketplace/plugins/astack/skills/plan/references/sharpen.md",
	},
	{
		phrase: "run only step 1. Restate the goal and the problem, then stop",
		home: `${MODE}/references/routes.md`,
	},
	{
		phrase: "## Performance checklist",
		home: "marketplace/plugins/astack/skills/principles/references/explain-the-number.md",
	},
	{
		phrase: "A choice between options always needs the full list.",
		home: "marketplace/plugins/astack/skills/principles/references/explain-the-number.md",
	},
	{
		phrase:
			"Start the report with `faster`, `slower`, `no measurable difference` or `inconclusive`.",
		home: "marketplace/plugins/astack/skills/principles/references/explain-the-number.md",
	},
	{
		phrase:
			"Apply this checklist to the baseline before the Perf issue playbook plans",
		home: "marketplace/plugins/astack/skills/principles/references/explain-the-number.md",
	},
	{
		phrase: 'Use this section for "recall", "what did we do before" and a',
		home: "marketplace/plugins/astack/skills/why/SKILL.md",
	},
	{
		phrase: '"Recent" means the last 7 days.',
		home: "marketplace/plugins/astack/skills/why/SKILL.md",
	},
	{
		phrase: "Use native history tools for the requested workspace.",
		home: "marketplace/plugins/astack/skills/why/SKILL.md",
	},
	{
		phrase:
			"The tags are `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified,",
		home: "marketplace/plugins/astack/skills/why/SKILL.md",
	},
	{
		phrase:
			"Phase A starts with /astack:plan and Phase C experiment loop (hypothesis, smallest",
		cut: "autonomous-run steps 1, 4 and 6 already hold the loop, and mode routes planning-shaped work to /astack:plan",
	},
	{
		phrase: "for a hard-to-reverse design, read architect and run arena",
		cut: "architect folds in lane c. The home names the Exhaust the Design Space principle in its place",
	},
	{
		phrase:
			"Phase E turns recurring corrections into checks (encode-lessons-in-structure)",
		cut: "autonomous-run step 5 and the mode principle index already hold it",
	},
	{
		phrase: "the four-row TSV example and decision-log-template.tsv",
		cut: "the column table and log.sh write the same header. astack plan trail writes the same columns",
	},
	{
		phrase: "GitHub renders a committed TSV as a table",
		cut: "it changes no decision",
	},
	{
		phrase: "Follow step 4 of Create PR for the PR body",
		cut: "create-pr.md changes in lane a. The one-primary-number rule stays",
	},
	{
		phrase: "the limiter, run count and spread lines",
		cut: "explain-the-number already held them, so one copy stays",
	},
	{
		phrase:
			"the transcript JSON record format and the durable-skill route to the authoring",
		cut: "a reader finds the format from the file, and reflect.md now routes new skills",
	},
	{
		phrase: "the Restart bugs section",
		cut: "pstack e5136d8 cut it. One line about stale persistent state stays in Procedure",
	},
	{
		phrase: "the matcher list and the Fix paragraph",
		cut: "the shape table of astack:coding-rules holds them, and the principle now points there",
	},
	{
		phrase:
			"convergent startup, content-equivalence cleanup and idempotent scheduling bullets",
		cut: "pstack e5136d8 and 2f87c85 replaced them with the derive-from-state reasoning, which covers each case",
	},
	{
		phrase:
			"Trace each system that the change touches yourself. A list of files",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase:
			"Write the caller usage first. Then sketch two shapes with different structures.",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase:
			"Screen each shape against [design-red-flags.md](design-red-flags.md).",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase: "Pick the shape where each piece of state has one owner and",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase: "Use the host model unless the user specifies another.",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase:
			"implement the chosen sketch. Report each deviation from the sketch.",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase: "When the same workaround repeats, redesign from step 1.",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase: "The rationale names the rejected shape and the reason.",
		home: "marketplace/plugins/astack/skills/codebase-design/references/architect.md",
	},
	{
		phrase: "## Hand-synced list",
		home: "marketplace/plugins/astack/skills/codebase-design/references/design-red-flags.md",
	},
	{
		phrase: 'Also for "architect this" and "design this".',
		home: "marketplace/plugins/astack/skills/codebase-design/SKILL.md",
	},
	{
		phrase: "Stop before implementation.",
		home: "marketplace/plugins/astack/skills/plan/references/stages.md",
	},
	{
		phrase: "Work directly with the repo tools.",
		home: "marketplace/plugins/astack/skills/plan/references/stages.md",
	},
	{
		phrase: "Compare designs on the same criteria.",
		home: "marketplace/plugins/astack/skills/plan/references/routing.md",
	},
	{
		phrase: "Compare relevant alternatives.",
		home: "marketplace/plugins/astack/skills/plan/SKILL.md",
	},
	{
		phrase: "## Coverage and race",
		home: "marketplace/plugins/astack/skills/arena/SKILL.md",
	},
	{
		phrase: "It skips the same-prompt contract, the rubric, Phases C to F",
		home: "marketplace/plugins/astack/skills/arena/SKILL.md",
	},
	{
		phrase: "It uses Phase A steps 3 and 4 and Phase B,",
		home: "marketplace/plugins/astack/skills/arena/SKILL.md",
	},
	{
		phrase:
			'Also use for \\"swarm this\\", parallel coverage, races and gauntlets.',
		home: "marketplace/plugins/astack/skills/arena/SKILL.md",
	},
	{
		phrase:
			"Give the worktree path and branch of each worker that left changes.",
		home: "marketplace/plugins/astack/skills/arena/SKILL.md",
	},
	{
		phrase:
			"When the `invoke` of an existing entry names the old `interrogate` skill,",
		home: "marketplace/plugins/astack/skills/pr-review-hardening/references/profile.md",
	},
	{
		phrase: "This is an optional reviewer of the review step.",
		home: "marketplace/plugins/astack/skills/pr-review-hardening/references/interrogate.md",
	},
	{
		phrase: "Use it for an explicit ask to interrogate code, or to run",
		home: "marketplace/plugins/astack/skills/pr-review-hardening/references/interrogate.md",
	},
	{
		phrase:
			"Read it through `astack skill-path astack:pr-review-hardening references/interrogate.md`.",
		home: "marketplace/plugins/astack/skills/pr-review-hardening/references/review.md",
	},
	{
		phrase: "Claude Code loads it in every session.",
		home: "marketplace/plugins/astack/skills/setup/references/models.md",
	},
	{
		phrase:
			"For `/astack:setup models`, a model choice or a budget change, follow [references/models.md](references/models.md)",
		home: "marketplace/plugins/astack/skills/setup/SKILL.md",
	},
	{
		phrase: "Drive an interactive CLI or TUI through a repeatable session.",
		home: "marketplace/plugins/astack/skills/control-ui/references/cli.md",
	},
	{
		phrase:
			"For an interactive CLI or TUI, read [references/cli.md](references/cli.md) and no other tool",
		home: "marketplace/plugins/astack/skills/control-ui/SKILL.md",
	},
	{
		phrase: "The full one-page rationale template",
		cut: "No live caller reads it. The upstream short shape (2f87c85) deleted it. One line about the rejected shape stays in architect.md.",
	},
	{
		phrase: "The arena runner prompt for design sketches",
		cut: "No caller outside architect read it. The upstream short shape deleted it. Arena gives each runner the task as its own prompt.",
	},
	{
		phrase: "Opt-in sign-off checkpoint and spec-review pointer",
		cut: "plan owns the spec review and the owner checkpoints. The upstream short shape dropped the phase.",
	},
	{
		phrase: "Shallow module and pass-through method flags",
		cut: "codebase-design/SKILL.md already holds deep vs shallow, the deletion test and the pass-through.",
	},
	{
		phrase: "Keep a compact results table (repeated in Phase D)",
		cut: "Upstream 99743e9 and 2f87c85 removed the duplicate. One table line stays in step 7.",
	},
	{
		phrase:
			"Alias handling, external arm, one-message spawn with run_in_background, worktree isolation, N-1 dropout",
		cut: "arena Phase A step 3 and Phase B already hold each rule.",
	},
	{
		phrase: "disable-model-invocation entry point",
		cut: "The file is now a reference that hardening reads by path.",
	},
	{
		phrase:
			"When-to-use list, use the current repo scripts and do not copy paths",
		cut: "The cli.md intro sentence and control-ui SKILL.md (find selectors, ports and script paths in the current repo) already hold them.",
	},
	{
		phrase: "Name the CLI driver skill as a verification driver",
		cut: "control-cli is gone. control-ui now covers terminal UIs, so step 7 names control-ui only.",
	},
	{
		phrase: "Follow the how skill on a claim about behavior",
		cut: "Upstream bf0c7cd: trace the symbol or call yourself. The why step stays.",
	},
	{
		phrase: "copy its steps into the task list. Keep skipped steps with skip:",
		cut: "Duplicate. The Playbooks section of the same file keeps the sentence.",
	},
	{
		phrase:
			"Nontrivial change, architecture call or are we sure?: read astack:how.",
		cut: "pstack bf0c7cd stops routing to how. The playbooks trace the code themselves. how stays a skill for its other routes.",
	},
	{
		phrase: "Step 4 runs one full swarm. Run another full swarm only for",
		cut: "Duplicate. Step 4 holds the same rule with its three cases.",
	},
];

function ruleHomeProblems(rows: readonly RuleHome[]): readonly string[] {
	return rows.flatMap((row) => {
		const words = row.phrase.trim().split(/\s+/).filter(Boolean).length;
		if (words < 3 || words > 12)
			return [`phrase "${row.phrase}" has ${words} words`];
		if ("cut" in row)
			return row.cut.trim() === "" ? [`cut "${row.phrase}" has no reason`] : [];
		const text = flat(read(row.home));
		return text.includes(row.phrase)
			? []
			: [`${row.home} lacks "${row.phrase}"`];
	});
}

describe("mode router routes and rule homes", () => {
	test("[control:mr-routes-add] each route row adds an owner word that no card row holds, and Fallbacks name no mode playbook", () => {
		const card = read(`${MODE}/references/card.md`);
		const routes = read(`${MODE}/references/routes.md`);
		expect(heldByCard(card, routes)).toEqual([]);
		expect(fallbackModePlaybooks(routes)).toEqual([]);
		expect(rowFor(routes, "what waits on me")).toContain("where are we");
		const withPlan = routes.replace(
			"| Owner words | Route |\n|---|---|\n",
			"| Owner words | Route |\n|---|---|\n| `/plan` | Plan mode |\n",
		);
		expect(heldByCard(card, withPlan)).toEqual(["`/plan`"]);
	});

	test("[control:mr-card-map] the card maps work to each skill that an agent may open, and each description says when to read it", () => {
		const folder = "marketplace/plugins/astack/skills";
		const skills = new Map(
			readdirSync(join(ROOT, folder))
				.filter((name) => existsSync(join(ROOT, folder, name, "SKILL.md")))
				.map((name) => [name, read(`${folder}/${name}/SKILL.md`)]),
		);
		const card = read(`${MODE}/references/card.md`);
		expect(unmappedSkills(card, skills)).toEqual([]);
		expect(
			unmappedSkills(card.replaceAll("`astack:types`", ""), skills),
		).toEqual(["types: no row in the card"]);
		expect(
			unmappedSkills(
				card,
				new Map([
					["tdd", "---\nname: tdd\ndescription: Develop test first.\n---\n"],
					["arena", "---\nname: arena\ndisable-model-invocation: true\n---\n"],
				]),
			),
		).toEqual(["tdd: the description does not say when to read it"]);
	});

	test("[control:mr-no-lost-rule] each sentence of a deleted file or row keeps a home phrase or a cut reason", () => {
		expect(ruleHomeProblems(RULE_HOMES)).toEqual([]);
		expect(
			ruleHomeProblems([
				{
					phrase: "a phrase no file holds",
					home: `${MODE}/references/card.md`,
				},
				{ phrase: "a cut with no reason", cut: "" },
			]),
		).toEqual([
			`${MODE}/references/card.md lacks "a phrase no file holds"`,
			'cut "a cut with no reason" has no reason',
		]);
	});

	test("[control:mr-worker-rule] worker.md stays at or under 300 words with the task scope and conditional checks in rule 1, and delegate.md reads only SKILL.md and worker.md", () => {
		const workerProblems = (text: string): readonly string[] => {
			const words = text.trim().split(/\s+/).filter(Boolean).length;
			const problems: string[] = [];
			if (words > 300) problems.push(`worker.md has ${words} words (> 300)`);
			const rule1 =
				/(?:^|\n)1\.\s+([\s\S]*?)(?=\n2\.\s|\n## |$)/.exec(text)?.[1] ?? "";
			const flatRule1 = flat(rule1);
			for (const [label, pattern] of [
				[
					"task scope",
					/user and repo instructions, host permissions and assigned scope/i,
				],
				["money", /money/i],
				["legal sign-off", /legal sign-off/i],
				["native tools", /native tools/i],
				[
					"configured checks",
					/ChangeProof or STE only when the user or repo requires it/,
				],
			] as const)
				if (!pattern.test(flatRule1)) problems.push(`rule 1 lacks ${label}`);
			return problems;
		};
		const workerPath = `${MODE}/references/worker.md`;
		expect(existsSync(join(ROOT, workerPath))).toBe(true);
		const worker = read(workerPath);
		expect(workerProblems(worker)).toEqual([]);
		expect(workerProblems(worker.replace(/only when/gi, "whenever"))).toContain(
			"rule 1 lacks configured checks",
		);

		const delegate = read("marketplace/plugins/astack/agents/delegate.md");
		expect(delegate).toContain("SKILL.md");
		expect(delegate).toContain("worker.md");
		const otherModeFiles = [
			...delegate.matchAll(
				/\b(?:references|playbooks)\/[a-z0-9-]+\.md\b|\b(?:non-negotiables|autonomy|subagents|paths-and-wakeups|writing-the-reply|delegation|playbooks|routes|card|comments-triage|resume|refresh|create-pr)\.md\b/g,
			),
		]
			.map((match) => match[0])
			.filter(
				(name) =>
					name !== "references/worker.md" &&
					name !== "references/proof-contract.md",
			);
		expect(otherModeFiles).toEqual([]);

		const subagents = read(`${MODE}/references/subagents.md`);
		expect(subagents).toContain("worker.md");
		expect(rowFor(subagents, "Prompt")).toMatch(/mode folder/i);
	});

	test("[control:mr-delegate-set] the delegate scenario lists SKILL.md and worker.md at or under 2,000 words, and SKILL.md stays at or under 1,700", () => {
		const list = scenarios("", () => undefined);
		const delegate = list.find(
			(scenario) => scenario.name === "mode delegate or unclear role",
		);
		expect(delegate?.after).toEqual([
			`${MODE}/SKILL.md`,
			`${MODE}/references/worker.md`,
		]);
		const skillWords = measure(read(`${MODE}/SKILL.md`)).words;
		const workerWords = measure(read(`${MODE}/references/worker.md`)).words;
		expect(skillWords).toBeLessThanOrEqual(1700);
		expect(skillWords + workerWords).toBeLessThanOrEqual(2000);
		const current = workingTree(ROOT);
		expect(delegate?.after.every((path) => current(path) !== undefined)).toBe(
			true,
		);
	});

	test("[control:mr-principle-index] mode SKILL.md lists each of the 24 principle references once, and principles SKILL.md lists none", () => {
		const names = readdirSync(
			join(ROOT, "marketplace/plugins/astack/skills/principles/references"),
		)
			.filter((name) => name.endsWith(".md"))
			.map((name) => name.slice(0, -3))
			.sort();
		expect(names.length).toBe(24);
		const modeSkill = read(`${MODE}/SKILL.md`);
		const principlesSkill = read(
			"marketplace/plugins/astack/skills/principles/SKILL.md",
		);
		const missing = names.filter(
			(name) => modeSkill.split(`\`${name}\``).length - 1 !== 1,
		);
		expect(missing).toEqual([]);
		const leaked = names.filter((name) => principlesSkill.includes(name));
		expect(leaked).toEqual([]);
	});

	test("[control:mr-no-stale-name] no tracked Markdown or JSON outside adr, plans, upstream and dist names a deleted mode file or part", () => {
		const STALE =
			/\b(?:non-negotiables|autonomy|writing-the-reply|delegation|playbooks|comments-triage)\.md\b|\bNon-negotiables\b|\bWriting the reply\b/;
		const findStale = (
			entries: readonly (readonly [path: string, text: string])[],
		): readonly string[] =>
			entries.filter(([, text]) => STALE.test(text)).map(([path]) => path);
		const listed = spawnSync("git", ["ls-files", "*.md", "*.json"], {
			cwd: ROOT,
			encoding: "utf8",
		});
		expect(listed.status).toBe(0);
		const files = listed.stdout
			.split("\n")
			.filter(Boolean)
			.filter(
				(path) =>
					!path.startsWith("docs/adr/") &&
					!path.startsWith("docs/plans/") &&
					!path.startsWith("upstream/") &&
					!path.startsWith("dist/") &&
					path !== "CHANGELOG.md" &&
					existsSync(join(ROOT, path)),
			)
			.map((path) => [path, read(path)] as const);
		expect(findStale(files)).toEqual([]);
		expect(
			findStale([
				[
					"marketplace/plugins/astack/skills/council/SKILL.md",
					"Use `references/comments-triage.md`.",
				],
			]),
		).toEqual(["marketplace/plugins/astack/skills/council/SKILL.md"]);
	});

	test("babysit triage keeps the explicit PR selector when a PR number is named", () => {
		const babysit = read(`${MODE}/playbooks/babysit.md`);
		expect(babysit).toContain(
			"When the owner names a PR, put its number after `view`",
		);
		expect(babysit).toContain("gh pr checks <number>");
	});

	test("babysit triage reads review bodies and general PR comments alongside review threads", () => {
		const babysit = read(`${MODE}/playbooks/babysit.md`);
		expect(babysit).toContain("review bodies");
		expect(babysit).toContain("general PR comments");
		expect(babysit).toContain("reviews(first: 100)");
		expect(babysit).toContain("comments(first: 100)");
	});
});
