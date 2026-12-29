# Metering 0.10 review

Run `bunx @absolutejs/doctor --metering --production` from the consumer root. Doctor reads the installed version and scans source without evaluating it. Earlier versions receive migration guidance.

- Configure a durable ledger. Remove legacy snapshots and sink wiring. Review literal cumulative limits, rolling dimensions, duplicate windows, destination IDs, delivery guarantees and timeouts.
- Configure the reporter with tenant and source identity, a token, a secure endpoint and explicit durable collector deduplication. Batch size must fit the pending capacity. Attach a reporter when using the Elysia integration.
- A dynamic value can produce a skipped check. Verify persistent volume mounts, schema and transaction isolation, restart behavior, authorization and receiver guarantees independently. A declared guarantee alone cannot establish durable behavior.

See the [migration guide](https://github.com/absolutejs/metering/blob/8c0e3d09a56cb005e6d8959a92d23b38b34f3266/README.md). Exercise the installed CLI with `bun tests/metering-consumer.mjs` after building Doctor. The fixture opens a SQLite file from two successive processes, replays an event, records late usage and checks that the sealed count stays unchanged.

## Package-owned checks and installed evidence

[Metering 0.10.3](https://github.com/absolutejs/metering/pull/8) checks six imports and 19 returned methods in addition to the host review above. Run `bun tests/deep-audits.mjs metering` for the verified archive, 115 source examples, original field probes and installed CLI and runtime checks.

- Use a dedicated persistent database. Doctor checks the transaction interface. A dynamic database handle still needs runtime verification.
- Provide tenant, source, event ID and timestamp for usage. Observations need a process ID and cumulative CPU reading. Keep rolling windows unique per dimension. Use positive rolling limits. A cumulative limit of zero is valid.
- Seal nonempty periods. Include actor, reason and sequence when reviewing an issue. Before confirming or replaying a delivery, verify settlement and match the review token and destination.
- Collector batches default to 100 events with capacity for 1,000. Keep the batch within capacity and at most 10,000. Supply an HTTPS endpoint without embedded credentials, query or fragment. HTTP is accepted for loopback. Preserve the source and cursor on retries.

[Runtime 0.10.2](https://github.com/absolutejs/metering/pull/7) fixes Elysia reporting a returned HTTP 503 as a successful 200. Run `bun tests/deep-audits.mjs --runtime-fixes metering` to replay it. Both releases passed 25 tests, including concurrent producers and worker fencing on an isolated PostgreSQL 18 instance. The installed fixture uses Elysia 2.0.0-rc.0, rejects a mismatched acknowledgement, checks identical retry bodies and verifies the final status without exposing request parameters. No live billing collector was contacted.
