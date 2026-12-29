export function frostStarts(
	readings: readonly (number | null)[],
	coldRun?: number,
	active?: boolean,
): number[] {
	coldRun ??= 3;
	active ??= false;
	const starts: number[] = [];
	let cold = 0;
	let warm = 0;
	let gap = 0;
	readings.forEach((temp, index) => {
		if (temp === null) {
			gap++;
			if (gap >= 2) cold = warm = 0;
			if (gap >= 3) active = false;
			return;
		}

		gap = 0;
		if (active) {
			warm = temp >= 3 ? warm + 1 : 0;
			if (warm < 2) return;
			active = false;
		} else {
			cold = temp <= 0 ? cold + 1 : 0;
			if (temp > -5 && cold < coldRun) return;
			active = true;
			starts.push(index);
		}
		cold = warm = 0;
	});
	return starts;
}
