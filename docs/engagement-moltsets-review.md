# Moltsets engagement adapter

Run `bun tests/deep-audits.mjs engagement-moltsets` to exercise the pinned tarball. Doctor checks the two factories and their direct receivers with 82 source examples. Use `createMoltsetsClient` directly for source checks on the nine raw operations. A nested `source.client` lookup may escape static analysis.

## Query review

- Both factories need a key without whitespace, a positive integer timeout if configured, and a single-line user agent. The transport and observation hooks must be functions.
- Source searches require a company name or domain. People search uses `company` for the name, company search uses `name`. A required employer match needs a domain. Offsets start at zero and the match cap cannot exceed the people limit, which defaults to eight.
- Company search defaults to five. Both source searches and both raw searches accept 1–25 records. Doctor warns above ten because plan access varies. Raw searches accept provider filters without the source's identity requirements.
- Company enrichment requires a website or domain. Person lookup chooses LinkedIn, then email, then name plus domain. The raw business email lookup is explicit. Usage periods are today, week, month or billing cycle.
- Count unfiltered records and requests independently. People search makes no paid per-person reveals. Check the returned risk grade before using an address. The adapter excludes grade D addresses from normalized email results.

## Runtime evidence

[Runtime 0.0.6](https://github.com/absolutejs/engagement-adapters/pull/7) addresses five reproduced failures. Company search caps matches after domain filtering while preserving the original record count. Blank revenue and employee counts remain unknown and explicit zero survives. A status array no longer passes as a successful envelope. Plain-text throttling preserves retry timing and cancellation survives an ignored abort signal.

The isolated consumer exercises all four source methods and nine client operations with synthetic responses. It checks request routing, observation metadata, normal misses, grade filtering, ambiguous companies and the runtime regressions. It uses Engagement 0.0.15 and Health 0.7.0. Live quotas, plan entitlements and contact accuracy remain unverified.

[Provider 0.0.7](https://github.com/absolutejs/engagement-adapters/pull/8) adds the checks separately. Both local builds passed 33 package tests.
