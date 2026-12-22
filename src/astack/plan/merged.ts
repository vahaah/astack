import type { GitPorts } from "../ports.ts";
import { frontmatterValue, stripPeriod } from "./parse.ts";
import type { Plan } from "./types.ts";

export type SubjectsSince = (day: string) => readonly string[];

export function baseSubjects(
	git: GitPorts,
	root: string,
	day: string,
): readonly string[] {
	const log = git.gitText(root, [
		"log",
		"--format=%s",
		`--since=${day}T00:00:00Z`,
		"refs/remotes/origin/HEAD",
		"--",
	]);
	return log ? log.split("\n") : [];
}

export function mergedSessions(
	plan: Plan,
	since: SubjectsSince,
): readonly string[] {
	const day = frontmatterValue(plan, "reviewed");
	if (day === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
	const words = new Set(
		since(day).flatMap((subject) => subject.split(/[\s():,]+/)),
	);
	return plan.sessions.flatMap((session) => {
		const handle = stripPeriod(session.handle ?? "");
		const [block = "", unit] = handle.split("/");
		if (unit === undefined) return [];
		const named =
			words.has(handle) || (plan.sessions.length === 1 && words.has(block));
		return named ? [handle] : [];
	});
}
