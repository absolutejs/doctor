# Return and exchange review

Use Doctor 0.41 or AbsoluteJS beta.561 with Commerce 0.40.1-beta.75 or newer. [Migrate storefront cases](https://github.com/absolutejs/commerce/blob/8d4a75c/README.md#migrating-returns-and-exchanges-in-beta75) before reopening writes. Reconcile previous refunds, inventory changes and replacement shipments before assigning any historical units.

Run `absolute doctor --commerce --production` or `absolute-doctor --commerce --production`. Doctor checks visible case arguments, distinct line indexes, quantities, restock decisions and payment reader wiring. The host must authenticate operators, verify physical receipt and supply a trusted replacement storefront and independent provider lookup.

## Check cases privately

```ts
const page = await care.auditReturns({ ownerKey, limit: 25 });
await Bun.write("returns.json", JSON.stringify(page.evidence));
```

Run `absolute doctor --commerce --evidence returns.json` within one minute. Only a complete, nonempty page with no conflicts passes. Empty and partial pages warn. Follow `after: page.next` until null and review every page. Keep findings, customer identities, provider references and gift card codes private. Doctor validates the shape, freshness and counts of the supplied report. It cannot authenticate the report or verify physical inventory.

For unassigned claims, use `assignReturn` after checking the historical order and assigned units. For stale approvals (seven days by default), review stock commitments, outstanding receipts and any pending refund action. An approved, uninspected exchange can be cancelled to release stock. Never cancel solely because a timer elapsed. For missing or incomplete exchanges, reconcile provider payments, original references, inventory and gift card issuance before retrying. A verified upgrade needs the original merchant and installation, case ID, exact amount, payment ID, currency and paid status. Retry with the original references.

## Release verification

The [installed Commerce database suite](https://github.com/absolutejs/commerce/blob/8d4a75c/src/drizzle/settlement.test.ts) passed 15 scenarios and 655 assertions, including eight independent PostgreSQL connections. Five additional inventory runs passed. Concurrent requests for one unit produced one claim. Retried inspections restored stock once. An active checkout hold blocked the replacement. Cancellation released it. Invalid upgrade receipts, reused payment IDs and duplicate fulfillment references failed. Eight downgrade retries returned the same gift card. A smaller inspected refund closed the claim. The tests used simulated payment and fulfillment inputs. No live charges or shipments occurred.

The Doctor CLI failed a report with one unassigned case and passed the same three cases after assignment. Only aggregate counts were supplied. The compiled framework acceptance app ran from its copied executable alone.

The npm archives matched their respective CI packages byte for byte. SHA-256 digests follow.

| Package | Digest |
| --- | --- |
| [Commerce beta.75](https://github.com/absolutejs/commerce/actions/runs/50440077840) | `ddb90062f767d5a9813ad89c7d6390681d8a39bb7615144c17d44fdd117f9809` |
| [Doctor 0.41.0](https://github.com/absolutejs/doctor/actions/runs/50440265248) | `70e841456b51d1848ffac056bb6798475e95490a35845601de1d87b23dfc9197` |
| [AbsoluteJS beta.561](https://github.com/absolutejs/absolutejs/actions/runs/50441628070) | `a1d42c3e5a94824ef0af714b5c80bb92791d6fdde01623a238f6a40018bb7f50` |

The local signed build at `f69096b` covers the local artifact only. The publisher built the npm archive independently.
