# Queue and Compute runtime checks

Use Queue 0.10.10 or Compute 0.12.2 and capture diagnostics from the live instance. Inside an Elysia handler use `queue.diagnostics()` from the request context. Keep the report private. Doctor accepts a local regular file of at most 4 KiB for individual reports or 128 KiB for fleets and rejects future timestamps or reports older than 60 seconds. A fresh timestamp cannot authenticate the producer.

## Queue

Worker metrics already track claims, retries and completions. Diagnostics adds the poll mode, registered handler count, oldest in-flight read and lease age, rejected fencing writes and tick failures. A stopped worker, missing handlers, zero concurrency or a failed last tick needs attention. A producer with its worker disabled needs an independent worker report. A manual worker depends on the caller to schedule polls.

Draining and full occupancy are advisory. Check store latency and handler duration if a read or active job reaches its lease window. Reaps, lost claims and dead letters are lifetime counts. A successful later tick shows polling progress. It cannot prove a particular retry succeeded.

## Compute

The scheduler reports ready and retiring slots, foreground reservations and the oldest queued and running work even with metrics disabled. A lazy pool can have no workers. A closed pool or zero capacity cannot run work. Waiting work at full occupancy suggests pressure. A foreground reservation can hold background jobs while capacity remains free.

The age warning defaults to the pool timeout. Override it with `pool.diagnostics({ stallMs })` for long tasks. Startup failures and exits without a subsequent completion fail the check. Timeouts are advisory. A later completion demonstrates progress in the pool. Lifetime overloads and capacity refusals may reflect prior traffic.

## Fleet availability

Doctor 0.21 and AbsoluteJS beta.538 accept the same flags for a fleet. Install `@absolutejs/doctor` directly to use the lightweight capture helpers. Assign each worker or pool a unique one-based deployment slot. In each process, capture the actual instance. Reuse that object across samples to keep its anonymous identity stable.

```ts
import { workerMember } from "@absolutejs/doctor/workers";

const member = workerMember(slot, worker);
await Bun.write("member-" + slot + ".json", JSON.stringify(member));
```

Collect these files privately using your deployment tooling. In the collector, take the desired count from deployment configuration independently of responses. For three configured workers, a missing file should leave a gap.

```ts
import { workerFleet } from "@absolutejs/doctor/workers";

const members = [];
for (const slot of [1, 2, 3]) {
  const file = Bun.file("member-" + slot + ".json");
  if (await file.exists()) members.push(await file.json());
}
const fleet = workerFleet("@absolutejs/queue", 3, members);
await Bun.write("fleet.json", JSON.stringify(fleet));
```

Run `absolute doctor --queue --evidence fleet.json`. For Compute use `workerMember(slot, pool)`, `"@absolutejs/compute"` and `--compute`. Keep one workload and package per roster. Use up to 128 slots per file. Keep clocks synchronized and capture the entire fleet within one minute. Repacking old members preserves their age.

Missing, repeated, stale, malformed and unhealthy members block a successful result. Automatic Queue workers must have begun polling. Manual workers, draining workers and disabled producers do not meet this expectation. Healthy idle Compute pools can start workers on demand. Inspect individual reports for all details when a fleet has more than four findings.

The roster covers only the configured instances. A report describes the capture window. It does not authenticate a host, monitor continuously or prove that each worker can execute every task.

## Verify one Queue retry

```ts
import { trackJobRecovery } from "@absolutejs/doctor/workers";

const capture = trackJobRecovery(store, jobId);
await Bun.write("recovery.json", JSON.stringify(await capture()));
```

Run `absolute doctor --queue --evidence recovery.json`. Each capture issues one read through the store's optional `get` method. It never submits, retries or changes work. The report omits job identifiers, payloads and errors. Keep the association with your chosen job privately.

Success requires the same job to be done with recorded prior failure. This includes lease expiry when the store counts it as a failed attempt. For manual retries that reset counters, call `await capture()` while the failed row is still present, then call the same closure again after retry. Without retained history, recovery remains unconfirmed. Missing rows, changed identity, unsupported stores and failed lookups cannot pass.

For Compute tasks bound to Queue, use the Queue job ID. Independent pool calls have no durable job identity. A successful Queue completion records the handler outcome and cannot verify an external side effect independently.

Run `bun tests/fleet-consumer.mjs` for cross-process reports and a Compute-backed retry. Run `bun tests/fleet-postgres.mjs` with Docker to verify a fenced retry across processes in a disposable Postgres database.
