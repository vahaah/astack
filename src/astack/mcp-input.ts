export type InputNode = {
	readonly value: unknown;
	readonly key: string | undefined;
	readonly outerList: number | undefined;
};

function children(
	{ value, outerList }: InputNode,
	id: number,
): readonly InputNode[] {
	if (Array.isArray(value))
		return value.map((item: unknown) => ({
			value: item,
			key: undefined,
			outerList: outerList ?? id,
		}));
	return typeof value === "object" && value !== null
		? Object.entries(value).map(([key, item]) => ({
				value: item,
				key,
				outerList,
			}))
		: [];
}

export function inputNodes(input: unknown): readonly InputNode[] {
	const nodes: InputNode[] = [];
	const waiting: InputNode[] = [
		{ value: input, key: undefined, outerList: undefined },
	];
	for (let node = waiting.pop(); node !== undefined; node = waiting.pop()) {
		for (const child of children(node, nodes.length).toReversed())
			waiting.push(child);
		nodes.push(node);
	}
	return nodes;
}
