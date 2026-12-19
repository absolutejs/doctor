# Gift cards and store credit

Use Doctor 0.39 and Commerce 0.40.1-beta.72 or newer. This release changes the gift card APIs. [Migrate gift cards and refund actions](https://github.com/absolutejs/commerce/blob/main/README.md#migrating-gift-cards-and-store-credit-in-beta72) before resuming writes. Reconcile legacy cards and assign their exact opening balance, merchant and currency. An owner audit cannot find unassigned cards or verify spending before the opening entry.

Run `absolute doctor --commerce --production` or `absolute-doctor --commerce --production`. Doctor checks visible helper arguments, scoped redemption, spending limits, refund amounts and operator wiring. Never put redeemable codes in source, logs or reports. Dynamic inputs require runtime checks.

## Check balances

```ts
const page = await auditGiftCards(db, { ownerKey, limit: 25 });
await Bun.write("balances.json", JSON.stringify(page.evidence));
```

Run `absolute doctor --commerce --evidence balances.json` within one minute. Only a complete nonempty report without conflicts passes. For larger accounts follow `after: page.next` to null and review every page. Keep individual findings private. A conflict blocks spending. Reconcile the journal, balances and active holds before resuming. This report comes from the host and Doctor cannot authenticate it.

## Handle delayed payments

If the [checkout audit](payments-review.md#reconcile-existing-checkouts) reports `gift_card_review`, the payment did not secure the promised card balance. Check the original provider payment, card balance, outstanding holds and order history. Use authorized reconciliation with the exact expected reference and `expectedGiftCardOrderId` or request cancellation. Review discount, card and inventory exceptions separately. Doctor does not move funds.

## Return money

Use an approved return case and one stable action key. Commerce exhausts the provider portion before restoring card credit. Configure `refundPaymentAmount` when a partial provider refund is possible. Verify the actual amount, currency and refund identity at the gateway. A pending or failed refund must not restore credit. Inspect quarantined actions before authorizing a retry. A retained provider success permits a local restoration retry without a second provider refund.
