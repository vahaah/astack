import type { Db } from "./db.ts";

export type Payment = {
	id: string;
	status: string;
	amount: number;
	paidAt?: number;
	failReason?: string;
};

export async function handlePaid(db: Db, body: any) {
	const payment = (await db.get("payments", body.data.payment_id)) as Payment;
	if (!payment) throw new Error("payment not found");
	payment.status = "paid";
	payment.paidAt = Date.now();
	await db.put("payments", payment);
	return { status: 200 };
}

export async function handleFailed(db: Db, body: any) {
	const payment = (await db.get("payments", body.data.payment_id)) as Payment;
	if (!payment) throw new Error("payment not found");
	if (payment.status === "paid") throw new Error("already paid");
	payment.status = "failed";
	payment.failReason = body.data.reason;
	await db.put("payments", payment);
	return { status: 200 };
}
