# Payment dispute review

Use Doctor 0.42 or AbsoluteJS beta.562 with Commerce 0.40.1-beta.76 or newer. Stripe adapter 0.25.1-beta.19 provides the current dispute lookup. [Migrate storefront cases](https://github.com/absolutejs/commerce/blob/1d86fee/README.md#migrating-disputes-in-beta76) and review old adjustments before restarting workers.

Run `absolute doctor --commerce --commerce-stripe --production` or the same flags with `absolute-doctor`. Omit the Stripe flag for other providers. Check that verified dispute events reach the original installation, and investigate failed webhook receipts before relying on an audit. Doctor checks visible review and evidence inputs. It cannot authenticate the caller, provider account or external receipt.

## Audit privately

```ts
const page = await care.auditDisputes({ ownerKey, limit: 25 });
await Bun.write("disputes.json", JSON.stringify(page.evidence));
```

Run `absolute doctor --commerce --evidence disputes.json` within one minute. Keep case details, provider IDs and evidence files private. Empty and partial reports warn. Follow `after: page.next` to null and review every page. Open cases, overdue response windows, unassigned historical cases and unresolved losses require attention. A clean report can include confirmed losses that still block fulfillment.

Check deadlines and submit evidence before the provider cutoff. Commerce rechecks the case and deadline when dispatching queued evidence. Review quarantined submissions and the provider's actual evidence before retrying. A host must monitor failed and in-flight external calls independently.

For an overlap, verify the charge, original currency, prior refunds and exchanges. Confirm only the remaining loss through `reviewDispute`. An oversized unattempted refund requires the exact `withdrawPendingRefundId` and a replacement request with a new key. Never replace a refund already sent to the gateway without reconciliation. A verified late win restores debited points and offsets related shortfalls. Check the [loyalty journal](loyalty-review.md) and [returns](returns-review.md) separately.
