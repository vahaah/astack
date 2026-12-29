type Row = { id: string; [key: string]: unknown };

export class Db {
	private tables = new Map<string, Map<string, Row>>();
	private last: Promise<unknown> = Promise.resolve();

	async get(table: string, id: string): Promise<unknown> {
		await Promise.resolve();
		const row = this.tables.get(table)?.get(id);
		return row === undefined ? undefined : structuredClone(row);
	}

	async put(table: string, row: Row): Promise<void> {
		await Promise.resolve();
		const rows = this.tables.get(table) ?? new Map<string, Row>();
		rows.set(row.id, structuredClone(row));
		this.tables.set(table, rows);
	}

	/** Runs one body after the other. A read and a write in one body see no other body. */
	transaction<T>(body: () => Promise<T>): Promise<T> {
		const next = this.last.then(body, body);
		this.last = next.catch(() => undefined);
		return next;
	}
}
