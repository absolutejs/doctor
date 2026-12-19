# Audit delivery and outbox review

The old Audit implementation could report success after a sink rejected an event. A negative memory limit could also prevent eviction from terminating. Version 0.3 validates settings, isolates snapshots, bounds pending calls and reports required failures to each caller. Never infer one append's result from a change in global metrics.

Run `absolute doctor --audit` or `absolute-doctor --audit`. The package owns runtime validation and a contract 1 provider built on Doctor's source scanner. Checks cover imported logger versus audit sinks, callback shape, memory limits, writer configuration, transaction runners and outbox worker scope. Unresolved expressions can yield skips. Metadata-only mode bypasses provider execution.

```ts
import { createAudit, memorySink } from "@absolutejs/audit";
const tail = memorySink({ max: 100 });
const audit = createAudit({ sinks: [tail], maxPending: 64 });
await audit.append({ kind: "example" });
await audit.close();
```

A negative max, empty array, uncalled sink factory or missing append method fails. This memory example provides process-local history only. Confirm storage durability, redaction and permissions in the running system.

## Migration and evidence

- [Audit migration](https://github.com/absolutejs/audit/blob/6d45e07/README.md#migration-from-02) covers required versus best-effort sinks, partial results, admission failures and paused writers. Retain review records and authorize operators in the host.
- Test a business rollback and duplicate ID conflict. Use the transaction client to stage one immutable outbox row for each tenant, event and destination. Competing workers must claim a row only once. After a started attempt expires, review the destination before confirming or replaying. Separate outbox and webhook tables share Reliability's fencing logic.
- Exercise a failed S3 PUT and stale review. Reinstantiation after a crash requires the durable outbox and stable object mapping. A buffered archive alone is process-local. Verify provider-side retries are disabled and object identity matches the expected bytes.
- Elysia and Dispatch emit observational events. Handle rejected audit appends without repeating an HTTP action or sending another message. Use transactional staging when evidence must commit with the business write.

## Reproduce

Build Doctor and run `bun tests/audit-consumer.mjs`. Repeat with `ABSOLUTE_SPEC=0.20.0-beta.564`. Set AUDIT_SPEC to a tarball for a candidate. The fixture exercises 14 malformed calls, valid and dynamic inputs, package isolation, metadata-only mode, source privacy and installed partial outcomes. Use a dedicated disposable PostgreSQL database for the Audit and PostgreSQL adapter suites via AUDIT_PG_TEST_URL.

Run `bun tests/audit-rollout.mjs` to exercise the published stack with Elysia and Dispatch. Set AUDIT_PG_TEST_URL to a disposable database to include a business transaction, a PostgreSQL destination and an uncertain simulated S3 PUT. The replay must reuse the key and bytes and leave the PostgreSQL destination with a single record. Set AUDIT_PACK_DIR to a directory of candidate tarballs named after each unscoped package to test before publication.

Applications on earlier Drizzle release candidates should update Drizzle together with audit-postgres 0.4.0. Its peer range starts at 1.0.0-rc.6. Replace comparisons against shared appendErrors with per-call handling. Migrate older Dispatch adapters with their corresponding peer-compatible releases. Observe audit failures separately from the message result.
