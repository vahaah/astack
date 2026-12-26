import { runProcess } from "../process.ts";

const GH_TIMEOUT_MS = 4000;

function ghText(dir: string, args: readonly string[]): string | undefined {
	const run = runProcess("gh", args, { cwd: dir, timeoutMs: GH_TIMEOUT_MS });
	return run.ok && run.value.status === 0
		? run.value.stdout.toString("utf8")
		: undefined;
}

export function ghJson(dir: string, args: readonly string[]): unknown {
	const stdout = ghText(dir, args);
	if (!stdout) return undefined;
	try {
		return JSON.parse(stdout);
	} catch {
		return undefined;
	}
}

export type Visibility = "public" | "private" | "internal" | "unknown";

export type ReadVisibility = (slug: string, dir: string) => Visibility;

const VISIBILITIES: readonly Visibility[] = ["public", "private", "internal"];

export const visibilityWithGh: ReadVisibility = (slug, dir) => {
	const answer =
		ghText(dir, ["api", `repos/${slug}`, "--jq", ".visibility"])?.trim() ?? "";
	return VISIBILITIES.find((one) => one === answer) ?? "unknown";
};
