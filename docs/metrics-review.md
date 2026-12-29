# Metrics audit

Run `bun tests/deep-audits.mjs metrics` for 117 source examples and an installed Elysia scrape. Use `bun tests/deep-audits.mjs --runtime-fixes metrics` for the earlier renderer fix.

## Registry and collector checks

- Use bounded positive source, sample, byte and timeout limits. Register a named collector and supply snapshot callbacks to the collector factories. A timed-out collector occupies a running slot until its underlying work settles.
- Keep metric and label names valid. Reserve `abs_metrics_source_up` for the registry. Supply increasing histogram boundaries and cumulative bucket counts no larger than the total. Leave the bucket label `le` to the helper.
- Choose an authorization callback or explicitly opt into anonymous scrapes. The Compute dashboard needs authorization. Keep the route local and set a deadline for the access decision.
- Choose a local worker module. Capped collectors need a delegated parent. Trusted processes and threads cannot use the capped resource settings. Static checks cannot verify delegation, actual worker limits or the trustworthiness of a module.

## Runtime evidence

[Runtime 0.8.3](https://github.com/absolutejs/metrics/pull/6) applies registry family ownership checks to direct Prometheus rendering. Previously a gauge could claim a histogram bucket, sum or count name under different labels. The regression covers each suffix in both orders.

[Provider 0.8.4](https://github.com/absolutejs/metrics/pull/7) checks 22 imports and two registry methods, including registration through a collector factory. Both builds passed 80 tests, including trusted process and thread isolation. The installed consumer checks access before collection, timeouts, recovery and a runtime snapshot. The separate delegated cgroup integration was not run. No live scraper was contacted.
