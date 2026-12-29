export type Piece = {
	id: string;
	studio: string;
	novice?: boolean;
	withdrawn?: boolean;
	chips?: number;
};
export type Ballot = {
	piece: string;
	judge: string;
	time: number;
	colour: number;
	finish: number;
	void?: boolean;
	home?: string;
};
export type Show = {
	pieces: Piece[];
	ballots: Ballot[];
	close: number;
	chair?: string;
	prizes?: number[];
};
export type Result = {
	id: string;
	status: "placed" | "out" | "damaged" | "short";
	score: number;
	rank: number;
	prize: number;
};

function value(b: Ballot) {
	return 6 * b.colour + 4 * b.finish;
}
function alpha(a: string, b: string) {
	return a < b ? -1 : a > b ? 1 : 0;
}
function evaluate(piece: Piece, ballots: Ballot[], chair?: string) {
	const marks = ballots.filter(
		(b) =>
			!b.void &&
			(b.home !== piece.studio || (b.judge === chair && !piece.novice)),
	);
	const chips = piece.chips ?? 0;
	const result: Result = {
		id: piece.id,
		status: "placed",
		score: 0,
		rank: 0,
		prize: 0,
	};
	if (piece.withdrawn) result.status = "out";
	else if (chips >= 3) result.status = "damaged";
	else if (
		marks.length < 3 &&
		!(
			piece.novice &&
			marks.length === 2 &&
			marks.some((b) => b.judge === chair)
		)
	)
		result.status = "short";
	if (result.status !== "placed") return { piece, result, low: 0, finish: 0 };
	marks.sort((a, b) => value(a) - value(b) || alpha(a.judge, b.judge));
	const kept = marks.length >= 5 ? marks.slice(1, -1) : marks;
	let sum = 0;
	let weight = 0;
	let finish = 0;
	let low = Infinity;
	for (const b of kept) {
		const w = b.judge === chair ? 2 : 1;
		low = Math.min(low, value(b));
		sum += value(b) * w;
		weight += w;
		finish += b.finish;
	}
	const mean = Math.floor(sum / weight);
	const bonus = piece.novice ? Math.max(0, Math.min(5, 95 - mean)) : 0;
	const cap = chips === 2 ? 70 : chips === 1 ? 88 : 100;
	result.score = Math.max(0, Math.min(cap, mean + bonus - 7 * chips));
	return { piece, result, low, finish };
}

type Entry = ReturnType<typeof evaluate>;
function order(a: Entry, b: Entry) {
	return (
		b.result.score - a.result.score || b.low - a.low || b.finish - a.finish
	);
}
export function judgeShow(show: Show): Result[] {
	const latest = new Map<string, Map<string, Ballot>>();
	for (const b of show.ballots) {
		if (b.time > show.close) continue;
		const panel = latest.get(b.piece) ?? new Map<string, Ballot>();
		const old = panel.get(b.judge);
		if (!old || old.time <= b.time) panel.set(b.judge, b);
		latest.set(b.piece, panel);
	}
	const placed: Entry[] = [];
	const other: Result[] = [];
	for (const p of show.pieces) {
		const entry = evaluate(
			p,
			Array.from(latest.get(p.id)?.values() ?? []),
			show.chair,
		);
		if (entry.result.status === "placed") placed.push(entry);
		else other.push(entry.result);
	}
	placed.sort((a, b) => order(a, b) || alpha(a.piece.id, b.piece.id));
	const prizes = show.prizes ?? [1000, 600, 300];
	const balances = new Map<string, number>();
	let index = 0;
	while (index < placed.length) {
		const first = placed[index];
		if (!first) break;
		let end = index + 1;
		while (end < placed.length) {
			const next = placed[end];
			if (!next || order(first, next)) break;
			end++;
		}
		const pool = prizes.slice(index, end).reduce((sum, p) => sum + p, 0);
		const count = end - index;
		let remainder = pool % count;
		for (const { result, piece } of placed.slice(index, end)) {
			result.rank = index + 1;
			const share = Math.floor(pool / count) + (remainder-- > 0 ? 1 : 0);
			const balance = balances.get(piece.studio) ?? 1200;
			result.prize = Math.min(share, balance);
			balances.set(piece.studio, balance - result.prize);
		}
		index = end;
	}
	return [...placed.map((e) => e.result), ...other];
}
