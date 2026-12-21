# Observability review

Use `absolute-doctor --observability --production` on an app with a direct managed Observability dependency. Use `--all --production` to include its other installed direct packages, or repeat their short selectors. The framework CLI accepts the same options. Inspection uses the shared import graph and bound calls, without evaluating application source or reading environment values.

| Package | Evidence and action |
| --- | --- |
| Observability | Compare literal browser and relay project UUIDs across files. Check relay credentials, HTTP destinations, remote settings, support timing and privacy options. Upgrade relays before 0.8.4 for root destinations and gzip uploads. |
| Beacon | Check reporting destination, project, sampling, batches, redaction and replay or trace callbacks. |
| Replay | Check recorder upload, controller endpoints, upload limits and nested input masking. Review consent and canvas capture separately. |
| Diagnostics | Check browser limits, support submission, storage and authorization. Without an authorization handler the plugin denies uploads. |
| Errors | Check server capture and ingest storage in the Elysia plugin. Existing manifest checks cover tracker storage. |
| Metrics | Check named registry registration, collector shape and exposition policy. A Compute dashboard requires authorization. Metrics 0.8 requires authorize or explicit publicScrape for plain scrapes. Protect a public scrape at the upstream boundary. Review timeoutMs, maxSamples, maxBytes, maxSources and authorizeTimeoutMs. |
| Telemetry | Check the HTTP traces exporter, service name, sampling, queue and batch limits. Telemetry 0.5 requires HTTPS except loopback. Review per-attempt timeoutMs and custom fetch cancellation. Exercise explicit parent sampling and inbound trust separately. |

Two different managed project IDs cause the relay to reject browser events. A matched pair only proves that the literal values agree. Multiple services, dynamic configuration, proxies, remote consent settings and deployment credentials need runtime verification. The scanner cannot establish that a plugin is mounted or that a callback actually exports a trace. A skipped or incomplete check is not verification.

Run `bun tests/observability-consumer.mjs` after building. This installs the packed scanner with all seven published packages. It checks working and broken calls, package isolation, production mode and metadata-only behavior. The fixture throws if executed. Printed findings omit project IDs, destination values, tokens and event data.

Run `bun tests/observability-browser-consumer.mjs` with Playwright 1.59.1 Chromium installed to exercise the published framework CLI. This fixture runs its own loopback app and receiver with a disposable credential. It checks that ordinary browser diagnostics emit no synthetic incident, then checks a correlated error and masked replay, rejection handling and output redaction.

For your own app, `absolute doctor --browser http://127.0.0.1:3000 --probe-observability` sends a real synthetic error and replay. Use a disposable session with recording consent and a dedicated test destination. A local relay can forward to a remote service. A successful probe confirms the relay acknowledged the matching reports and the test input was masked. Verify downstream retention and other sensitive fields separately.

## Runtime verification

Run `absolute-doctor --telemetry --metrics --production` in a project with both packages installed. Resolve dynamic checks manually. Static analysis does not invoke collectors or prove an authorization callback verifies the reader.

- Check an authorized scrape, a denial and a timed-out authorization check.
  Exercise the dashboard shell and feed separately. Confirm that a malformed
  source reports down without masking healthy sources. Budget worst-case
  labels across time as well as sample count and bytes for one scrape.
- Export synthetic spans through the configured transport. Check rejected
  redirects, stalled responses, callback failures and shutdown with queued
  spans. Check that sensitive fields remain absent at the receiver. Verify
  parent IDs and sampled flags for an explicit trusted parent. Host SDK
  propagation and header validation remain independent checks.

Run `ISOLATED_JSC_BACKEND=worker bun tests/telemetry-rollout.mjs` to install
the pinned rollout in a temporary project. The fixture starts a loopback
tenant, exercises all eight consumers, checks the exported span names and
renders the exported count through Metrics. Its in-process OTLP receiver
checks redirect policy and rejects the synthetic secret marker. Production
collector connectivity and access controls need separate checks.

## Isolated Metrics sources

Metrics 0.8.1 adds `createIsolatedCollector` from `@absolutejs/metrics/isolated`.
Run `absolute-doctor --metrics --production` and review dynamic values.
Doctor checks literal module URLs, delegated parent paths, mode and budgets.
It warns when trusted modes omit hard limits. It never imports the task or
checks host delegation. At deployment, test source timeouts, replacement,
oversized replies and shutdown in a disposable delegated service. Verify
the host stays outside the worker group and no children survive close.
Run `bun tests/isolated-consumer.mjs` after building for an installed CLI test.
