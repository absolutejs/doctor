# Logs buffering, sinks and shutdown

Run `absolute doctor --logs` or `absolute-doctor --logs` with Logs 0.3. The 0.2 manifest exposed the sink slot and three factories. It omitted the memory sink. A negative memory limit could keep eviction running even after the FIFO emptied. The old logger could also close while waiting for trace lookup, and a failed file rotation could go unnoticed.

The [Logs provider](https://github.com/absolutejs/logs/blob/93f4ff5/src/diagnostics.ts) uses Doctor's source scanner and the same validation rules as the logger. The manifest describes all four built-in sinks. Doctor checks imported calls, including aliases, for invalid levels, callbacks, sink arrays, inline sink methods, memory capacity, rotation settings, pending limits and drain mode. Unknowns can produce skips. Metadata-only mode bypasses source inspection.

```ts
import { createLogger, memorySink } from "@absolutejs/logs";
const history = memorySink({ max: 100 });
const log = createLogger({ sinks: [history], maxPending: 64 });
log.info("Ready");
await log.close();
```

Changing max to -1, passing the memorySink factory without calling it, or setting maxPending to zero fails. History capacity controls retained events. Pending capacity bounds in-flight events across the logger and its children. The host must separately bound event sizes and dependency latency.

## Runtime checks

- Block a sink, fill the queue, then verify newest-event drops, counters and a payload-free callback. The Logs suite exercises 5,000 drops at a limit of two and 2,000 synchronous writes at a limit of one.
- Test actual file permissions and rotation. Verify a failing sink cannot hide successful writes elsewhere. Exercise malformed redaction, serialization failure and delayed trace lookup. Doctor never sends events or opens log destinations.
- Await every flush and close. Handle the sanitized LogDrainError for each interval. If shutdown must continue on delivery failure, explicitly choose best-effort and monitor metrics. Neither mode guarantees a remote receiver persisted an event. Follow the [migration guide](https://github.com/absolutejs/logs/blob/93f4ff5/README.md#migration-from-02).

## Reproduce

Build Doctor and run `bun tests/logs-consumer.mjs`. Repeat with `ABSOLUTE_SPEC=0.20.0-beta.564` to exercise the framework CLI. Set LOGS_SPEC to a candidate tarball for pre-release testing. The test checks 15 invalid calls, valid and dynamic inputs, metadata-only operation, unrelated names, privacy and an installed runtime drain.
