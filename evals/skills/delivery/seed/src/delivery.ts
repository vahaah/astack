export type Delivery = {
	id: string;
	status: string;
	attempts: number;
	sentAt?: number;
	error?: string;
	cancelled?: boolean;
};

export function markSent(d: Delivery): Delivery {
	if (d.status !== "queued") throw new Error("not queued");
	d.status = "sent";
	d.sentAt = Date.now();
	return d;
}

export function markFailed(d: Delivery, error: string): Delivery {
	d.status = "failed";
	d.error = error;
	d.attempts++;
	return d;
}
