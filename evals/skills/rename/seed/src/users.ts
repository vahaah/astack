export type User = { readonly id: string; readonly name: string };

const USERS: readonly User[] = [
	{ id: "u1", name: "Ada" },
	{ id: "u2", name: "Grace" },
	{ id: "u3", name: "Edsger" },
];

export function getUsers(): readonly User[] {
	return USERS;
}

export function getUser(id: string): User | undefined {
	return USERS.find((user) => user.id === id);
}
