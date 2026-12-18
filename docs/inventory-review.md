# Inventory review

Commerce 0.40.1-beta.70 adds durable checkout holds for `deny` variants. Before upgrading, [follow the migration](https://github.com/absolutejs/commerce/blob/2f73e70/README.md#migrating-counted-stock-in-beta70). Drain old intents, apply the reservation table and indexes and update all workers. External supplier stock and backorders retain their existing policies.

## Before opening checkout

Run `absolute doctor --commerce --production` or `absolute-doctor --commerce --production` with Doctor 0.37. Use the durable payment service for counted variants. Its default hold lasts 30 minutes. Doctor checks explicit `inventoryHoldMs` values from 1 to 86,400,000, the catalog owner and combined quantities across selected lines where the storefront and cart are statically visible. It cannot inspect a live stock count, a migration or a dynamic cart.

## After payment

Run the [payment reconciliation audit](payments-review.md#reconcile-existing-checkouts) and pass its recent redacted evidence to `absolute doctor --commerce --evidence reconciliation.json`. Any `inventory_review` count fails the check. The buyer paid, but no fulfillment job was created. Keep order identifiers out of evidence. Look them up using the private findings.

1. Verify the payment, order and fulfillment history in the merchant account. An old checkout session can settle after expiry.
2. Recount and restock every missing SKU, or request cancellation and run the refund worker. Never manually insert a fulfillment job.
3. For a reviewed release, use an authorized service with `allowRecovery: true`. Bind the existing order and payment explicitly.

```ts
const outcome = await reconciliation.recover({
  ownerKey, installationId, checkoutIntentId, operatorId,
  expectedReference, expectedInventoryOrderId: order.id
});
```

`inventory_review` means stock still prevents release. `recovered` means the transaction allocated stock, queued fulfillment and recorded the operator. Rerun the audit. Doctor itself never reserves, refunds or releases orders.

The [database regression](https://github.com/absolutejs/commerce/blob/2f73e70/src/drizzle/settlement.test.ts) covers the last unit across eight PostgreSQL connections, lost responses, expiry, failure, late success, duplicate delivery, concurrent operator retries, refund and a multi-item recount.

## Release verification

The published Commerce beta.70 package passed all nine settlement and fulfillment database scenarios, including a disposable PostgreSQL 18 test with eight distinct sessions. One checkout acquired the last unit and seven were rejected before contacting the simulated payment service. Two concurrent operator retries after restocking produced one release event. The tests used simulated provider responses and no live purchases.

The [AbsoluteJS beta.557 publisher](https://github.com/absolutejs/absolutejs/actions/runs/50233663610) built the package separately from the signed local build at `c198ce2`. The registry tarball matched the CI artifact byte for byte (SHA-256 `98ec18e8162eba2956a4e70b1138ce1ca75f065ab4a46a014fd4338cde1daebd`). A fresh app compiled from that artifact ran from its copied executable alone. The published CLI with Doctor 0.37 passed the installed checkout, NMI and fulfillment diagnostics. The local signature covers only the local artifact.
