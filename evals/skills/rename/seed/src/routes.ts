import { getUser, getUsers } from "./users.ts";

export function userName(id: string): string {
	return getUser(id)?.name ?? "unknown";
}

export function firstNames(): string[] {
	return getUsers().map((user) => user.name);
}
