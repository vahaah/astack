import { expect, test } from "bun:test";
import fc from "fast-check";
import { newDelivery, step } from "../src/delivery.ts";

type E =
	| { kind: "sent"; at: number }
	| { kind: "failed"; reason: string }
	| { kind: "retry" }
	| { kind: "cancel" };
type M = { s: "queued" | "sent" | "failed" | "cancelled"; tries: number };
const model = (m: M, e: E): M | undefined => {
	switch (e.kind) {
		case "sent":
			return m.s === "queued" ? { s: "sent", tries: m.tries + 1 } : undefined;
		case "failed":
			return m.s === "queued" ? { s: "failed", tries: m.tries + 1 } : undefined;
		case "retry":
			return m.s === "failed" && m.tries < 3
				? { s: "queued", tries: m.tries }
				: undefined;
		case "cancel":
			return m.s === "queued" || m.s === "failed"
				? { s: "cancelled", tries: m.tries }
				: undefined;
	}
};
const event: fc.Arbitrary<E> = fc.oneof(
	fc.record({ kind: fc.constant("sent" as const), at: fc.nat() }),
	fc.record({ kind: fc.constant("failed" as const), reason: fc.string() }),
	fc.constant({ kind: "retry" as const }),
	fc.constant({ kind: "cancel" as const }),
);
const deepFreeze = <T>(v: T): T => {
	if (typeof v === "object" && v !== null) {
		Object.freeze(v);
		for (const x of Object.values(v)) deepFreeze(x);
	}
	return v;
};
const weighted = fc.array(
	fc.oneof(
		{ weight: 3, arbitrary: event },
		{ weight: 4, arbitrary: fc.constant<E>({ kind: "failed", reason: "x" }) },
		{ weight: 4, arbitrary: fc.constant<E>({ kind: "retry" }) },
	),
	{ maxLength: 14 },
);
test("accepts and refuses like the model", () => {
	fc.assert(
		fc.property(weighted, (events) => {
			let d = deepFreeze(newDelivery("d1"));
			let m: M = { s: "queued", tries: 0 };
			for (const e of events) {
				const r = step(d as never, deepFreeze(e) as never) as {
					ok: boolean;
					value?: unknown;
				};
				const n = model(m, e);
				expect(r.ok).toBe(n !== undefined);
				if (n !== undefined) {
					m = n;
					d = deepFreeze(r.value) as typeof d;
				}
			}
		}),
		{ numRuns: 1000, seed: 7 },
	);
});
test("reads no clock", () => {
	const now = Date.now;
	Date.now = () => {
		throw new Error("clock");
	};
	try {
		step(newDelivery("d1") as never, { kind: "sent", at: 5 } as never);
	} finally {
		Date.now = now;
	}
});
