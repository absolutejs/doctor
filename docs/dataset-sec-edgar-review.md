# SEC EDGAR

Use `name` with `findCompany` and `company` with `findPeople`. Domain alone cannot resolve a ticker. The adapter caches the ticker list and prefers normalized exact matches over token prefixes. Check the resulting CIK before relying on a match. A role intent does not filter these results.

Set a single-line user agent identifying your application and contact. Bound the request timeout and `maxFilings` (default 8). The adapter fetches matching Form 3, 4 and 5 documents concurrently, extracts at most one owner per filing and deduplicates before applying a positive result limit. A small result limit does not cap concurrency.

## Release evidence

- [Runtime 0.0.7](https://github.com/absolutejs/dataset-adapters/commit/01fd726e7ae49a23270ee709a717f0d94c73d88f) fixed two failing regressions. A zero limit now avoids all requests. Missing documents retain their positions in the parallel SEC arrays so a later document cannot move to another accession. [Publish run](https://github.com/absolutejs/dataset-adapters/actions/runs/52464599556) matched the local tarball with integrity `sha512-tM3dxvcO83idkr2y7gWJKKJ1RPfMrdTv+YLOFKyOO5/JW/gjQe1miQ890Jxk8KFb9I/NfMaY31HKAbSYe2349A==`.
- [Provider 0.0.8](https://github.com/absolutejs/dataset-adapters/commit/3a3d40c674145bb50c5a86f234bb32994ae29e9a) added package-owned checks for the factory and both lookups. [Publish run](https://github.com/absolutejs/dataset-adapters/actions/runs/52464922415) and [archive pins](provider-releases.json) identify the build.
- The [installed test](../tests/dataset-sec-edgar-consumer.mjs) uses Discover 0.4.2 and a synthetic SEC feed. It checks headers, cancellation signal, exact selection, caching, paths, limits, deduplication and domain-only lookup. Replay with `bun tests/deep-audits.mjs dataset-sec-edgar`. Live filing accuracy, contact identity and actual service request rates remain unverified.
