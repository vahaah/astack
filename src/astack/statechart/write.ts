import { realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { isInside } from "../change-proof/candidate.ts";
import { err, ok, type Result } from "../result.ts";
import type { ChartFile } from "./build.ts";

export function writeRepoFile(
	root: string,
	{ path, text }: ChartFile,
): Result<undefined, string> {
	const folder = join(root, dirname(path));
	const partial = join(folder, `.${basename(path)}.${process.pid}.partial`);
	try {
		if (realpathSync(folder) !== folder || !isInside(root, join(root, path)))
			return err(`the folder of ${path} is a link or is outside the repo`);
		writeFileSync(partial, text, { flag: "wx" });
		renameSync(partial, join(root, path));
		return ok(undefined);
	} catch (error) {
		rmSync(partial, { force: true });
		return err(
			`cannot write ${path}: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
}
