import type { HookPolicy } from "../../hook-profile.ts";
import type { Env } from "../../process.ts";
import type { HookEvent } from "../events.ts";

export type DecodeDeps = {
	readonly env: Env;
	readonly cwd: string;
	readonly readText: (path: string) => string | undefined;
	readonly hooks?: (cwd: string, workspace?: string) => HookPolicy;
};

export type Decoded = {
	readonly cwd: string;
	readonly projectDir: string | undefined;
	readonly session?: string;
	readonly events: readonly HookEvent[];
};
