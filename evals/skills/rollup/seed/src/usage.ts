export type Usage = {
	readonly requests: number;
	readonly peakConcurrency: number;
	readonly firstSeen: number | undefined;
	readonly models: readonly string[];
};
