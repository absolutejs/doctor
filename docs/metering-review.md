# Metering 0.10 review

Run `bunx @absolutejs/doctor --metering --production` from the consumer root. Doctor reads the installed version and scans source without evaluating it. Earlier versions receive migration guidance.

- Configure a durable ledger. Remove legacy snapshots and sink wiring. Review literal cumulative limits, rolling dimensions, duplicate windows, destination IDs, delivery guarantees and timeouts.
- Configure the reporter with tenant and source identity, a token, a secure endpoint and explicit durable collector deduplication. Batch size must fit the pending capacity. Attach a reporter when using the Elysia integration.
- A dynamic value can produce a skipped check. Verify persistent volume mounts, schema and transaction isolation, restart behavior, authorization and receiver guarantees independently. A declared guarantee alone cannot establish durable behavior.

See the [migration guide](https://github.com/absolutejs/metering/blob/8c0e3d09a56cb005e6d8959a92d23b38b34f3266/README.md). Exercise the installed CLI with `bun tests/metering-consumer.mjs` after building Doctor. The fixture opens a SQLite file from two successive processes, replays an event, records late usage and checks that the sealed count stays unchanged.
