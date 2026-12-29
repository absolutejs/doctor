# Dispatch Twilio

Twilio 0.10.6 provides checks for 22 entry points and 12 returned methods with Doctor 0.147.0 or later.

- Bind AC account and MG Messaging Service SIDs to the sender. Configure a credential-free HTTPS callback or use local HTTP for development. Keep validity between 1 and 36,000 seconds. Send through Dispatch authorization. Verified sending also needs credential retrieval and capture storage.
- Configure HTTPS intake with an account resolver for form callbacks or a token resolver for Event Streams. Bind the managed inbox to the tenant, account, stream and provider. Use `twilio` for callbacks and `twilio-events` for CloudEvents. Managed drains take 1–500 records. Use synthetic stores only in isolated tests.
- Stop writers before importing pending records. Record the reviewer, rationale and evidence. Independently verify the original event and absence of prior effects, and audit each decision.
- Check readiness against durable storage and operator assertions. Live inspection obtains registration state from the service. RCS requires additional approval and opt-out evidence. Registration checks cover SID families, campaign lengths, sample counts, toll-free inquiry data and HTTPS evidence. These checks cannot establish consent, carrier approval or legal compliance.

## Runtime regressions

Six tests failed before the [0.10.5 runtime fixes](https://github.com/absolutejs/dispatch-adapters/actions/runs/52480162954). Memory recovery now skips released and expired delivery claims superseded by later progress while preserving retries of the latest status. Both memory inboxes enforce the PostgreSQL batch range of 1–1,000. Scheduled inspection and cancellation reject a response for a different message SID. A rejected cancellation response still requires reconciliation with the provider.

Run `bun tests/deep-audits.mjs dispatch-twilio` for 93 source examples and the installed consumer. Dispatch 0.14.6 protects a mock SMS send. Twilio SDK 6.0.2 signs synthetic form callbacks and JSON CloudEvents. Tests reject a bad signature and a changed body, suppress duplicates, and check scheduling, recovery, readiness and health. No carrier requests were made.

All 73 package tests passed, including three PostgreSQL 17 concurrency tests. Use a disposable database for `TWILIO_TEST_POSTGRES_URL` because those tests truncate fixture tables.
