# Sync cluster buses and CRDTs

Run `absolute doctor --sync --production` or `absolute-doctor --sync --production`.
Use `--metadata-only` to skip source inspection. A bare engine with no cluster
bus is valid for a single process. Doctor makes no assumptions about replica count.

## Sync 4.10 cutover

Stop old replicas, establish an independently verified baseline and start a fresh journal stream per tenant. Configure journal, journalTenant, sessionKey and authorizeSession before connecting. Check both direct engines and platform engineOptions. Postgres bus 0.4 and Redis bus 0.3 carry only empty wakeups and probes. Keep syntheticCluster off in production.

Verify the journal and business change roll back together. Change a permission and append the affected session keys in that same transaction. Disconnect the bus, confirm polling catches the last commit and verify idle sessions close. Test retention loss, an interrupted consumer and reviewed adoption with a protected checkpoint. Confirm complete batches before acknowledgement. Doctor cannot prove database isolation, codec protection or live authorization from source.

## Reading the report

- Sync 4.0.2 declares the bus passed to `engine.connectCluster(bus)` and the optional
  `clusterBus` option on `createPlatformSyncRuntime`. The push-only tier has no
  engine. Choose the engine or both tier to use a cluster bus.
- In production a call to `createInMemoryClusterBus()` warrants review. For
  multiple processes, give each engine a unique stable `instanceId` and connect
  them to the same shared transport and channel. A generic channel bus does
  not implement the cluster bus contract.
- Sync Bus Redis 0.1.6 requires a publisher and a dedicated subscriber.
  Doctor catches repeated bindings, including simple constant aliases. Distinct
  names do not establish distinct network connections.
- Sync Bus PG 0.2.7 requires a SQL client. Check the spill mode and positive
  listener probe intervals and timeouts. Neither transport assumes that the
  client was created from a particular environment variable.
- In synthetic fixtures, pass exported adapters directly, as in
  `engine.registerCrdt("notes", { body: rgaText })`. The same applies to
  `yjsText`, `loroText` and `automergeText`. The report identifies the slot
  and position without including application table names, field names or values.

Use `bun tests/sync-consumer.mjs` after building Doctor to check the packed CLI.
For deployment, write a change on one replica and observe it on a subscriber
attached to another, then repeat in reverse. Test reconnection and catch-up
separately. Static checks cannot prove delivery, subscriptions, routing or
the result of dynamic configuration.

## Reusing these declarations

Under `absolutejs.doctorWiring` contract 1, list host exports by subpath in
`calls`. Bind methods to those exports and to existing `$self` slots.

```json
{
  "contract": 1,
  "calls": { "./engine": ["createSyncEngine"], "./platform": ["createPlatformSyncRuntime"] },
  "methods": {
    "createSyncEngine": {
      "connectCluster": { "slot": "clusterBus", "argument": 0 },
      "registerCrdt": { "slot": "crdt", "argument": 1, "fields": true }
    }
  },
  "optionalInputs": {
    "createPlatformSyncRuntime": {
      "clusterBus": {
        "key": "clusterBus",
        "unavailableWhen": { "path": "configuration.tier", "equals": "push" }
      }
    }
  }
}
```

Argument indices are zero-based. With `fields`, Doctor checks each entry in
a static object of up to 64 fields. Computed keys, spreads, duplicate keys
and unresolved values remain unverified. A receiver must trace to a declared
factory. An implementation is recognized as an exported value when the
manifest wiring code is the export name alone and its runtime import matches.
Self rules can set `processLocal` for a production advisory or `distinctClients`
to reject a repeated client binding.

## Testing a committed write

Use Sync 4.2 with Doctor 0.19 or AbsoluteJS beta.536. Run
`probeSyncDelivery` in a trusted operator task. It opens real WebSocket
subscriptions and writes one synthetic row. Reserve a separate collection,
restrict its permissions and expire old test rows. Supply your own trusted
client routes and credentials. Use the same serializer as the application.

```ts
import { probeSyncDelivery } from "@absolutejs/sync/engine"

const report = await probeSyncDelivery({
  collection: "sync_canaries",
  targets: [{url: localUrl}, {url: remoteUrl}],
  write: id => engine.runMutation("insertCanary", {id}, operator),
  read: async id => (await reader`select id from sync_canaries where id = ${id}`)[0] ?? null,
  remove: id => engine.runMutation("deleteCanary", {id}, operator),
})
await Bun.write("delivery.json", JSON.stringify(report))
```

This example assumes registered mutations and a separate database reader
outside the writer transaction. Wait for commit in the writer and delete
only the supplied ID. Forward the second argument (an AbortSignal) to drivers
that support cancellation. Run within one minute of collecting the report.

```sh
absolute doctor --sync --evidence delivery.json
```

Doctor requires all four conditions for success.

1. All requested subscriptions became ready before the write.
2. The generated ID was absent before insertion and independently visible after commit.
3. Every fresh client observed that ID without relying on cache or optimistic edits.
4. Deletion completed and the independent reader confirmed absence.

The default deadline is five seconds. Cleanup has a separate window of up
to five seconds. An unsettled write can trigger a late cleanup attempt.
Investigate unverified removal and keep an expiry policy for abandoned rows.
Reports are unsigned and contain counts and outcomes only. Doctor never
runs the writer or receives database credentials.

This check does not require replica responders or an engine inventory.
A load balancer might route multiple clients to one backend. Use distinct
routes to cover individual replicas. The probe checks the Sync client
subscription, not rendering or callbacks on a specific user's device.

## Checking a live bus

With Sync 4.1 on a trusted channel, give every engine a stable unique ID and
enable `respondToClusterProbes: true` for participating engines. After
`connectCluster` succeeds on engine A, run this in a private operator task.

```ts
const snapshot = await engine.probeCluster({
  expectedPeers: ["B", "C"],
  timeoutMs: 2000,
})
await Bun.write("sync-report.json", JSON.stringify(snapshot))
```

Use actual peer IDs from deployment inventory, excluding the origin. Within
one minute run `absolute doctor --sync --evidence sync-report.json` using
Doctor 0.18 or AbsoluteJS beta.535. Repeat from every origin. The snapshot
is unsigned, so only accept files from trusted operators with synchronized clocks.

The engine sends an empty change batch through its existing subscription,
waits through the observation window and deduplicates replies. Missing,
duplicate and unexpected identities fail the check, as do stale reports
and transport failures. Shared runtimes warn. A runtime marker cannot
identify physical machines. Offline or disabled responders outside the
inventory cannot be counted. The check never confirms database writes,
subscriber callbacks or post-disconnect replay. Test those separately.

For a two-process integration test, set `SYNC_BUS_PG_TEST_URL` and
`SYNC_BUS_REDIS_TEST_URL` to disposable loopback services and run
`bun tests/transport-consumer.mjs`. Begin with an empty database to exercise
simultaneous spill table creation. The fixture creates and drops uniquely named tables for its own rows, forces a rollback and drops forwarded changes to verify failure reporting. The test launches two Bun processes per
transport and checks both directions through the CLI. Set `ABSOLUTE_SPEC`
to a framework version to exercise the embedded command.

## Managed servers in Sync 4.8

Run the production check before bringing writers back online. Doctor detects missing session callbacks, incomplete transaction hooks, unsupported versions and invalid recheck intervals. A dynamic setting needs host review. Static inspection cannot verify a database lock or an operator decision.

Stop old writers and review every prior receipt with independent evidence. Confirm that the server rechecks live permission on each operation and ends idle sessions on every replica. Exercise revocation during a write against the same database used by the transaction fence. Verify that a lost acknowledgement replays one authorized result, and that a revoked session receives none.

## Database change capture in Sync 4.11

Run `bunx @absolutejs/doctor@0.107.0 --sync --production` during cutover. Review legacy row helpers, fixture-only feeds, missing schema checks and unguarded HTTP routes. Doctor checks source wiring. Test the actual database locks and host authorization separately.

* For exact replay, commit the protected journal entry with the business change and acknowledge only complete batches. Interrupt a consumer before acknowledgement and verify that reviewed recovery checks downstream evidence.
* For external writes, inspect trigger definitions and key columns under a reviewed schema revision. Adopt consistent baselines offline per replica. Disconnect the listener, update a key and verify that bounded polling refreshes the authorized view. Confirm schema drift blocks progress until reviewed resync.
* Verify SSE emits empty wakeups only and closes on revoked access. Bind claim and acknowledgement to the same authenticated consumer. Reject partial acknowledgements and cross-tenant attempts.
