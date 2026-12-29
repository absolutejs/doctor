# Queue Redis audit

Run `bun tests/deep-audits.mjs queue-redis` for 64 source examples and an installed command recorder. Use `bun tests/deep-audits.mjs --runtime-fixes queue-redis` to replay the earlier runtime package.

## Integration checks

- Adapt ioredis with `adaptIORedis`. A custom client must implement the store commands and pass Lua keys and arguments as separate arrays. Supply both offset and count for bounded score ranges.
- Isolate queue prefixes by environment and worker set. Redis claims do not filter by kind. Use a nonnegative claim limit, a positive lease and a worker ID. A zero claim limit performs no work.
- A durable journal needs persistent, non-evicting storage. The explicit persistence flag cannot prove server configuration. Keep braces out of the prefix so the journal controls the tenant hash tag. Scan only pending, leased or review buckets, with a limit from 1 through 1000.
- Supply safe integer timestamps. Omit the optional expiry when no deadline applies. A supplied expiry must be positive.

## Release evidence

[Runtime 0.2.5](https://github.com/absolutejs/queue-adapters/pull/12) fixes five regressions reproduced on Redis 7. Negative limits could claim every due job. Claim and lease recovery could recreate deleted records. Dead jobs could remain due. An invalid timestamp could write a journal body before indexing failed. The fix prevents new inconsistent writes. It does not reconstruct previously lost records.

[Provider 0.2.6](https://github.com/absolutejs/queue-adapters/pull/13) covers three imports and 12 method combinations. Both builds passed 26 tests with a disposable Redis 7 server. The installed fixture checks driver argument translation, tenant keys and rejection before issuing commands. It uses a recorder for repeatability. Cluster behavior, failover and server persistence are outside this review.
