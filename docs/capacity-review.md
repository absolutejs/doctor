# Runtime and Router capacity review

Use `bunx @absolutejs/doctor --runtime --production` and `bunx @absolutejs/doctor --router --production` in the consuming project. The same checks reach the framework CLI when its Doctor pin is upgraded.

## Runtime 0.9

Doctor checks visible directory sources, journal wiring, eviction hooks, timing, backoff, restore supervision and command configuration. In production an explicit memory journal warns because it cannot survive a restart. Dynamic settings can remain unverified. The [Runtime migration guide](https://github.com/absolutejs/runtime/blob/e8dd7ea/README.md) describes supervisor fencing, confirmed exits and reviewed recovery.

For example, maxConcurrent of one and a persistent journal allow one slot. In a test scope, pause a start and try another tenant. It should be refused. Exit the supervisor during startup and reopen the journal in another process. Verify the pending intent and ensure no replacement can start before an authorized review. Reconnect survivors with verified handles.

## Router 0.12

Doctor checks visible shard definitions, duplicates, tenant budgets, caps, rate buckets, gateway admission and timeouts. An object exposing only route and acquire fails the new gateway check. Pass createRouter directly or forward admit and its handle. Follow the [Router migration guide](https://github.com/absolutejs/router/blob/ff79276/README.md).

In a test gateway, set a one-connection cap and hold a streamed response open. The next admission must be capped until the body completes or is cancelled. Drain an eligible shard and verify an older decision cannot acquire it. Fill the tenant budget and verify active and depleted state survives.

## Evidence

Static scans never execute host callbacks or verify external process identity. Package suites exercise the lifecycle. Run `bun run build && bun tests/capacity-consumer.mjs` for installed CLI diagnostics, SQLite process recovery and connection admission. Older dependency versions receive migration warnings.
