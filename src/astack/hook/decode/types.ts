import type { FilePorts } from "../../ports.ts";
import type { Env } from "../../process.ts";
import type { HookEvent } from "../events.ts";

export type DecodeDeps = {
	readonly env: Env;
	readonly ownerInput?: FilePorts["ownerInput"];
	readonly cwd: string;
	readonly readText: (path: string) => string | undefined;
};

export type Decoded = {
	readonly cwd: string;
	readonly projectDir: string | undefined;
	readonly session?: string;
	readonly events: readonly HookEvent[];
};
