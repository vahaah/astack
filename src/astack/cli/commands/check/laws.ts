import { repoRoot } from "../../../git.ts";
import { parseEnforce } from "../../../laws/profile.ts";
import { lawsReport, reportLines } from "../../../laws/report.ts";
import { structureTable } from "../../../laws/structures.ts";
import { canonical } from "../../../paths.ts";
import { profileSection } from "../../../profile.ts";
import type { Command } from "../../command.ts";
import { type Io, usageError } from "../../io.ts";

const NAME = "astack check laws";
const FLAGS = new Set(["--block", "--structures"]);

function run(args: readonly string[], io: Io): number {
	const unknown = args.find((arg) => !FLAGS.has(arg));
	if (unknown !== undefined)
		return usageError(io, `${NAME}: unknown argument ${unknown}`);
	if (args.includes("--structures")) {
		io.out(`${structureTable()}\n`);
		return 0;
	}
	const top = repoRoot(io.cwd);
	if (top === undefined)
		return usageError(io, `${NAME}: not inside a git repository`);
	const root = canonical(top);
	const enforce = parseEnforce(profileSection(root, "laws"));
	if (!enforce.ok) return usageError(io, `${NAME}: ${enforce.error}`);
	const blocks = args.includes("--block") || enforce.value === "block";
	const report = lawsReport(root);
	if (!report.ok) {
		const message = `${NAME}: ${report.error.message}`;
		if (report.error.kind === "input") return usageError(io, message);
		io.err(`${message}\n`);
		return 1;
	}
	for (const line of reportLines(report.value, blocks ? "stop" : "advice"))
		io.out(`${line}\n`);
	return blocks && report.value.findings.length > 0 ? 1 : 0;
}

export const command: Command = {
	name: "laws",
	summary:
		'Runs the law tests that .astack/laws.json declares, and plants one bug for each law. Each instance names a structure, its module, the code symbol of each operation, and for each law a test file, a test name and a break with its from and to text. The check copies the tracked and untracked files to a temporary folder and links the dependency folders. There each test must pass on the real code, fail with the planted bug, and pass again. It reads the report of the runner, and the exit code must agree. So a name that selects no test or two tests, a comment and a printed line never pass. Each law needs its own test, and that file names each operation. It also runs the conformance test and the code mutation of each model in formal/models.json. A declared name that ends in a structure word, such as UsageMonoid, needs an instance or an exemption with a reason. It reads TypeScript, JavaScript, Python, Rust, Go, Swift and Kotlin declarations and the domain fences of Markdown. A row can also name a Lean theorem. With lean on PATH, the check compiles its file and reads the axioms of the theorem, because Lean exits 0 for sorry. Only propext, Classical.choice and Quot.sound pass. Without lean, a skip line names the theorem. A Lean proof covers its own text, so the test of the row stays required. The runner comes from the test file: bun, pytest, cargo, go or swift. A row can name vitest. Each finding prints as advice and exits 0. With --block, or with laws.enforce set to "block" in .astack/profile.json, each finding prints as a stop and exits 1. A pass is evidence from the generated cases, and it is no proof for each value. --structures prints the signature and the equations of each structure. Exits 2 for a wrong argument, a bad registry or a bad profile value.',
	usage: "check laws [--block]\ncheck laws --structures",
	run,
};
