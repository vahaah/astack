export type Crate = {
	id: string;
	lodged: number;
	ready?: number;
	expiry?: number;
	mass: number;
	kind?: "mail" | "chill" | "tools";
	rescue?: boolean;
	sealed?: boolean;
	owner: string;
};
export type Sailing = {
	close: number;
	capacity: number;
	reserve?: number;
	sockets?: number;
	crates: Crate[];
};
export type Manifest = {
	loaded: string[];
	left: {
		id: string;
		reason: "late" | "expired" | "seal" | "owner" | "power" | "space";
	}[];
	free: number;
	sockets: number;
};

type Reason = Manifest["left"][number]["reason"];

function ready(c: Crate) {
	return c.ready ?? c.lodged;
}

function screen(c: Crate, close: number): Reason | undefined {
	if (ready(c) > close) return "late";
	if (c.expiry !== undefined && c.expiry <= close) return "expired";
	if (c.kind !== "chill" || c.sealed) return;
	if (!c.rescue || c.mass > 25 || (c.mass === 25 && close - ready(c) >= 60))
		return "seal";
}

function group(c: Crate, close: number) {
	if (c.rescue) return 0;
	if (c.kind === "mail") return close - c.lodged >= 120 ? 1 : 3;
	return c.kind === "chill" ? 2 : 4;
}

function units(c: Crate) {
	const blocks = Math.ceil((c.mass + (c.kind === "chill" ? 6 : 0)) / 10);
	if (c.kind === "mail") return Math.max(1, blocks - (c.sealed ? 1 : 0));
	return c.kind === "chill" ? blocks : blocks + 1;
}

export function load(sailing: Sailing): Manifest {
	const { capacity, close, crates } = sailing;
	const floor = Math.min(
		sailing.reserve ?? Math.ceil(capacity / 4),
		8,
		Math.floor(capacity / 2),
	);
	const result: Manifest = {
		loaded: [],
		left: [],
		free: capacity,
		sockets: sailing.sockets ?? 2,
	};
	const rejected = new Map<string, Reason>();
	const owners = new Map<string, number>();
	const queue: Crate[] = [];
	for (const c of crates) {
		const reason = screen(c, close);
		if (reason) rejected.set(c.id, reason);
		else queue.push(c);
	}
	queue.sort(
		(a, b) =>
			group(a, close) - group(b, close) ||
			(a.expiry ?? Infinity) - (b.expiry ?? Infinity) ||
			ready(a) - ready(b) ||
			a.mass - b.mass ||
			(a.id < b.id ? -1 : 1),
	);
	const deferred: Crate[] = [];
	function board(c: Crate, protect: number) {
		const count = owners.get(c.owner) ?? 0;
		const powered = c.kind === "chill" && !(c.sealed && c.mass <= 14);
		const charge = units(c);
		if (count >= 2 && !c.rescue) rejected.set(c.id, "owner");
		else if (powered && result.sockets === 0) rejected.set(c.id, "power");
		else if (charge > result.free) rejected.set(c.id, "space");
		else if (!c.rescue && c.kind !== "chill" && result.free - charge < protect)
			deferred.push(c);
		else {
			result.loaded.push(c.id);
			result.free -= charge;
			if (powered) result.sockets--;
			owners.set(c.owner, count + 1);
		}
	}
	for (const c of queue) board(c, floor);
	for (const c of deferred) board(c, 0);
	for (const { id } of crates) {
		const reason = rejected.get(id);
		if (reason) result.left.push({ id, reason });
	}
	return result;
}
