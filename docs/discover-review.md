# Discover

The two contact functions take a company query first and dependencies second. Use a source with `findPeople` for dataset contacts. A company-only source can resolve an organization but cannot supply people. For extraction, pair `extract` with search, structured search evidence or explicit research. The search budget defaults to two queries and accepts one through five. Results default to five contacts and are capped at 25. Review the extra cost of `alwaysExtract`.

Use `withCache` with a positive capacity and separate lifetimes for hits and empty results. Zero disables caching for that result class. A cached source exposes only methods provided by the original. People lookups take `company`, while company lookups take `name`. The wrapper cannot guarantee that the underlying source supports every filter.

Use a prompt-fit callback that accounts for the complete request when partitioning evidence. Verify evidence against the original source before relying on extracted roles. See [pipeline guidance](discovery-review.md) for host checks.

## Verification

[Runtime 0.4.3](https://github.com/absolutejs/discover/commit/5d3f695a0844c1d4e214b7c354ddf5bb9449ed22) corrected cancellation after callbacks resolve. Five failing regressions covered dataset lookup, search, research, prompt sizing and extraction. The caller's abort reason now propagates before continuing or returning results. This cannot interrupt a callback that has yet to return and ignores the signal. [The build](https://github.com/absolutejs/discover/actions/runs/52469150060) matched the local archive with integrity `sha512-t60m2CLkG+ANpue0x7A94uqJrtkqR+YRnns/L/9xk+jAWMLLWv8pYrJxgLdW3WI24g87NntSXfvVqg9WwxmF0w==`.

Replay [the provider release](provider-releases.md) with `bun tests/deep-audits.mjs discover`. The [installed fixture](../tests/discover-consumer.mjs) exercises cancellation, coalesced requests, isolation of cached values, expiry, dataset precedence and Unicode evidence splitting. All inputs are synthetic and no paid service is used.
