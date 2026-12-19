# Discount review

Use Doctor 0.38 with Commerce 0.40.1-beta.71 or later. Complete the [discount migration](https://github.com/absolutejs/commerce/blob/9767169/README.md#migrating-discounts-in-beta71) before exposing codes. Assign an owner and uppercase currency to each existing code. Keep the global code key, generated campaign identity and prior use count intact.

Run `absolute doctor --commerce --production` or `absolute-doctor --commerce --production`. Doctor checks visible benefit definitions, counts, explicit expiry comparisons, conflicting inputs, checkout wiring and reviewed recovery. It cannot see database contents or guarantee capacity. The standalone checkout helper cannot reserve a use.

## Diagnose a paid order without a job

Save fresh, redacted [checkout evidence](payments-review.md#reconcile-existing-checkouts) and run `absolute doctor --commerce --evidence reconciliation.json`. A positive `discount_review` count fails. Never include coupon codes, customer data or order identifiers in this file.

1. Use private audit findings to identify the order. Verify the original campaign, owner, currency, amount paid, current benefit, expiry, capacity and fulfillment history.
2. If the merchant authorizes honoring the offer, correct capacity or eligibility on the original campaign. Use a service with `allowRecovery: true` and an authorized operator. Otherwise request cancellation and run the refund worker.

```ts
const outcome = await reconciliation.recover({
  ownerKey, installationId, checkoutIntentId, operatorId,
  expectedReference, expectedDiscountOrderId: order.id
});
```

3. Recheck the outcome. A continuing `discount_review` blocks fulfillment. An `inventory_review` means the discount was consumed but stock still needs [separate review](inventory-review.md). Never submit both review IDs together. A confirmed refund preserves any consumed use.

The [database tests](https://github.com/absolutejs/commerce/blob/9767169/src/drizzle/settlement.test.ts) exercise the last remaining use on eight connections, release on failure, campaign changes, exact totals, expiry, delayed settlement, recovery and refund.

## Release verification

Commerce beta.71 installed from npm passed 11 database scenarios with 303 assertions, including independent inventory and discount races on eight PostgreSQL sessions. One checkout reserved the last campaign use, seven were rejected and the winning retry reused its checkout. Two operator retries yielded one redemption event. Verified cancellation left the consumed count unchanged. Provider responses were simulated.

The [AbsoluteJS beta.558 publisher](https://github.com/absolutejs/absolutejs/actions/runs/50429634178) built separately from the signed local build at `5fb97ff`. The npm download matched the CI package byte for byte (SHA-256 `72fa4011470c5078fc3ce6c94ef8b547e3ef730ca48588b07996a9f1eaae32c7`). A fresh app ran from its copied executable alone. The published CLI with Doctor 0.38 passed the installed checkout, NMI and fulfillment diagnostics. The local signature covers only the local artifact.
