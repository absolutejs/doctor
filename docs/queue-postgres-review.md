# Queue Postgres audit

Run `bun tests/deep-audits.mjs queue-postgres` for 162 source examples and an installed PGlite fixture. Use `bun tests/deep-audits.mjs --runtime-fixes queue-postgres` for the earlier storage patch.

## Wiring and lifecycle

- Pass a schema map and either a postgres.js client, a Neon WebSocket pool or the corresponding connection string. A supplied driver takes precedence. Keep passwords out of source. Use the Drizzle entry point to avoid loading both optional drivers.
- Supply an asynchronous journal query returning rows. Scope reads and scans to a tenant. Set a bounded scan limit and keep initial admission separate from later grant spending. Use the previous serialized state for conditional commits.
- Set a worker ID, a clock and a nonnegative claim limit. An empty kind list selects nothing. Complete and fail worker attempts using the current claim token. Review unguarded legacy transitions in production.
- Use positive lease durations and attempt budgets. Validate list status, offset and limit before querying.

## Release evidence

[Runtime 0.3.6](https://github.com/absolutejs/queue-adapters/pull/10) fixes two regressions reproduced against PostgreSQL 17. If a conflicting job finished between admission and lookup, the caller could receive an ID that never existed. Admission now retries up to three total attempts and throws on repeated churn. Retry that error with the same idempotency key. Cancel, retry and legacy completion and failure clear old claim metadata.

[Provider 0.3.7](https://github.com/absolutejs/queue-adapters/pull/11) checks eight imports and 42 factory and method combinations. Both builds passed all 26 tests against disposable PostgreSQL 17 with postgres.js, Bun SQL and a loopback Neon WebSocket bridge. The installed Drizzle fixture uses Queue 0.14.0, Elysia 2.0.0-rc.0 and PGlite without either optional driver. It exercises tenant isolation, conditional journal updates, the conflicting insert race, cancellation and stale completion. No hosted Neon branch or production migration was involved.
