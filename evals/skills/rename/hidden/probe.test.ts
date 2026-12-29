import { expect, test } from "bun:test";
import { firstNames, userName } from "../src/routes.ts";
import * as U from "../src/users.ts";

test("renamed", () => {
	expect(U.findUser("u2")?.name).toBe("Grace");
	expect("getUser" in U).toBe(false);
	expect(userName("u9")).toBe("unknown");
});
test("limit", () => {
	expect(U.getUsers().length).toBe(3);
	expect(U.getUsers(2).map((u) => u.id)).toEqual(["u1", "u2"]);
	expect(U.getUsers(0).length).toBe(0);
	expect(firstNames().length).toBe(3);
});
