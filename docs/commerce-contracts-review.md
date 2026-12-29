# Commerce diagnostics in Doctor 0.145

Run `absolute-doctor --all --production` or use the package flags below. The [tracker](completeness.md) links the five pins to their handlers and tests. The review covers 16 root exports and 10 returned methods. These are static checks. A skipped result means Doctor could not resolve part of the input.

## Commerce 0.40.1-beta.85

Use `--commerce`. For `resolveStorefrontCart`, supply an active catalog, active listings and available variants. Use 1–100 lines with integer quantities of 1–1,000. Doctor sums quantities across lines referring to the same variant when inventory policy is deny. A listing base price takes precedence. Otherwise the variant currency must match the catalog. Prices and the subtotal must fit safe integer cents.

For `evaluateSupplierStock`, supply a positive quantity, a sale flag and a policy for uncertain stock. Set a positive freshness window. A reading becomes stale exactly at that age. For `inventoryObservation`, check the SKU, availability, quantity, transport and source time. The package discards future or malformed observation timestamps. When refreshing inventory, supply a lookup and persistence callback and keep concurrency between 1 and 16.

The scanner can inspect 100 literal cart lines. Unresolved spreads and large nested catalogs may require review. Validate customization, current prices, reservations and supplier responses in the application. The [earlier Commerce review](commerce-review.md) covers checkout and provider wiring.

## Commerce Barcodes 0.1.1

Use `--commerce-barcodes`. Enter numeric input for check-digit calculation. For SSCC creation, provide 17 digits across the company prefix and serial reference before the check digit. UPC-A requires 12 digits, EAN requires 8 or 13 and GTIN selection accepts 8, 12, 13 or 14. Doctor checks the GS1 modulo-10 digit.

For element arrays and parenthesized strings, Doctor checks the supported identifiers, fixed and variable lengths, numeric fields and the check digits on AI 00, 01 and 02. For example, `(01)00012345600012(10)LOT` is valid at this pin. Check actual date semantics, identifier ownership and scanner behavior separately.

## Browser and ZPL adapters 0.1.1

Use `--commerce-barcode-adapter-browser` or `--commerce-barcode-adapter-zpl`. Both check render and print requests for the document, positive dimensions and copy count, template version, text fields, barcode data and idempotency key. Provide a transport to deliver output. Without one, a print call returns accepted for manual handling. Browser rendering requires the BWIP peer.

ZPL uses 203 DPI by default. Check that the rounded dimensions are at least one printer dot. **ZPL prints only the first three detail fields and replaces caret, tilde and underscore with spaces in barcode values.** Doctor warns about these transformations. Verify printed content, device encoding, delivery and scanner readability on the actual equipment.

## Commerce Machines 0.3.0-beta.5

Use `--commerce-machines`. Supply the store as the first argument of `createBridgeHandlers` or `createBridgeSync` and the authentication callback and limits in the second. Configure positive claim, heartbeat and retention limits. Job targets must match their action kind. A successful report requires a detail string and a failed report requires an error string. Include machine ID, timestamps, event kind and reading state in telemetry. The bridge filters invalid events and may accept only part of a batch.

Verify token handling, job ownership, retries, storage durability and delivery with the deployed bridge. Doctor never sends jobs or checks physical machine state during this review.

## Reproduction

Run `bun test tests/agentExecution.test.ts tests/reviews.test.ts`, then `bun run build`, `bun tests/commerce-contracts-consumer.mjs` and `bun tests/commerce-consumer.mjs`. Set `DOCTOR_SPEC=0.145.0` to test npm. The [runtime fixtures](../tests/commerce-contracts-runtime.mjs) use a local catalog, string renderers, an in-memory bridge and a simulated ZPL transport. They make no purchases and contact no equipment.

## Release verification

[Doctor 0.145.0](https://github.com/absolutejs/doctor/commit/b7f977ed6f08b11906d8a052471228c983dd1586) passed 656 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/52436761852). The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/52436761952) rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4617661604). The unsigned local archive, CI artifact and public npm download matched byte for byte. The verified SHA-512 digest is in [coverage.json](coverage.json).

Fresh installs passed the five focused CLI and runtime fixtures, 26 Commerce API cases, the historical Commerce consumer and 103 earlier API cases. Regression checks covered 265 manifests, 459 broken calls, four CLIs, 1,167 peer outcomes, 145 import pairs and 39 method pairs.
