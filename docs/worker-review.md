# Queue and Compute runtime checks

Use Queue 0.10.10 or Compute 0.12.2 and capture diagnostics from the live instance. Inside an Elysia handler use `queue.diagnostics()` from the request context. Keep the report private. Doctor accepts a local regular file of at most 4096 bytes and rejects future timestamps or reports older than 60 seconds. A fresh timestamp cannot authenticate the producer.

## Queue

Worker metrics already track claims, retries and completions. Diagnostics adds the poll mode, registered handler count, oldest in-flight read and lease age, rejected fencing writes and tick failures. A stopped worker, missing handlers, zero concurrency or a failed last tick needs attention. A producer with its worker disabled needs an independent worker report. A manual worker depends on the caller to schedule polls.

Draining and full occupancy are advisory. Check store latency and handler duration if a read or active job reaches its lease window. Reaps, lost claims and dead letters are lifetime counts. A successful later tick shows polling progress. It cannot prove a particular retry succeeded.

## Compute

The scheduler reports ready and retiring slots, foreground reservations and the oldest queued and running work even with metrics disabled. A lazy pool can have no workers. A closed pool or zero capacity cannot run work. Waiting work at full occupancy suggests pressure. A foreground reservation can hold background jobs while capacity remains free.

The age warning defaults to the pool timeout. Override it with `pool.diagnostics({ stallMs })` for long tasks. Startup failures and exits without a subsequent completion fail the check. Timeouts are advisory. A later completion demonstrates progress in the pool. Lifetime overloads and capacity refusals may reflect prior traffic.

Neither check submits work, reads a shared store, or establishes fleet health. Repeat the capture when investigating a persistent backlog. Run `bun tests/worker-consumer.mjs` to exercise both published runtimes with the locally packed Doctor.
