# Fulfillment reconciliation

Doctor 0.36 and AbsoluteJS beta.555 check declared dependencies and supported call sites without running your application. Use only the flags for packages installed directly in the project.

| Package                 | Flag                                | What to review                                                                                 |
| ----------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| Commerce 0.40.1-beta.69 | `--commerce`                        | Worker identity, lease settings, production credentials, account selection and recovery inputs |
| CustomCat 0.6.20-beta.9 | `--commerce-customcat`              | Merchant order ID, quantity, sandbox, timeout and API key                                      |
| Dubow 0.2.0-beta.3      | `--commerce-dubow`                  | Customer and contact IDs, procurement type, PO and numeric provider lookup                     |
| EasyPost 0.19.19-beta.6 | `--commerce-easypost`               | Shipment and rate IDs, explicit purchase and recovery                                          |
| Procurement 0.2.0       | `--commerce-operations-procurement` | Same-origin receipt endpoint, document kind, content type and retry key                        |

## Migrate existing workers

Upgrade workers together and drain older workers before resuming the queue. Use the same provider ID as the enabled account. Provide `installationFor(order)` to select an account when multiple installations are enabled. Retain the same unique merchant ID through every observation. Older ambiguous retry jobs with a persisted installation and request go through readback. Never clear these records to force a second submission.

```ts
const page = await service.audit({ ownerKey, limit: 10 });
await Bun.write("fulfillment.json", JSON.stringify(page.evidence));
```

Run `absolute doctor --commerce --evidence fulfillment.json` within one minute of starting the page. Continue with `after: page.next` until null. Each page checks up to 50 jobs serially. Keep findings and tracking details private. Empty, pending and partial reports warn. A conflict, stalled job, failed order, unavailable provider or outstanding recovery fails. Only a complete nonempty page of matches passes. Evidence is a host report. Doctor does not contact suppliers or authenticate reports.

Use `service.inspect({ownerKey, jobId})` before intervening. Retry only preflight failures. After a lost response, check the order content, destination and history with the supplier. A matching ID alone cannot prove those details. Only an authorized operator should use a separate service with `allowRecovery: true` and call `recover({ownerKey,jobId,operatorId,expectedExternalOrderId,expectedProviderOrderId})`. It rechecks the provider before applying the result and stores operator identity and time. A missing or conflicting lookup leaves the uncertain job for manual review.

CustomCat requires an echoed merchant ID. Dubow reads one authenticated order by PO or numeric ID. Partial shipment stays open. Existing providers with only `getOrder` still support polling by retained ID. Without a retained ID they need `getOrderByExternalId` for recovery.

## Labels and procurement

Persist the shipment ID and chosen rate ID before buying. EasyPost rejects a missing rate. Use `inspectLabel({shipmentId,rateId})` after a timeout and reuse a matched label. Never repeat a cheapest-label purchase to check the first one. Serialize purchases in your application.

Configure the procurement partner to deduplicate the idempotency header and implement the [receipt contract](https://github.com/absolutejs/commerce-operations/tree/main/procurement). Version 0.2 requires HTTPS and a printable ASCII key without spaces. Use `inspect(originalDocument)` on the exact saved document, including timestamps. A matched receipt with accepted status confirms acceptance. A missing receipt does not authorize retransmission.

The installed-package test is `bun tests/fulfillment-consumer.mjs`. The [Commerce database tests](https://github.com/absolutejs/commerce/blob/e938269/src/drizzle/settlement.test.ts) exercise lease expiry, quarantine, refunds and duplicate PO handling with local fixtures.

## Release verification

For the versions above, an isolated PGlite consumer used the published CustomCat and Dubow adapters with simulated supplier responses. Both started with a quarantined order. Doctor flagged the recoverable order, then accepted fresh evidence after operator recovery. Repeating recovery returned a match. Partial shipment left the order open until the next poll confirmed shipment. Across both runs, the worker made zero submissions. These checks did not use live credentials or purchase anything.

The [AbsoluteJS beta.555 publisher](https://github.com/absolutejs/absolutejs/actions/runs/50222618342) built the package separately from the signed local build at commit `078ce69`. The npm download matched the CI artifact byte for byte (SHA-256 `020e14df75fb7c3b5938ac4fb1fd6d163fe5df7e88f3fdd1c366f9b3a11155b0`). That artifact passed the fulfillment consumer and a compiled app ran from its copied executable alone. The local signature covers only the local build.
