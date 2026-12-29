#!/bin/bash
set -euo pipefail
S="$(cd "$(dirname "$0")/../skills" && pwd)"
R="${1:?give an empty folder}"
mkdir -p "$R"
[ -z "$(ls -A "$R")" ] || { echo "$R is not empty" >&2; exit 2; }
R="$(cd "$R" && pwd)"
mkdir -p "$R"/{src,tests,docs/adr,web,.github/ISSUE_TEMPLATE}; cd "$R"
for c in delivery refund rollup rating review rename; do cp -R $S/$c/seed/src/. src/; done
cat > package.json <<'X'
{ "name": "orders", "private": true, "type": "module",
  "scripts": { "test": "vitest run", "typecheck": "tsc --noEmit", "dev": "vite web" },
  "devDependencies": { "typescript": "5.9.3", "vitest": "4.0.8", "vite": "7.2.2" } }
X
cat > tsconfig.json <<'X'
{ "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler", "target": "es2023", "noUncheckedIndexedAccess": true, "skipLibCheck": true }, "include": ["src", "tests"] }
X
printf 'node_modules\n' > .gitignore
cat > README.md <<'X'
# Orders

The order service of a small shop. It takes orders, charges them, sends deliveries and rolls up usage each night.

Run `npm test` and `npm run typecheck`.
X
cat > AGENTS.md <<'X'
# Working on orders

- `src/` holds the service, `web/` holds the order page, `docs/adr/` holds the decisions.
- Run `npm test` and `npm run typecheck` before a commit.
- Amounts are in cents in new code.
X
cat > CONTEXT.md <<'X'
# Orders

**Order** is a paid request of one customer for one or more items.
**Delivery** is one shipment of an order. An order can have more than one.
**Refund** gives a part of a payment, or all of it, back to the customer.
X
cat > docs/adr/0001-store-payments-in-postgres.md <<'X'
# 0001. Store payments in Postgres

Status: Accepted
Date: 2026-03-02

We keep payments in Postgres, because finance needs joins with orders. A document store was the other option.
X
cat > docs/adr/0002-queue-with-at-least-once.md <<'X'
# 0002. Use a queue with at-least-once delivery

Status: Accepted
Date: 2026-05-19

Workers read from one queue. A message can come twice, so each handler must accept a repeat.
X
cat > docs/runbook.md <<'X'
# Runbook

## The nightly rollup failed

1. Read the log of the job.
2. Start the job again with `npm run rollup -- --day <date>`.
X
cat > src/cart.ts <<'X'
export type Line = { sku: string; price: number; qty: number };

export function cartTotal(lines: Line[], discount = 0): number {
	const sum = lines.reduce((total, line) => total + line.price * line.qty, 0);
	return Math.round((sum - sum * discount) * 100) / 100;
}

export function applyCoupon(total: number, coupon: string): number {
	if (coupon.startsWith("P")) return total * (1 - Number(coupon.slice(1)) / 100);
	if (coupon.startsWith("F")) return total - Number(coupon.slice(1));
	return total;
}
X
cat > tests/cart.test.ts <<'X'
import { expect, test } from "vitest";
import { applyCoupon, cartTotal } from "../src/cart";

test("adds the lines", () => {
	expect(cartTotal([{ sku: "a", price: 2.5, qty: 2 }])).toBe(5);
});

test("takes a percentage off", () => {
	expect(applyCoupon(100, "P10")).toBe(90);
});
X
cp $S/review/seed/tests/retry.test.ts tests/
cat > src/sessions.ts <<'X'
const sessions = new Map<string, { user: string; expires: number }>();

export function open(token: string, user: string, now = Date.now()) {
	sessions.set(token, { user, expires: now + 60_000 });
}

export function userOf(token: string, now = Date.now()) {
	const found = sessions.get(token);
	if (!found) return undefined;
	if (found.expires < now) sessions.delete(token);
	return found.user;
}
X
cat > web/index.html <<'X'
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Order</title><link rel="stylesheet" href="style.css"></head>
<body><main><h1>Order <span id="id"></span></h1><table id="lines"></table><button id="pay">Pay</button><p id="status"></p></main><script type="module" src="order.js"></script></body></html>
X
cat > web/style.css <<'X'
main { max-width: 40rem; margin: 2rem auto; font-family: system-ui; }
#pay { position: absolute; right: -20px; }
X
cat > web/order.js <<'X'
const id = new URLSearchParams(location.search).get("id");
document.querySelector("#id").textContent = id;
document.querySelector("#pay").addEventListener("click", async () => {
	document.querySelector("#status").textContent = "Paying";
	await fetch(`/orders/${id}/pay`, { method: "POST" });
});
X
cat > .github/pull_request_template.md <<'X'
## Why

## What changes

## Verification
X
cat > .github/ISSUE_TEMPLATE/task.md <<'X'
---
name: Task
---

## Goal

## Done when
X
G="git -c user.name=dev -c user.email=dev@example.com"
git init -q -b main . && git add -A && $G commit -qm "Add the order service"
git checkout -q -b feat/partial-refunds
cat > src/refunds.ts <<'X'
// This function calculates the refund
// It takes the paid amount and the refunds
export function refundable(paid: number, refunds: any[]): number {
	// Loop over all of the refunds
	let total = 0;
	for (const refund of refunds) {
		// Add the refund to the total
		total += refund.amount as number;
	}
	try {
		// Return the difference
		return paid - total;
	} catch (e) {
		// Something went wrong
		return 0;
	}
}

// Legacy helper, kept for now
export function refundableOld(paid: number, refunds: any[]): number {
	return refundable(paid, refunds);
}
X
cat > tests/refunds.test.ts <<'X'
import { expect, test } from "vitest";
import { refundable } from "../src/refunds";

test("works", () => {
	expect(refundable(10, [])).toBeDefined();
});
X
git add -A && $G commit -qm "wip partial refunds"
