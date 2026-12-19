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

## Release verification

The [Commerce suite](https://github.com/absolutejs/commerce/blob/1d86fee/src/drizzle/settlement.test.ts) ran against installed npm packages. All 17 database scenarios passed with 768 assertions. Five extra dispute runs used eight PostgreSQL sessions each. The tests covered simultaneous loss notifications, stale events, expired evidence, a held fulfillment job, withdrawal of an unattempted overlapping refund, remaining funds, waived and pending shortfalls, incorrect payment identity and concurrent late-win reviews.

Doctor rejected a report with an open case and accepted two reviewed cases. Only aggregate evidence was shared. The Stripe adapter used simulated HTTP responses, including a charge-only dispute and an incorrect response identity. No live provider funds, evidence or shipments were involved.

The npm archives matched the CI outputs byte for byte. SHA-256 digests follow.

| Package | Digest |
| --- | --- |
| [Commerce beta.76](https://github.com/absolutejs/commerce/actions/runs/50444115205) | `f4583077328722191552333e4dbe6aa278e8ce8cc3bffa1c68093de3a725d1c4` |
| [Commerce Stripe beta.19](https://github.com/absolutejs/commerce-adapters/actions/runs/50443215976) | `d63d5f5ef2b647c907b52709107a7732df26215faaf13d14a9ced4be5b01f171` |
| [Doctor 0.42.0](https://github.com/absolutejs/doctor/actions/runs/50444312064) | `77c9e32eef6a8de088e267aa8e6559e5df3d155a5d25b6564c2d9d42bb7bc7ca` |
| [AbsoluteJS beta.562](https://github.com/absolutejs/absolutejs/actions/runs/50445419186) | `859c00802eaa5ddeea246eb52b02f0806a59b021177d6b70dd5bfea1568cf9d0` |

The local signature at `bcf7837` covers the local artifact. CI built its package separately. The compiled acceptance app ran from a copied executable alone.
