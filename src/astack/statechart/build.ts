import { join } from "node:path";
import { planModelFiles } from "../change-proof/admission.ts";
import { readRepoFile } from "../change-proof/candidate.ts";
import { parseRegistry } from "../change-proof/registry.ts";
import {
	modelFiles,
	REGISTRY_PATH,
	type RegistryModel,
} from "../change-proof/rung.ts";
import {
	deadlineMs,
	javaRuntime,
	pinnedJar,
	runModel,
} from "../change-proof/runner.ts";
import { judgePositive } from "../change-proof/tlc.ts";
import { readOptional } from "../paths.ts";
import type { Env } from "../process.ts";
import { err, ok, type Result } from "../result.ts";
import { type Chart, parseGraph, project } from "./graph.ts";
import { mermaid, stepTable } from "./render.ts";
import { parseView } from "./view.ts";

const STEP_CAP = 500;

export type ChartFile = { readonly path: string; readonly text: string };

export type ModelChart = {
	readonly chart: ChartFile;
	readonly steps: ChartFile;
};

function beside(model: RegistryModel, ending: string): string {
	return model.model.module.replace(/\.tla$/, ending);
}

function registered(root: string, name: string): Result<RegistryModel, string> {
	const text = readOptional(join(root, REGISTRY_PATH));
	if (text === undefined) return err(`the repo has no ${REGISTRY_PATH}`);
	const registry = parseRegistry(text);
	if (!registry.ok) return registry;
	const found = registry.value.models.find((entry) => entry.name === name);
	return found === undefined
		? err(
				`${REGISTRY_PATH} holds no model ${name}; use ${registry.value.models.map((entry) => entry.name).join(", ")}`,
			)
		: ok(found);
}

async function graphOf(
	root: string,
	env: Env,
	entry: RegistryModel,
): Promise<Result<string, string>> {
	const files = new Map(
		modelFiles(entry.model).map((path) => [path, readRepoFile(root, path)]),
	);
	const plan = planModelFiles(entry.model, entry.negative, files);
	if (!plan.ok) return plan;
	const timeout = deadlineMs(env);
	if (!timeout.ok) return timeout;
	const java = javaRuntime(env);
	if (!java.ok) return java;
	const jar = await pinnedJar(env, root);
	if (!jar.ok) return jar;
	const run = await runModel(
		env,
		{
			jar: jar.value,
			java: java.value.java,
			javaVersion: java.value.version,
		},
		plan.value.positive,
		plan.value.moduleFile,
		plan.value.configFile,
		timeout.value,
		new AbortController().signal,
		true,
	);
	if (!run.cleanup.ok) return run.cleanup;
	const complete = judgePositive(
		"positive",
		run.end,
		plan.value.config.properties,
	);
	if (!complete.ok) return complete;
	return run.graph === undefined
		? err("the model run wrote no graph")
		: ok(run.graph);
}

function chartOf(
	root: string,
	entry: RegistryModel,
	dot: string,
): Result<Chart, string> {
	const path = beside(entry, ".view.json");
	const text = readOptional(join(root, path));
	if (text === undefined)
		return err(`${path} is missing; it names the variables of the chart in by`);
	const view = parseView(text, path);
	if (!view.ok) return view;
	const graph = parseGraph(dot);
	if (!graph.ok) return graph;
	const chart = project(graph.value, view.value);
	if (!chart.ok) return err(`${path}: ${chart.error}`);
	return chart.value.steps.length > STEP_CAP
		? err(
				`${path} gives ${chart.value.steps.length} steps, over the cap of ${STEP_CAP}; name fewer variables in by`,
			)
		: chart;
}

export async function modelChart(
	root: string,
	env: Env,
	name: string,
): Promise<Result<ModelChart, string>> {
	const entry = registered(root, name);
	if (!entry.ok) return entry;
	const dot = await graphOf(root, env, entry.value);
	if (!dot.ok) return dot;
	const chart = chartOf(root, entry.value, dot.value);
	return chart.ok
		? ok({
				chart: {
					path: beside(entry.value, ".mmd"),
					text: mermaid(chart.value),
				},
				steps: {
					path: beside(entry.value, ".steps.json"),
					text: stepTable(name, chart.value),
				},
			})
		: chart;
}
