# Loyalty and referral review

Use Doctor 0.40 or AbsoluteJS beta.560 with Commerce 0.40.1-beta.74 or newer. [Follow the migration](https://github.com/absolutejs/commerce/blob/8238883/README.md#migrating-loyalty-in-beta73) before resuming writes. Retire email-only helpers and independent referral jobs. Stop legacy writers before assigning a verified customer, merchant, currency and exact opening balance. Reconcile historical orders separately.

Run `absolute doctor --commerce --production` or `absolute-doctor --commerce --production`. Doctor checks visible helper inputs for old mutations, missing customer scope, identical referral codes, invalid redemptions and missing operator details. A host must authenticate customers, restrict operators, prevent multiple identities, choose sustainable rates and keep reward options separate from shopper input.

## Review balances privately

```ts
const page = await auditLoyalty(db, { ownerKey, limit: 25 });
await Bun.write("loyalty.json", JSON.stringify(page.evidence));
```

Run `absolute doctor --commerce --evidence loyalty.json` within one minute. Keep account IDs, order details, referral codes and card credentials private. A complete nonempty conflict-free report passes. Empty or partial pages warn. Follow `after: page.next` to null for larger merchants. Doctor validates supplied counts and freshness. It cannot verify the origin of a report.

On a conflict, compare private findings with the points journal and `reviewLoyalty`. Pause spending on drift and reconcile before resuming. Confirmed refunds can leave a shortfall on the buyer, referrer or both. Each affected account blocks new redemptions until an authorized operator resolves every shortfall. Use `resolveLoyaltyReview` with verified scope, operator ID, review ID and expected shortfall. Recover from newly earned points or explicitly waive the loss. Check issued cards separately with the [gift card audit](gift-card-review.md).

## Release verification

[Commerce beta.74](https://github.com/absolutejs/commerce/blob/eaa2079/src/drizzle/settlement.test.ts) fixes an intermittent beta.73 race. Two identical registrations could reach the referral code constraint before the customer constraint. The installed beta.74 passed 15 database scenarios with 551 assertions, including eight PostgreSQL sessions. Twelve additional runs each enrolled the same customer concurrently eight times, rejected a different customer reusing the code, and awarded one bonus across two simultaneous purchases. Mock payments covered discounted, mixed and card-only spend, refund retries, review, recovery and waiver. No live funds moved.

[Doctor 0.40.0](https://github.com/absolutejs/doctor/actions/runs/50436382066) accepted aggregate evidence from the installed Commerce audit and failed a deliberately inconsistent points balance. Fresh standalone and framework installs passed checkout, NMI and fulfillment diagnostics.

The npm downloads matched their CI archives byte for byte. SHA-256 digests follow.

| Package | Digest |
| --- | --- |
| [Commerce beta.74](https://github.com/absolutejs/commerce/actions/runs/50436784632) | `c4598ba1c99c5d08205e224f3b8bdda64b3be5271e370b7d9f51acd9b4818443` |
| Doctor 0.40.0 | `4915b0f73c1fa3c0fd105f1fe47bb1b314a0f0984a7474928cfe405ce8522f86` |
| [AbsoluteJS beta.560](https://github.com/absolutejs/absolutejs/actions/runs/50437642812) | `608a3cb7fc17544da4217860c103e837f55fe5159663dc424b33b41f9576e413` |

The signed local build at `e93fe75` covers the local artifact only. CI built the published package separately. Its compiled acceptance app ran from a copied executable alone.
