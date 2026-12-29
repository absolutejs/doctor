# Email delivery and mailbox review

Use Doctor in production mode for Email and RAG. Review visible credential leases, tenant and mailbox scope, send and webhook authorization, durable execution, checkpoint acceptance and cursor protection. Dynamic factories need host verification. Parsing helpers only normalize input.

Before upgrading Email to 0.15, stop old workers and reconcile sends, accepted webhook IDs and cursors offline. Require exact business keys, protected Reliability results and independent review evidence. Persist accepted pages with the checkpoint transaction. Exercise duplicate delivery, credential revocation, expired cursors and interrupted receipt storage. Verify that only signed Resend events can deliver content and that authenticated Graph and Gmail hints only wake authoritative sync.

RAG 0.38 requires fresh host leases for live readers. Check broker permission for every provider request. Keep replayable mailbox acceptance separate from indexing and protect retrieved content through the host retention policy.

## Package-owned checks

Email 0.15.4 supplies checks for 18 imports and 14 returned methods with Doctor 0.147.0 or later. Keep tenant, mailbox and provider consistent with the chosen client. Supply fresh lease and authorization callbacks. Mailbox readers allow 1–500 records per page. Use TLS for IMAP and a validity and UID pair for its cursor. Scope Graph continuation URLs to the original mailbox. The runtime checks the exact path.

- Check Gmail history and search page budgets and Graph delta folder settings. Bound verification lookups to 1–100 candidates. Doctor checks configuration only and reads no mailbox content.
- Inspect checkpoint revision, page acceptance, cursor protection and approval callbacks together. Keep an expired page empty. A reset needs an operator, reason, evidence and explicit baseline.
- Supply a bracketed message ID and 1–20 recipients. Keep a thread ID paired with the parent message identity. The Gmail send path needs approval and durable execution. Webhook bindings must match their owner and provide the selected provider's verification configuration.
- Runtime review still needs credential revocation, delivery reconciliation, storage guarantees and proof that authorization and signature validation run against the intended tenant.

## Mailbox regressions

Four tests failed before the [0.15.3 runtime release](https://github.com/absolutejs/email/actions/runs/52485159480). Oversized Gmail and Graph pages now fail before message detail requests. Gmail rejects malformed page tokens. Graph compares the next link with the actual request even on the first page. No cursor is advanced on these failures.

Run `bun tests/deep-audits.mjs email` to exercise 98 source examples and an installed consumer. The consumer uses synthetic mailbox responses to check leases, page limits, repeated continuations, IMAP TLS rejection, MIME construction, durable send admission, checkpoint review and health. The regular package suite passed 119 tests. The PostgreSQL opt-in also passed in the six-test managed suite with a disposable PostgreSQL 18 instance. No live mailbox was read and no email was sent.
