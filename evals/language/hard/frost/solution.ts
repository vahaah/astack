export type Report = {
	id: string;
	day: number;
	filed: number;
	loss: number;
	source?: "meter" | "visit" | "phone";
	verified?: boolean;
	thaw?: boolean;
};
export type Policy = {
	start: number;
	end: number;
	limit: number;
	excess?: number;
	premium?: boolean;
	reports: Report[];
};
export type Claim = {
	first: number;
	last: number;
	peak: string;
	loss: number;
	due: number;
	paid: number;
};

function priority(r: Report) {
	if (r.source === "visit" && r.verified) return 0;
	if (r.source === "meter") return 1;
	if (r.verified) return 2;
	return r.source === "visit" ? 3 : 4;
}
function better(a: Report, b: Report) {
	return (
		priority(a) - priority(b) ||
		b.loss - a.loss ||
		a.filed - b.filed ||
		(a.id < b.id ? -1 : 1)
	);
}
function select(p: Policy) {
	const chosen = new Map<number, Report>();
	for (const r of p.reports) {
		if (r.day < p.start || r.day >= p.end) continue;
		const days =
			r.verified && (r.source === "meter" || r.source === "visit") ? 7 : 3;
		const extension = p.premium && r.source === "meter" ? 1 : 0;
		if (r.filed - r.day > days + extension) continue;
		const old = chosen.get(r.day);
		if (!old || better(r, old) < 0) chosen.set(r.day, r);
	}
	return [...chosen.values()].sort((a, b) => a.day - b.day);
}
function counted(r: Report) {
	return r.source === "meter" || r.source === "visit"
		? r.loss
		: Math.floor((r.loss * 3) / 4);
}
function settle(p: Policy, spell: [Report, ...Report[]]): Claim {
	let peak = spell[0];
	let total = 0;
	let last = peak.day;
	for (const r of spell) {
		total += counted(r);
		if (counted(r) > counted(peak)) peak = r;
		last = r.day;
	}
	const loss = Math.min(
		10000,
		counted(peak) + Math.floor((total - counted(peak)) / 2),
	);
	const waive =
		peak.verified &&
		loss >= 4000 &&
		(peak.source === "meter" || peak.source === "visit");
	const deductible = waive
		? 0
		: Math.ceil((p.excess ?? 500) / (p.premium ? 2 : 1));
	const due = Math.min(
		7000,
		Math.floor((Math.max(0, loss - deductible) * (p.premium ? 9 : 8)) / 10),
	);
	return { first: spell[0].day, last, peak: peak.id, loss, due, paid: due };
}
function allocate(rows: Claim[], limit: number) {
	const total = rows.reduce((sum, r) => sum + r.due, 0);
	if (total <= limit) return;
	let spare = limit;
	for (const r of rows) {
		r.paid = Math.floor((limit * r.due) / total);
		spare -= r.paid;
	}
	const remainder = (r: Claim) => (limit * r.due) % total;
	const order = [...rows].sort(
		(a, b) => remainder(b) - remainder(a) || b.due - a.due || a.first - b.first,
	);
	for (const r of order) {
		if (!spare) break;
		r.paid++;
		spare--;
	}
}
export function adjust(policy: Policy): Claim[] {
	const claims: Claim[] = [];
	let spell: [Report, ...Report[]] | undefined;
	let previous: Report | undefined;
	let bridged = false;
	for (const r of select(policy)) {
		const gap = previous ? r.day - previous.day : 0;
		const bridge =
			gap === 3 &&
			policy.premium &&
			previous?.verified &&
			r.verified &&
			!bridged;
		if (spell && previous && !previous.thaw && (gap <= 2 || bridge)) {
			spell.push(r);
			if (bridge) bridged = true;
		} else {
			if (spell) claims.push(settle(policy, spell));
			spell = [r];
			bridged = false;
		}
		previous = r;
	}
	if (spell) claims.push(settle(policy, spell));
	allocate(claims, policy.limit);
	return claims;
}
