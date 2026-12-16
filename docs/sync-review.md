# Sync cluster buses and CRDTs

Run `absolute doctor --sync --production` or `absolute-doctor --sync --production`.
Use `--metadata-only` to skip source inspection. A bare engine with no cluster
bus is valid for a single process. Doctor makes no assumptions about replica count.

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
- Pass exported adapters directly, as in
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
