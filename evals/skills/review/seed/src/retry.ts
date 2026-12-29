export type Attempt<T> = { ok: true; value: T } | { ok: false; error: string };

export async function withRetry<T>(
	run: () => Promise<Attempt<T>>,
	limit: number,
	wait: (ms: number) => Promise<void>,
): Promise<Attempt<T>> {
	let last: Attempt<T> = { ok: false, error: "never ran" };
	for (let i = 0; i <= limit; i++) {
		last = await run();
		if (last.ok) return last;
		await wait(2 ** i * 100);
	}
	return last;
}

export function chargeKey(orderId: string, now: number): string {
	return `${orderId}-${now}`;
}
