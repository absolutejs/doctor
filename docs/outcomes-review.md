# Outcomes audit

Run `bun tests/deep-audits.mjs outcomes` for 90 source examples and an installed memory and Drizzle comparison. Use `bun tests/deep-audits.mjs --runtime-fixes outcomes` to replay the earlier runtime patch.

## Integration checks

- Define an ordered list of distinct outcome names and label each artifact kind. Use increasing numeric bucket maxima and distinct labels, including the overflow bucket. String features can be open or have a fixed set of values.
- Record a globally unique artifact ID, owner, kind and feature snapshot. Attribute an outcome to the same owner and artifact. Repeated outcomes are counted once. Keep owner-specific queries scoped to the owner. A product-wide query needs separate authorization.
- Choose a positive sample threshold. Wait for readiness before interpreting comparisons. Set a positive slice floor and a minimum absolute lift between zero and one. The confidence flag is a heuristic.
- Memory storage is temporary. Use a Drizzle database with select and insert support for persistent storage. The Drizzle factory already records health events. Wrap custom stores with `watchOutcomeStore`.

## Release evidence

[Runtime 0.5.2](https://github.com/absolutejs/outcomes/pull/6) fixes three reproduced issues. Duplicate outcome names could yield rates above 100%. Changes to input dates, feature objects or returned query results could alter the memory ledger. Open labels matching inherited object properties could corrupt aggregation. Direct access to the memory store's public debugging arrays remains mutable.

[Provider 0.5.3](https://github.com/absolutejs/outcomes/pull/7) reviews nine imports and four methods on each store. Both builds passed 21 tests. The installed fixture compares memory and PGlite with the same two owners, rejected attribution, repeated events, snapshots, readiness, evidence and lift. It tests an isolated schema without applying production migrations.
