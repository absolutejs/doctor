# Dispatch Vonage

Vonage 0.6.4 supplies Doctor 0.147.0 or later with checks for ten entry points and nine returned methods.

- Route sends through Dispatch. Check the account key, optional application UUID, SDK send function, HTTPS callback, per-channel sender defaults and 1–259,200 second lifetime. For WhatsApp read acknowledgements and RCS revocation provide the message ID. RCS lookup also needs an agent and an international number.
- Supply the brand account, country, email, entity type and vertical. Campaign submission requires a brand, account, use case, a description of at least 40 characters, a sample of at least 20 characters and nonempty flow details. Check both registration IDs and any required number linkage before launch.
- Verify the original body with its Bearer JWT and resolve the signing account. Bind managed intake to the Vonage provider, tenant, account and stream. Restrict synthetic inboxes to tests. With a consent ledger, supply a resolver and independently confirm nonempty program scopes for the inbox tenant. Doctor leaves that runtime result pending.
- Check both POST callbacks on the v1 Messages application. Health covers live configuration. Readiness also requires signed webhook, durable inbox, consent, opt-out and registration assertions. These checks cannot prove approval, consent or delivery.

## Runtime regressions

Four tests failed before the [0.6.3 runtime release](https://github.com/absolutejs/dispatch-adapters/actions/runs/52481447598). A response for another brand or campaign now fails the relevant check and its reasons are excluded. Number linking and RCS lookup now reject leading zeroes before making provider calls. Both accept 7–15 international digits with an optional leading plus.

Run `bun tests/deep-audits.mjs dispatch-vonage` for 75 source examples and the installed consumer. Dispatch 0.14.6 authorizes the send. The Vonage server SDK 3.29.0 serializes the outgoing SMS and message controls with HTTP transport intercepted. The consumer checks the approved business key, registration identity, number normalization, RCS, readiness, health, signed synthetic events, body tampering and deduplication.

All 29 package tests passed, including two PostgreSQL 17 concurrency tests. Set `VONAGE_TEST_POSTGRES_URL` only for an isolated test database.
