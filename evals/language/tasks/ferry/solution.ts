export function boardFerry(
	queue: readonly {
		id: string;
		people: number;
		bikes: number;
		wait: number;
		pass?: boolean;
	}[],
	seats: number,
	racks?: number,
): string[] {
	racks ??= 2;
	type Party = (typeof queue)[number] & { position: number };
	const retained = new Map<string, Party>();
	queue.forEach((entry, position) => {
		const prior = retained.get(entry.id);
		if (!prior || entry.wait >= prior.wait)
			retained.set(entry.id, { ...entry, position });
	});

	const group = (p: Party) => (p.wait >= 40 ? 0 : p.pass ? 1 : 2);
	const ranked = [...retained.values()].sort(
		(a, b) =>
			group(a) - group(b) ||
			b.wait - a.wait ||
			a.people - b.people ||
			a.position - b.position,
	);

	const boarded: string[] = [];
	for (const party of ranked) {
		const needed = Math.max(0, party.bikes - (party.pass ? 1 : 0));
		if (party.people > seats || needed > racks) continue;
		seats -= party.people;
		racks -= needed;
		boarded.push(party.id);
	}
	return boarded;
}
