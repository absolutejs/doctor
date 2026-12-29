# Beacon provider audit

[Beacon 0.7.0-beta.72](https://github.com/absolutejs/beacon/commit/44f1bb46e648d0faeae44a1c426f2f0fefa9f213) ships these checks. With Doctor 0.147.0 or later, run `absolute-doctor --package @absolutejs/beacon --production`. The optional `web-vitals` peer requires version 4 or later. The installed consumer exercises the SDK without that peer.

## Capture and privacy

Both `createBeacon` and `initBeacon` accept zero breadcrumbs. The queue cannot be smaller than a batch. For example, a queue of ten with the default batch size retains thirty events. Manifest settings limit a batch to 100 and breadcrumbs to 200, with a minimum flush interval of 250 ms. Direct SDK calls outside these manifest limits receive advice. Invalid timer bounds and sampling ratios fail.

A release probe needs a release ID and an endpoint on the page origin. Pair `release: "build-42"` with `releaseProbe: { endpoint: "/version" }`. Doctor cannot infer the deployed origin from an absolute URL. Verify polling or subscription in a visible browser after deploying a new build.

Production checks flag disabled redaction and browser-visible keys. Use a public ingestion key only. Verify the final payload after custom filtering and before persisting events. Check consent and inspect tags, URLs and replay identifiers separately.

The [source cases](../tests/provider-cases.json) cover all eight methods on each factory, four global capture helpers, selected instrumentation and signal settings, vitals, and three policy builders. They test message levels, breadcrumb categories, user clearing, promise arguments and flush options. Unknown promises require review. Global calls can be silent before initialization.

## Delivery

The outbox checks cover store and sender callbacks, bounds, enqueue IDs and calls on both stores. Count serialized bytes as UTF-8. A memory store loses pending records on reload. Use durable storage for retries and return the record ID only after the server commits it.

Run `bun tests/beacon-consumer.mjs` after building Doctor. The [installed test](../tests/beacon-consumer.mjs) checks redaction, noise suppression, server-side rendering without a browser, byte limits, eviction, wrong acknowledgements, retry timing and expiry. It uses a memory store and a controlled clock. Verify IndexedDB availability, quota handling and duplicate delivery in a browser against your endpoint.

The audit excludes reporting transforms, early layout buffering, pure classifiers, global singleton lookup, detailed exemption patterns, custom signal maps and callback effects. Static checks cannot establish browser support or successful ingestion.
