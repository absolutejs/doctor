# Errors Postgres audit

Run `bun tests/deep-audits.mjs errors-postgres` to replay the provider checks and installed consumer against the same npm archive. Doctor reviews three factories and 21 returned operations with 85 examples.

## Store and triage wiring

- The tagged SQL store needs a callable client with an `unsafe` method for fragments and schema setup. A callback alone cannot prove this capability. Use an identifier for the prefix. Decide whether to allow lazy schema creation or supply migrations and disable it.
- The Drizzle store requires transaction, select and update support. Provision both tables before writing. Keep the project and fingerprint together on reads, assignments, state changes and sampled events.
- Triage fixes the project at construction. Its methods take a fingerprint without a second project argument. Check the state, severity, level filters, issue page ceiling and number of event samples. Title exclusions run in SQL. A custom exclusion callback filters the returned page after counting and can leave shorter pages.
- Issue occurrence totals include coalesced occurrences. Sample history and daily event counts reflect the persisted events. Keep these distinct when interpreting the dashboard.

## Runtime and verification

[Runtime 0.6.3](https://github.com/absolutejs/errors-adapters/pull/10) fixes five reproduced failures. Out-of-order writes preserve the earliest time for both single events and groups in both stores. An explicitly empty project or environment filter no longer causes Drizzle to omit the predicate. Omitted filters still allow cross-project queries. Enforce project authorization in the host.

The installed consumer runs the published adapter through a local PGlite tag and Drizzle against the same schema. It checks grouping, severity, regression, explicit filters, release statistics and project-scoped mutations. The opt-in Bun SQL test uses temporary tables in disposable PostgreSQL 18 for JSONB conformance. No production schema or customer data was accessed.

[Provider 0.6.4](https://github.com/absolutejs/errors-adapters/pull/11) ships the checks independently. Each build passed 64 regular tests and the separate PostgreSQL 18 drill. The installed consumer uses Errors 0.14.2. The declaration inventory uses the verified Errors provider pin.
