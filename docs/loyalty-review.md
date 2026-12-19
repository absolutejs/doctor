# Loyalty and referral review

Use Doctor 0.40 or AbsoluteJS beta.560 with Commerce 0.40.1-beta.73 or newer. [Follow the migration](https://github.com/absolutejs/commerce/blob/8238883/README.md#migrating-loyalty-in-beta73) before resuming writes. Retire email-only helpers and independent referral jobs. Stop legacy writers before assigning a verified customer, merchant, currency and exact opening balance. Reconcile historical orders separately.

Run `absolute doctor --commerce --production` or `absolute-doctor --commerce --production`. Doctor checks visible helper inputs for old mutations, missing customer scope, identical referral codes, invalid redemptions and missing operator details. A host must authenticate customers, restrict operators, prevent multiple identities, choose sustainable rates and keep reward options separate from shopper input.

## Review balances privately

```ts
const page = await auditLoyalty(db, { ownerKey, limit: 25 });
await Bun.write("loyalty.json", JSON.stringify(page.evidence));
```

Run `absolute doctor --commerce --evidence loyalty.json` within one minute. Keep account IDs, order details, referral codes and card credentials private. A complete nonempty conflict-free report passes. Empty or partial pages warn. Follow `after: page.next` to null for larger merchants. Doctor validates supplied counts and freshness. It cannot verify the origin of a report.

On a conflict, compare private findings with the points journal and `reviewLoyalty`. Pause spending on drift and reconcile before resuming. Confirmed refunds can leave a shortfall on the buyer, referrer or both. Each affected account blocks new redemptions until an authorized operator resolves every shortfall. Use `resolveLoyaltyReview` with verified scope, operator ID, review ID and expected shortfall. Recover from newly earned points or explicitly waive the loss. Check issued cards separately with the [gift card audit](gift-card-review.md).
