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

### Isolation audit and benchmark

On Linux, an ordinary collector that spun for 450 ms delayed a 100 ms
registry timeout and still reported success. A separate Compute job with
a shorter deadline let the registry continue serving healthy sources.
An independent registry timeout initially left the job active. Register
the isolated function directly to propagate cancellation. In-process
collectors still have to yield to the event loop.

Compute 0.13.1 bounds structured results before transport. Metrics uses
256 KiB and suppresses worker error text. Allow additional memory for
serialization in the worker and decoding in the server. The Linux
delegated test exercised kernel throttling, an OOM kill, replacement and
descendant cleanup. A thread still shares the host process. Neither
isolation mode grants permission to run untrusted code.

Measured with Bun 1.4.2 on Linux x64 in a disposable service, one gauge per
scrape, ten warmups and 100 timed scrapes. All numbers are milliseconds.
The cold column represents a single first invocation. Use the
[benchmark](https://github.com/absolutejs/metrics/blob/315dc52/benchmarks/isolated.ts)
to measure a deployment host with representative workloads.

| Execution | Cold | Warm median | Warm p95 |
| --- | ---: | ---: | ---: |
| In process | 0.130 | 0.014 | 0.057 |
| Trusted thread | 20.793 | 0.227 | 0.531 |
| Trusted process | 15.654 | 0.267 | 0.431 |
| Capped process | 16.340 | 0.192 | 0.359 |

The deadline and memory behavior matter more than small differences between
worker modes. Keep inexpensive snapshots local. Reserve a separate worker
budget for tasks whose execution or allocation could disrupt the host.

## Managed Observability 0.10 package audit

[Provider 0.10.3](https://github.com/absolutejs/observability/pull/9) covers seven imports with 69 source examples. It checks project IDs, server credentials, browser settings, sampling ranges, effective replay masking after remote overrides, support configuration, handoff capture and health thresholds. Doctor retains the cross-file browser and relay project comparison.

[Runtime 0.10.2](https://github.com/absolutejs/observability/pull/8) prevents a late settings response from starting replay after close. Both success and failure previously allowed a new controller to start. Both builds passed 35 tests.

- Run `bun tests/deep-audits.mjs observability` for the installed relay, shutdown regression and seven-package CLI fixture. Add `--runtime-fixes` before the package name to replay the original patch.
- Run `OBSERVABILITY_SPEC=0.10.3 bun tests/observability-browser-consumer.mjs` with Playwright Chromium installed for the optional local browser test. Both packed builds matched an authenticated error with a masked replay. Rejected uploads failed the probe as expected. The test uses local synthetic data and does not establish consent or validate production receiver policy.
