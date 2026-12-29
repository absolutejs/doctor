# Apollo engagement adapter

Doctor follows `apolloSource` and five operations. Run `bun tests/deep-audits.mjs engagement-apollo` to check the pinned npm archive and execute the isolated consumer. The 82 source examples cover development and production, dynamic inputs and private marker redaction.

## What to check before spending credits

- Keep the API key out of source. Use a credential-free base URL without a query or fragment. The adapter appends its own routes.
- Supply a domain, website or LinkedIn URL for company enrichment. A name alone returns null without a request. Company search accepts a name or domain and clamps the page size to 1–100.
- Identify a person for direct enrichment. Scope searches with a company, domain or titles. The people limit defaults to six and cannot exceed 100. The match target cannot exceed the limit. Employer matching requires a domain.
- Budget for **attempted reveals**. The adapter deduplicates preview IDs. It can reveal more people than the match target because incomplete or mismatched records do not count toward that target. Those records can still appear in the results. A quota refusal preserves earlier confirmed results and records the rejected attempt.
- Use an explicit UTC offset for activity timestamps. The lower bound is inclusive and applies to the selected event time. Filtering one provider page can return fewer rows than requested.

## Release evidence

[Runtime 0.0.23](https://github.com/absolutejs/engagement-adapters/pull/5) fixes five reproduced failures. An offset could reorder events across midnight, oversized pages escaped the limit, zero still made a request, and both company methods could return a missing result after cancellation. Invalid activity limits and unparseable lower bounds now fail before transport.

[Provider 0.0.24](https://github.com/absolutejs/engagement-adapters/pull/6) adds the source checks separately. Both local builds passed 33 tests. The installed consumer exercises all five operations with Engagement 0.0.15, including locked address removal, deduplication, partial quota failure, company evidence links, cancellation and activity bounds. The declaration inventory resolves the separately pinned Engagement peer.

All responses are synthetic. Live permissions, plan access, field availability, actual billing and data quality remain unverified.
