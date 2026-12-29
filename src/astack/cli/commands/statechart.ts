import { join } from "node:path";
import { repoRoot } from "../../git.ts";
import { canonical, readOptional } from "../../paths.ts";
import { modelChart } from "../../statechart/build.ts";
import { writeRepoFile } from "../../statechart/write.ts";
import type { Command } from "../command.ts";
import { type Io, usageError } from "../io.ts";

const NAME = "astack statechart";
const MODES = ["--steps", "--write", "--check"] as const;
type Mode = (typeof MODES)[number];

function isMode(value: string): value is Mode {
	return MODES.some((mode) => mode === value);
}

async function run(args: readonly string[], io: Io): Promise<number> {
	const flags = args.filter((arg) => arg.startsWith("-"));
	const [model, extra] = args.filter((arg) => !arg.startsWith("-"));
	const [mode, second] = flags;
	if (model === undefined || extra !== undefined || second !== undefined)
		return usageError(io, `${NAME}: give one model name and at most one flag`);
	if (mode !== undefined && !isMode(mode))
		return usageError(io, `${NAME}: unknown argument ${mode}`);
	const top = repoRoot(io.cwd);
	if (top === undefined)
		return usageError(io, `${NAME}: not inside a git repository`);
	const root = canonical(top);
	const built = await modelChart(root, io.env, model);
	if (!built.ok) {
		io.err(`${NAME}: ${built.error}\n`);
		return 1;
	}
	const { chart, steps } = built.value;
	switch (mode) {
		case undefined:
			io.out(chart.text);
			return 0;
		case "--steps":
			io.out(steps.text);
			return 0;
		case "--write":
			for (const file of [chart, steps]) {
				const wrote = writeRepoFile(root, file);
				if (!wrote.ok) {
					io.err(`${NAME}: ${wrote.error}\n`);
					return 1;
				}
				io.out(`wrote: ${file.path}\n`);
			}
			return 0;
		case "--check": {
			const stale = [chart, steps].filter(
				(file) => readOptional(join(root, file.path)) !== file.text,
			);
			for (const file of stale)
				io.out(
					`stop: ${file.path} differs from the model; run astack statechart ${model} --write\n`,
				);
			if (stale.length === 0)
				io.out(`ok: the chart and the steps of ${model} equal the model\n`);
			return stale.length === 0 ? 0 : 1;
		}
		default: {
			const unreachable: never = mode;
			return unreachable;
		}
	}
}

export const command: Command<Promise<number>> = {
	name: "statechart",
	summary:
		"Runs the positive TLC run of one model of formal/models.json and draws each state that it reaches as a Mermaid stateDiagram-v2. The view file beside the module, such as formal/Job.view.json, names in by the variables of a chart state. Its states and actions give the words of a user, and hide lists the actions that the chart leaves out. A comment in the chart names each hidden action. A view that names an unknown variable, state or action stops, and so does a run with a violation. --steps prints each step of the view as JSON, also a hidden one. A test in any language can read that table and drive the real transition function with it. --write writes formal/Job.mmd and formal/Job.steps.json, and --check exits 1 when they differ from the model. A chart shows the model and never proves the code. Exits 1 for a failed run or a bad view, and 2 for wrong arguments.",
	usage: "statechart <Model> [--steps | --write | --check]",
	run,
};
