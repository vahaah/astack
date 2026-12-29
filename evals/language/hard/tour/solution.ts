export type Call = {
	id: string;
	start: number;
	end: number;
	duty?: "stage" | "drive" | "watch";
	lead?: boolean;
	notice?: number;
	emergency?: boolean;
};
export type Day = {
	rate: number;
	prior?: number;
	holiday?: boolean;
	calls: Call[];
};
export type Line = {
	id: string;
	minutes: number;
	night: number;
	overtime: number;
	wages: number;
	travel: number;
};

function cancelled(call: Call, notice: number) {
	if (notice >= 240) return 0;
	if (call.emergency) return 90;
	return notice < 60 ? 60 : 30;
}

function minimum(call: Call) {
	if (call.emergency) return 150;
	if (call.duty === "drive") return 90;
	if (call.duty === "watch") return 45;
	return 120;
}

function transfer(prev: Call | undefined, call: Call) {
	if (!prev) return 0;
	const gap = call.start - prev.end;
	if (gap < 90 || gap >= 360) return 0;
	if (prev.duty === "watch" && call.duty === "watch" && !call.emergency)
		return 0;
	return prev.duty === "drive" || call.duty === "drive" ? 1100 : 700;
}

export function settle(day: Day): Line[] {
	const calls = [...day.calls].sort(
		(a, b) => a.start - b.start || b.end - a.end || (a.id < b.id ? -1 : 1),
	);
	let regular = Math.max(0, 480 - (day.prior ?? 0));
	let balance = 1500;
	let prev: Call | undefined;
	const lines: Line[] = [];
	for (const call of calls) {
		const { id, start, end, notice, duty, lead } = call;
		if (notice !== undefined) {
			const minutes = cancelled(call, notice);
			lines.push({
				id,
				minutes,
				night: 0,
				overtime: 0,
				wages: Math.floor((day.rate * minutes) / 60),
				travel: 0,
			});
			continue;
		}
		const meal = end - start > 300 && (duty !== "watch" || lead);
		let work = 0;
		let night = 0;
		for (let t = start; t < end && work < 600; t++) {
			if (meal && t >= start + 240 && t < start + 270) continue;
			work++;
			if (t < 360 || t >= 1320) night++;
		}
		const minutes = Math.max(work, minimum(call));
		const overtime = Math.max(0, minutes - regular);
		regular -= minutes - overtime;
		const units =
			minutes * (lead && duty !== "drive" ? 22 : 20) +
			overtime * (day.holiday ? 20 : 10) +
			night * 5;
		const wages = Math.ceil((day.rate * units) / 1200);
		const travel = Math.min(
			transfer(prev, call),
			day.holiday ? 800 : 1100,
			balance,
		);
		balance -= travel;
		prev = call;
		lines.push({ id, minutes, night, overtime, wages, travel });
	}
	return lines;
}
