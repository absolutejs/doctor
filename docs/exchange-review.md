# Agent Exchange diagnostics

Use Doctor 0.31 or AbsoluteJS 0.20.0-beta.550. Select direct dependencies by their package names. For example, a service using the OAuth client with Redis sessions can run

```sh
absolute doctor --agent-exchange-oauth --agent-exchange-oauth-stores --production
```

Use `--agent-exchange` for the core package, `--agent` for its `@absolutejs/agent/exchange` re-export, or `--all --production` for all direct packages. The standalone `absolute-doctor` CLI uses the same engine. Add `--metadata-only` to omit source review.

## What to review

The following selectors use the `--agent-exchange-` prefix except for core. Checks inspect recognized imports, bound calls and bounded literal lists without running application code. Dynamic values can require manual review. No provider requests, approval prompts, database queries, clipboard writes or code deliveries occur in these checks.

| Packages                                       | Review                                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core                                           | Sender authorization, envelope sealing and delivery, receiver consent and replay consumption, approval callbacks, processing modes, limits and standing mandate wiring.   |
| permissions, broker                            | Catalog IDs, revisions and exact origins, saved permission risk restrictions, credential resolution, registered executors and claim storage.                              |
| mandate-stores, mandate-webcrypto, postgres    | Redis and Postgres store clients, tenancy where required, signer key IDs, verifier resolution and ES256 compatibility with a directly wired WebCrypto signer.             |
| oauth, oauth-stores, oauth-webcrypto           | HTTPS issuer and endpoints, pushed authorization requests, scopes and authorization details, session sealing, single-use consumption, DPoP and literal grant credentials. |
| google, microsoft, provider-conformance        | Gmail descriptor references, tenant-specific Graph configuration, descriptor checks and explicit sandbox prerequisites. Use evidence for the actual descriptor result.    |
| webauthn                                       | Relying party and origin alignment, user resolution, credential storage, approval and client callbacks. Version 0.6.4 admits Auth 0.113.                                  |
| a2a, secure-messaging, secure-messaging-stores | Execution and preparation credentials, authorization, routing, receipt persistence, message sizes and lifetimes.                                                          |
| email, discovery                               | Candidate and lookback limits, selection policy, challenge or temporal correlation, service URL and discovery limits.                                                     |
| destinations, http-destination                 | Duplicate IDs and overlapping origin, operation and secret-kind routes, fixed HTTPS destinations and credential callbacks.                                                |
| browser, local                                 | Exact service origins, browser path restrictions, authorization before submission, account success checks and private clipboard wiring.                                   |

A source finding cannot establish that storage is durable, a key is protected, a relying party controls a domain or an authorization callback enforces the correct tenant. Test those properties with isolated accounts, revocation and replay scenarios.

## Conformance evidence

Install `@absolutejs/agent-exchange-provider-conformance@0.4.0` as a direct dependency. In trusted code, use the descriptor that the application actually selects. For example, to inspect the Gmail adapter offline, run the following in a private directory.

```ts
import { writeFile } from "node:fs/promises";
import { GOOGLE_GMAIL_OAUTH_PROVIDER } from "@absolutejs/agent-exchange-google";
import { inspectOAuthConformance } from "@absolutejs/agent-exchange-provider-conformance";

const report = inspectOAuthConformance(GOOGLE_GMAIL_OAUTH_PROVIDER);
await writeFile("exchange.json", JSON.stringify(report), {
  flag: "wx",
  mode: 0o600,
});
```

```sh
absolute doctor --agent-exchange-provider-conformance --evidence exchange.json
```

This example is expected to fail the hardened profile with Gmail adapter 0.2.2. The Graph 0.2.2 descriptor also lacks required capabilities. Unknown features fail closed. A descriptor assessment says nothing about a live account or token.

For an active A2A review use `await inspectSandboxA2aConformance(target)` with the provider package's sandbox fixture contract and a new file. **This executes requests.** Use only a disposable sandbox, synthetic inputs, separate test credentials and `acknowledgeExecution: "sandbox-only"`. Never point it at production. The eight findings cover discovery, profile, authentication before parsing, separate credentials, negotiation, prepared execution, task redaction and replay convergence.

Review one snapshot at a time within one minute. Doctor accepts at most 4 KiB and only the complete boolean check set for the profile. It rejects unexpected fields and does not print provider names, tokens, URLs or raw findings. These local snapshots are operator-supplied evidence. Remove them after use.

## Reproducing the checks

Run `bun tests/exchange-consumer.mjs` after building Doctor. It installs all 22 packages, tests package isolation, source redaction, two published OAuth descriptors, a synthetic complete descriptor and an offline A2A failure. Set `ABSOLUTE_SPEC` to exercise the framework CLI. The provider conformance suite exercises the successful sandbox, credential reuse and protected-data leakage against its own in-process fixtures.

## Exchange 0.8 cutover

For Agent 0.53 and Exchange 0.8, review the live tenant and caller guard, the exact prepared request, Agency lookup and the protected durable ledger used by the receiver, broker and clipboard recipient. Production checks flag explicit synthetic configurations. Review dynamically supplied implementations separately. Static inspection cannot establish whether a grant remains current or storage is durable.

Migrate Secure Messaging to contract 3 on both devices. Verify the independently prepared request and device pair before storing a receipt. Require a tenant-bound protected codec in Redis and PostgreSQL. Quarantine legacy receipts and pending writes offline. Reconcile each started delivery against provider evidence before issuing new authority. Test revocation between preparation and dispatch, duplicate delivery after restart and receipt conflicts.

## PostgreSQL operations

Exchange PostgreSQL 0.4 adds createPostgresExchangeOperations and createWebCryptoExchangeCodec. Run absolute-doctor --agent-exchange-postgres --production in the host application. Review the tenant, caller, transaction runner, current permission check, key map and storage codec. Doctor checks wiring without using keys, querying the database or calling a provider. Test revocation and key rotation against a disposable database before enabling traffic. Keep the migration and review APIs restricted to verified operators.
