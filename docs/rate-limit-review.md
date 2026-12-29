# Rate Limit audit

Run `bun tests/deep-audits.mjs rate-limit` for 198 static examples and a fresh consumer of the pinned package.

## Integration checks

- Choose positive integer periods and request counts for GCRA, fixed or sliding windows. GCRA burst is additional immediate capacity. Its emission interval must be at least one nanosecond. Token bucket capacity is a positive integer and its refill rate may be zero or fractional. Combined rules need at least one component.
- Keep keys nonblank, times in safe integer milliseconds and costs finite and nonnegative. Zero cost is supported. Check, peek and reset on the same store and key. A memory store accepts zero TTL to select its default. Both SQL stores require positive TTLs. Use separate namespaces for independent policies sharing a store.
- Supply a Bun SQL client with begin and unsafe for postgresStore. The driver-independent sqlStore takes query and transaction callbacks. Both need the application to provision the table. Use lowercase identifiers. Prune between 1 and 100,000 expired entries at a time.
- Configure trusted proxy count and IPv6 prefix from 0 through 128. Positive trust needs explicit proxy ranges. A custom client address header requires exactly one trusted proxy. Confirm the actual network path separately. Use verified non-secret identities in a custom key callback.
- Select standard, legacy, both or disabled headers. Check callbacks and the health window, grace period, exclusion list and failure threshold. Static analysis cannot establish callback behavior or production capacity.

## Release evidence

[Provider 0.10.7](https://github.com/absolutejs/rate-limit/pull/12) reviews 19 imports and 25 method combinations. The local build passed 106 tests with disposable PostgreSQL 17, including concurrent replicas and multi-process accounting. The installed fixture checks five algorithm choices, remaining quota, reset, proxy validation, Elysia 429 headers, window recovery, health exclusions and invalid SQL options. It sends local synthetic requests only. No runtime code changed.
