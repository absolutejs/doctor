# Commerce Operations Procurement provider audit

[Procurement 0.2.3](https://github.com/absolutejs/commerce-operations/commit/2aaaa0b532b5900173726e957b23567aac0955ea) ships the provider for Doctor 0.147.0 and later. Run `absolute-doctor --package @absolutejs/commerce-operations-procurement --production`. The package has no peer requirements. The adapter uses Fetch, request timeouts and Web Crypto.

## Delivery and recovery

Use credential-free HTTPS endpoints without fragments. Set `statusUrl` on the same origin as `url` to enable receipt inspection. Keep tokens in server configuration. Use a stable idempotency key of 1–200 printable ASCII characters without spaces. Preserve the original reference and serialized payload. Match cXML to `text/xml` and X12 to `application/edi-x12`.

If the submission response is lost, inspect the original document. A matching receipt binds the key, reference, kind and digest to a vendor result. Check the result status too. An unsupported, conflicting or unavailable lookup leaves the outcome unresolved. Reconcile it with the vendor before retrying.

## Document builders

**The cXML builder emits a zero order total even for priced items.** The production check warns for visible positive prices. Verify the complete document with the supplier before sending orders. Specify the intended deployment mode, which defaults to test. Keep the shared secret outside source. Doctor flags blank item fields, empty lists and nonpositive quantities.

The X12 builder removes embedded asterisks and tildes. Review any delimiter warning against the partner mapping. Each segment needs an identifier. Doctor cannot certify a transaction set, currency, tax treatment, document schema or vendor acceptance.

## Evidence

The [source fixtures](../tests/provider-cases.json) cover the four public functions and both adapter methods. The [installed consumer](../tests/commerce-operations-procurement-consumer.mjs) checks XML escaping and totals, X12 delimiters, same-origin enforcement, invalid keys and a simulated lost reply. It verifies one POST followed by two GETs. A changed payload conflicts and receipt metadata stays out of the returned result. No actual order is submitted.
