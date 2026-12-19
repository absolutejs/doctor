# Reliability transactions and webhook recovery

Reliability 0.2 owns the validation and delivery state transitions. Its manifest describes a library with no global settings. The contract 1 provider bundles Doctor's source scanner and imports the same scope, identity, lease and connection rules as the runtime. Use `absolute doctor --reliability` or `absolute-doctor --reliability` in a project that directly installs the package.

```ts
import {
  createPostgresIdempotentOperationStore,
  createPostgresTransactionRunner,
} from "@absolutejs/reliability";

const runner = createPostgresTransactionRunner(pool);
const operations = createPostgresIdempotentOperationStore(runner);
const claim = await operations.begin({
  scope: { namespace: "notifications", tenant: "sample", key: "send-1" },
  leaseMs: 60000,
  fingerprint: payloadFingerprint,
});
```

A literal query-only pool, missing namespace, zero lease or bare event ID in an inbox completion fails review. Supported store method calls must resolve to the package factory. Computed fields and unrecognized wrappers need runtime verification. The provider omits payloads, identifiers and fingerprints from findings. It does not connect to the pool, run the application, authorize reviews or inspect a live schema.

## Runtime checks

- Check out a single client. Confirm the driver can discard an unusable connection after rollback or commit failure. Verify migrations and pool ownership in the target environment.
- Record execution before any external operation. After a handler error, loss of completion acknowledgement or expired execution, inspect the durable result. A committed completion stays completed. Otherwise reconcile uncertain work before allowing another attempt.
- Stop every legacy worker before migrating. Apply `WEBHOOK_INBOX_POSTGRES_MIGRATION_0_2` once in a transaction. Review unfinished legacy events through an authorized operator path. Scope drains and retention to the intended provider and streams. Purge only after the provider retry horizon.
- For a reviewed replay, verify all external writes, consent changes and batch members. Ensure old workers have stopped. Bind the decision to the exact review ID with an authenticated actor and reason. Use the same handler and consent policy on recovery.

## Verification

Run `DOCTOR_SPEC=0.44.0 bun tests/reliability-consumer.mjs` and repeat with `ABSOLUTE_SPEC=0.20.0-beta.564`. This exercises installed exports, aliases, valid and broken calls, redaction, unknown values, metadata-only mode and unrelated code. The package's recovery tests use memory by default. Set `RELIABILITY_TEST_PORT` and `RELIABILITY_TEST_PASSWORD` for a disposable local PostgreSQL instance. Tests create and remove a random schema. Run adapter contention tests only in disposable databases because they truncate their test tables.

See the [Dispatch review](dispatch-review.md) for adapter checks.
