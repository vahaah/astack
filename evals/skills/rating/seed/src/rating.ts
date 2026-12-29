export type Rating = { readonly average: number };

export const combine = (a: Rating, b: Rating): Rating => ({
	average: (a.average + b.average) / 2,
});
