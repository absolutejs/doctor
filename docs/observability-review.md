# Observability review

Use `absolute-doctor --observability --production` on an app with a direct managed Observability dependency. Use `--all --production` to include its other installed direct packages, or repeat their short selectors. The framework CLI accepts the same options. Inspection uses the shared import graph and bound calls, without evaluating application source or reading environment values.

| Package | Evidence and action |
| --- | --- |
| Observability | Compare literal browser and relay project UUIDs across files. Check relay credentials, HTTP destinations, remote settings, support timing and privacy options. Upgrade relays before 0.8.4 for root destinations and gzip uploads. |
| Beacon | Check reporting destination, project, sampling, batches, redaction and replay or trace callbacks. |
| Replay | Check recorder upload, controller endpoints, upload limits and nested input masking. Review consent and canvas capture separately. |
| Diagnostics | Check browser limits, support submission, storage and authorization. Without an authorization handler the plugin denies uploads. |
| Errors | Check server capture and ingest storage in the Elysia plugin. Existing manifest checks cover tracker storage. |
| Metrics | Check named registry registration, collector shape and exposition policy. A Compute dashboard requires authorization. A private upstream proxy can also protect a plain scrape endpoint. |
| Telemetry | Check the HTTP traces exporter, service name, sampling, queue and batch limits. The exporter cannot establish trace propagation. Exercise parent spans and inbound headers separately. |

Two different managed project IDs cause the relay to reject browser events. A matched pair only proves that the literal values agree. Multiple services, dynamic configuration, proxies, remote consent settings and deployment credentials need runtime verification. The scanner cannot establish that a plugin is mounted or that a callback actually exports a trace. A skipped or incomplete check is not verification.

Run `bun tests/observability-consumer.mjs` after building. This installs the packed scanner with all seven published packages. It checks working and broken calls, package isolation, production mode and metadata-only behavior. The fixture throws if executed. Printed findings omit project IDs, destination values, tokens and event data.

