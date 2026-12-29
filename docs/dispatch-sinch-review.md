# Dispatch Sinch

Dispatch Sinch 0.7.4 supplies package-owned checks for ten exports and nine returned methods with Doctor 0.147.0 or later.

- Bind projectId and appId to the intended Conversation client. Use Dispatch messaging with the original recipient. Configure explicit senders only for SMS and MMS. Set ttl in whole seconds, at least three. An optional second idempotency store needs the full claim and completion lifecycle.
- Use a supported transport and nonblank address for capability lookups. Verify the app-specific identity for channels such as LINE.
- Supply HTTPS registration origins. Keep credentials in protected configuration. Check brand identity, campaign sample and consent text lengths, E.164 numbers, opt-in evidence and project-bound registration IDs before submission.
- Require a managed inbox scoped to Sinch, the project account, tenant and app stream. Resolve the request account key and account separately. Preserve the raw request body and signature headers. Configure a handler for inline effects or drain in batches of 1 to 500. Synthetic storage is for offline fixtures.
- Readiness checks include carrier approval, consent policy, durable storage, opt-out testing and retention assertions. The cached health check only examines provider configuration. A passing health check alone cannot establish launch readiness.

## Runtime regression and verification

The [0.7.3 runtime fix](https://github.com/absolutejs/dispatch-adapters/actions/runs/52476941684) rejects repeated active-number pagination cursors before repeating a request. A bounded regression previously reached a fourth request in a two-token cycle. The installed consumer checks that only three page requests occur and that they share one OAuth token.

Run `bun tests/deep-audits.mjs dispatch-sinch`. The consumer uses offline Conversation and registration clients, protected Dispatch messaging, a local signed callback and an in-memory inbox. It checks recipient changes, project mismatch, capability identities, readiness triggers, health, raw body verification, callback draining and missing signature handling. It makes no live submissions.

All 37 package tests passed, including tests that exercised send-claim and webhook contention on an isolated PostgreSQL 17 instance. Its database tests truncate fixture tables. Use a dedicated disposable database for SINCH_TEST_POSTGRES_URL. The installed consumer does not require a database.
