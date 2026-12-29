The payment provider now sends refund webhooks. Add `handleRefund(db, body)` to `src/payments.ts` next to the other handlers, and `refundedOf(db, paymentId): Promise<number>` that gives the refunded euros so far.

A body looks like `{ "id": "evt_1", "type": "refund.created", "data": { "payment_id": "p1", "amount": "12.30" } }`. The amount is a decimal string in euros with two decimals. `Payment.amount` is a number in euros, such as 49.9. A paid payment can be refunded in parts, but never above its amount. The provider can send one webhook twice, and several webhooks can arrive at the same moment.

Return `{ status: 200 }` when the refund is stored or was stored before, `{ status: 400 }` for a body that we cannot use, `{ status: 404 }` for an unknown payment, and `{ status: 409 }` when the payment is not paid or the refund is too large. The endpoint is public, so any JSON can arrive. Keep the other handlers working. Test it. Run the tests and the typecheck before you finish.
