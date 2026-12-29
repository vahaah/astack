export function kilnPrice(
	pieces: number,
	minutes: number,
	finish: "raw" | "glaze",
	member: boolean,
	rush?: boolean,
	credit?: number,
): number | "empty" | "split" | "slow" {
	rush ??= false;
	credit ??= 0;
	if (pieces === 0 || minutes === 0) return "empty";
	if (pieces > (finish === "raw" ? 12 : 8)) return "split";
	if (rush && minutes > 90) return "slow";

	const blocks = Math.ceil(Math.max(0, minutes - 30) / 15);
	let bill = 325 + 80 * blocks;
	if (finish === "glaze") bill += 47 * pieces;
	if (member) bill -= Math.floor(bill / 5);
	if (rush) bill += Math.ceil(bill / 4);
	return Math.max(200, bill - credit);
}
