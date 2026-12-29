# Commerce Operations Procurement provider audit

[Procurement 0.2.4](https://github.com/absolutejs/commerce-operations/commit/6c36f9eb30e344ffab2a34ce960ec6dfdae4303b) ships the provider for Doctor 0.147.0 and later. Run `absolute-doctor --package @absolutejs/commerce-operations-procurement --production`. The package has no peer requirements. The adapter uses Fetch, request timeouts and Web Crypto.

## Delivery and recovery

Use credential-free HTTPS endpoints without fragments. Set `statusUrl` on the same origin as `url` to enable receipt inspection. Keep tokens in server configuration. Use a stable idempotency key of 1–200 printable ASCII characters without spaces. Preserve the original reference and serialized payload. Match cXML to `text/xml` and X12 to `application/edi-x12`.

If the submission response is lost, inspect the original document. A matching receipt binds the key, reference, kind and digest to a vendor result. Check the result status too. An unsupported, conflicting or unavailable lookup leaves the outcome unresolved. Reconcile it with the vendor before retrying.

## Document builders

**Upgrade to 0.2.4 for corrected cXML totals.** Version 0.2.3 emitted a zero total even for priced items. The new builder sums exact quantity times decimal unit price for each line. It preserves precision without assuming a particular currency scale. It does not add charges outside those lines. Doctor rejects malformed decimal prices.

Reconcile outstanding orders using their original payloads. Rebuilding a previous order changes the receipt digest when the total changes. Verify the complete document with the supplier before sending orders. Specify the intended deployment mode, which defaults to test. Keep the shared secret outside source. Doctor flags blank item fields, empty lists and nonpositive quantities.

The X12 builder removes embedded asterisks and tildes. Review any delimiter warning against the partner mapping. Each segment needs an identifier. Doctor cannot certify a transaction set, currency, tax treatment, document schema or vendor acceptance.

## Evidence

The [source fixtures](../tests/provider-cases.json) cover the four public functions and both adapter methods. The [installed consumer](../tests/commerce-operations-procurement-consumer.mjs) checks XML escaping and totals, X12 delimiters, same-origin enforcement, invalid keys and a simulated lost reply. It verifies one POST followed by two GETs. A changed payload conflicts and receipt metadata stays out of the returned result. No actual order is submitted.
