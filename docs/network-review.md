# HTTP and Rate Limit

Run `absolute-doctor --http --production` and
`absolute-doctor --rate-limit --production` in each consumer.
For the framework CLI use `absolute doctor` with the same flags.
Doctor reads source and manifests offline. It does not call providers,
verify identities, mutate counters or contact a database. Metadata-only
mode skips source inspection.

## HTTP 0.1

Check the configured application origin and streaming budgets. Verify
custom providers honor the redirect policy, credentials and cancellation.
Keep SSR clients request-local or use `withAbsoluteHttpTransport` from
`@absolutejs/http/bun`. Test concurrent requests with different identities.
Exercise the provider conformance option only with a controlled test endpoint.
See the [HTTP migration](https://github.com/absolutejs/http#migration-to-01).

## Rate Limit 0.10

Verify the socket peer and each proxy hop against trusted networks.
Use a stable verified identity callback for account quotas. Do not store
authorization headers. Review dynamic costs against capacity, process
replicas, active LRU evictions and Health checks. Exercise a refused request
and an unavailable store separately. Before moving existing combined
counters, stop legacy writers and follow the
[PostgreSQL migration](https://github.com/absolutejs/rate-limit#migration-to-010).
Prove one remaining allowance admits only one concurrent caller.

Doctor checks literal fixedWindow settings for a positive integer period and quota. Verify the boundary burst is appropriate for your routes.
