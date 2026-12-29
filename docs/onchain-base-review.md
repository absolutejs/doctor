# Onchain Base audit

Run `bun tests/deep-audits.mjs onchain-base` for 54 source examples and an installed offline integration. Use `bun tests/deep-audits.mjs --runtime-fixes onchain-base` for the earlier lookup and manifest fixes.

## What works

Pass `baseAdapter()` directly to `createOnchain`. The adapter is a scaffold. Its GitHub lookup checks the HTTP status for a commit reference. Even a successful lookup cannot establish authorship. Wallet creation, signing, minting, chain reads and randomness are unavailable. A claim stops at the initial read. Use the local adapter for development.

Production calls warn about this limitation. Doctor checks injected fetch callbacks, HTTP endpoints, literal credentials and nonzero contract address shape. Chain options remain accepted for compatibility and have no effect on the lookup. Keep credentials outside source. Generated wiring now requests only an optional GitHub token.

## Release evidence

[Runtime 0.0.7](https://github.com/absolutejs/onchain-adapters/pull/5) refuses malformed repository coordinates before calling fetch. Previously it accepted any successful HTTP status as a completed lookup. Unexpected success responses now count as protocol errors. The README and manifest describe the implementation and no longer direct users to supply unused chain credentials.

[Provider 0.0.8](https://github.com/absolutejs/onchain-adapters/pull/6) adds the package-owned integration checks. Both builds passed eight tests. The installed consumer checks the manifest, composes the adapter with Onchain 0.2.1 and injects nine HTTP responses covering success, protocol errors, missing commits, credentials, permission, rate limits and outage. It uses no live GitHub account or blockchain.
