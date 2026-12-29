# Onchain audit

Run `bun tests/deep-audits.mjs onchain` for 77 source examples and an installed file-backed consumer. Use `bun tests/deep-audits.mjs --runtime-fixes onchain` for the earlier ledger release.

## Integration checks

- Give each custom wallet, attester and mint adapter an ID and the methods required by the adapter kit. Transfer and provenance are optional. Check support before using these features with a custom mint.
- Keep the local adapter for trusted fixtures and development. It accepts caller facts. A file preserves state across restarts and requires a single writer. Keep the local key out of application source.
- Supply a user, unique seed, earning fact and archetype. Use a positive whole edition size and keep the serial within it. Set `soulbound: false` explicitly for transferable assets.
- Use distinct users, a token ID, a supported reason and a stable settlement reference. Retry only the original transfer. For health, use positive failure and window limits. Zero grace is valid.

## Release evidence

[Runtime 0.2.2](https://github.com/absolutejs/onchain/pull/5) fixes three reproduced issues. Callers could mutate stored ownership and history through returned objects. Conflicting retries returned an unrelated success. Identifiers matching inherited property names could appear taken or produce an invalid serial. The patch preserves the JSON layout. It cannot repair earlier incorrect ledger entries.

[Provider 0.2.3](https://github.com/absolutejs/onchain/pull/6) covers four imports and all five returned methods. Both builds passed 23 package tests. The installed consumer reopens a ledger, checks duplicate claims and edition limits, verifies original ownership and tests exact and conflicting retries. It uses synthetic local records only. It makes no external transactions and cannot establish whether a fact is genuine.
