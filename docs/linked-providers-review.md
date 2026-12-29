# Linked Providers audit

Run `bun tests/deep-audits.mjs linked-providers` for 89 source examples and an installed lifecycle test. Run `bun tests/deep-audits.mjs --runtime-fixes linked-providers` to replay the runtime regression independently.

## Resolver and store wiring

- Configure a durable store with read and revision-checked commit operations. Select one tenant, owner, grant, binding, external account, connector and purpose. Use trimmed identifiers and unique scopes.
- Keep list and resolution requests within that identity. Request only configured scopes. The minimum validity must be a nonnegative integer strictly below the maximum lease duration.
- Authorize each operation. In production, review empty scope sets, synthetic resolvers, non-expiring grants, legacy reads and record-only failure handling. Record-only mode leaves the host responsible for handling unauthorized and insufficient-scope failures.
- Supply actor, evidence, expected revision and verification for account decisions. Adopt at revision zero. For recovery, stop workers and supply the exact outstanding claim. Doctor can check literal declarations. Only the host can establish that workers have stopped.
- The provider checks grant store methods, health wrappers and health thresholds. It cannot establish key suitability, prove persistence or verify provider authorization. The [host guide](linked-accounts.md) covers integration across packages.

## Runtime evidence

[Runtime 0.1.2](https://github.com/absolutejs/linked-providers/pull/7) distinguishes a consumed handle from a successful lease. Previously a caller could submit a failure after authorization refused the lease or while authorization was pending. A report could then revoke an active grant. The handle remains single-use across concurrent requests.

[Provider 0.1.3](https://github.com/absolutejs/linked-providers/pull/8) adds checks for eight imports and seven returned methods. Both builds passed 18 package tests. The installed consumer uses a synthetic revision-checked store, pauses authorization, rejects premature reports, rotates an expired fixture, checks the lease cap and confirms a valid unauthorized report disconnects the binding and clears the token. It uses no live accounts or credentials.
