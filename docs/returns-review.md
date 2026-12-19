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
