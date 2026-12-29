export type Usage = {
	readonly requests: number;
	readonly costUsd: number;
	readonly firstSeen: number | undefined;
	readonly plan: { readonly name: string; readonly changedAt: number };
};
