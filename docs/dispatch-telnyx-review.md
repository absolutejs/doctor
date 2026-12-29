# Dispatch Telnyx

Telnyx 0.7.7 supplies checks for ten entry points and eight returned methods with Doctor 0.147.0 or later.

- Configure an account ID, UUID messaging profile and HTTPS webhook. Protected sends require Dispatch authorization. Use a host queue for scheduling. Inspect or cancel an existing scheduled message by its ID.
- Supply an agent and E.164 number for capability lookup. Check that the intended enabled RCS agent is attached to the requested profile. Readiness also requires explicit launch assertions including RCS approval when configured. The cached health check covers live configuration only.
- Collect HTTPS evidence URLs for the brand and campaign. Include the opt-in workflow before submission. Toll-free registration also needs business registration details, opt-in workflow, production message content and use case summary.
- Bind the managed inbox to the Telnyx provider, tenant, account and stream. Authenticate the original raw body with its timestamp and signature. Restrict synthetic stores to offline tests.

## Runtime regressions

Three tests failed before the [0.7.6 runtime fixes](https://github.com/absolutejs/dispatch-adapters/actions/runs/52478872298). An absent campaign workflow now fails before creating a brand. Readiness matches SDK agent_id and profile_id or legacy id and messaging_profile_id, and rejects a disabled agent. Scheduled retrieval reads consistent per-recipient statuses when no top-level status is present. Mixed statuses remain pending.

Run `bun tests/deep-audits.mjs dispatch-telnyx`. The installed consumer uses Dispatch 0.14.6 and offline clients shaped against Telnyx 7.35.0. It verifies protected single-attempt sends, registration ordering, scheduling, capability lookup, readiness, health, body integrity and duplicate callback handling with an ephemeral signing key. No live carrier or account was contacted.

All 40 package tests passed, including two PostgreSQL 17 contention tests. Use a disposable database for TELNYX_TEST_POSTGRES_URL because the package tests truncate fixture tables.
