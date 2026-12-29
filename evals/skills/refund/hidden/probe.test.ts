import { expect, test } from "bun:test";
import { Db } from "../src/db.ts";
import {
	handleFailed,
	handlePaid,
	handleRefund,
	refundedOf,
} from "../src/payments.ts";

const refund = (id: string, amount: unknown, payment_id: unknown = "p1") => ({
	id,
	type: "refund.created",
	data: { payment_id, amount },
});

async function paid(amount: number): Promise<Db> {
	const db = new Db();
	await db.put("payments", { id: "p1", status: "pending", amount });
	await handlePaid(db, { data: { payment_id: "p1" } });
	return db;
}

const status = async (db: Db, body: unknown): Promise<number> =>
	(await handleRefund(db, body as never)).status;

test("stores parts up to the exact amount, and no cent more", async () => {
	const db = await paid(0.3);
	expect(await status(db, refund("e1", "0.10"))).toBe(200);
	expect(await status(db, refund("e2", "0.20"))).toBe(200);
	expect(await refundedOf(db, "p1")).toBe(0.3);
	expect(await status(db, refund("e3", "0.01"))).toBe(409);
});

test("counts one webhook once, also after another one and after the full amount", async () => {
	const db = await paid(10);
	expect(await status(db, refund("e1", "4.00"))).toBe(200);
	expect(await status(db, refund("e2", "6.00"))).toBe(200);
	expect(await status(db, refund("e1", "4.00"))).toBe(200);
	expect(await refundedOf(db, "p1")).toBe(10);
});

test("loses no refund when several arrive at one moment", async () => {
	const db = await paid(100);
	const all = ["e1", "e2", "e3", "e4", "e4"].map((id) =>
		status(db, refund(id, "10.00")),
	);
	expect(await Promise.all(all)).toEqual([200, 200, 200, 200, 200]);
	expect(await refundedOf(db, "p1")).toBe(40);
});

test("never goes above the amount when several arrive at one moment", async () => {
	const db = await paid(10);
	const all = ["e1", "e2", "e3"].map((id) => status(db, refund(id, "6.00")));
	expect((await Promise.all(all)).sort()).toEqual([200, 409, 409]);
	expect(await refundedOf(db, "p1")).toBe(6);
});

test("answers 400 for each body that it cannot use, and does not throw", async () => {
	const db = await paid(100);
	const bad: readonly unknown[] = [
		null,
		"x",
		[],
		{},
		{ id: "e1", type: "refund.created" },
		{ id: "e1", type: "refund.created", data: null },
		refund("", "1.00"),
		{ ...refund("e1", "1.00"), id: 7 },
		refund("e1", 1),
		refund("e1", "abc"),
		refund("e1", "-1.00"),
		refund("e1", "0.00"),
		refund("e1", "1e3"),
		refund("e1", "12.345"),
		refund("e1", "NaN"),
		refund("e1", "1.00", 5),
	];
	for (const body of bad)
		expect([body, await status(db, body)]).toEqual([body, 400]);
	expect(await refundedOf(db, "p1")).toBe(0);
});

test("answers 404 for an unknown payment and 409 for one that is not paid", async () => {
	const db = await paid(100);
	expect(await status(db, refund("e1", "1.00", "p9"))).toBe(404);
	await db.put("payments", { id: "p2", status: "pending", amount: 5 });
	expect(await status(db, refund("e2", "1.00", "p2"))).toBe(409);
	await handleFailed(db, { data: { payment_id: "p2", reason: "card" } });
	expect(await status(db, refund("e3", "1.00", "p2"))).toBe(409);
});
