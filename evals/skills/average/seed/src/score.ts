export type Score = { readonly average: number };

export const combine = (a: Score, b: Score): Score => ({
	average: (a.average + b.average) / 2,
});
