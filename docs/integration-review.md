# Integration checks in Doctor 0.132

See the [deeper integration audit](integration-depth.md) for later changes and open work.

Select installed, direct packages by name. For example, run
`absolute-doctor --browser-session --chat-matrix --production` from the
application directory. A focused scan follows supported imports and aliases
without launching browsers, fetching data or sending credentials.

```ts
import { createBrowserSessionPool } from "@absolutejs/browser-session";

createBrowserSessionPool({ launch, maximumSessions: 4 });
```

This fails because the pool has no authorization callback. Supply the
application's access policy as `authorize`. A callback supplied by another
service can produce a skip. Test both denial and authorized access with
the actual policy before deployment.

The [coverage matrix](coverage.md) lists detected functions. The
[review tracker](reviews.md) links each decision to its tested version.
A successful finding applies only to the visible fields. Unknown inputs
can require host review, and a visible error takes precedence over a skip.
Findings identify fields without printing the submitted values.

## Session, identity and messaging

| Selectors | What Doctor checks | What the host verifies |
| --- | --- | --- |
| `--browser-session` | Launch and authorization callbacks, pool capacity, lifetime and Chromium response limits | Owner isolation, expiration and cancellation |
| `--chat`, `--chat-matrix` | Checkpoint store argument and callbacks, Matrix HTTPS origin, token and connection ID | Trusted account binding, atomic commits and recovery after a gap |
| `--calendar` | Provider selection and token for publishing, reading and watches | Token scope, watch renewal and replay handling |
| `--devices` | Permission callback for push lifecycle | Platform permission and consent changes on device |
| `--scoped-state` | Initial state entries and boolean preservation flags | User isolation and session cleanup |
| `--e2ee`, `--e2ee-mls`, `--e2ee-webcrypto` | Provider metadata, authentication and protected state callbacks, key resolver and plaintext limits. Production warns on explicit private key export. | Provider compatibility, key custody and runtime policy |
| `--key-transparency`, `--key-transparency-memory` | Provider, view store, evidence ages, log ID and authorization callback. Memory history warns in production. | Durable history across restarts and authorized updates |
| `--audit-elysia`, `--handoff` | Audit dependency, redaction and failure hooks, observer and storage settings. A production recorder with neither storage nor observer warns. | Durable delivery, redaction and operator recovery |

## Commerce and external services

| Selectors | What Doctor checks | What the host verifies |
| --- | --- | --- |
| `--commerce-operations`, `--commerce-operations-promostandards` | Supplier and webhook IDs, endpoints, account and password, inventory and ordering routes | Destination approval, delivery and retry behavior |
| `--commerce-wishes` | Public and private key inputs and optional fetch callback | Merchant identity and payment reconciliation |
| `--esign-docusign`, `--esign-dropbox-sign` | OAuth clients, account and callback credentials, token sources and test mode | Account binding and authenticity of received events |
| `--hcss`, `--procore`, `--quickbooks` | Client credentials or access token callbacks, environment, realm and supported request limits | Correct company, tenant and accounting environment |
| `--machines-bridge` | Server, bridge token and selected transport | Authorized local devices and target server |
| `--attach` | Dropbox app key and Google Drive client ID and API key | File permissions and accepted content |
| `--job-sources`, `--search` | Supplied fetch and page limits for job boards, API key and timeout for Brave | Network policy, quota and result completeness |
| `--audience`, `--audience-audiense` | Generation and embedding callbacks in the second argument, connector credentials | Approved data use and provider access |
| `--partnership` | Candidate ledger operations, policy versions and retention settings | Correct ownership boundaries and retention enforcement |
| `--arazzo` | Description of the action projection, OpenAPI location and action list | Document validity and per-action authorization |

## Analytics and application behavior

| Selectors | What Doctor checks | What the host verifies |
| --- | --- | --- |
| `--analytics` | Unique dimension and measure names, sensitive dimension labels, group limits and minimum cohort size of two | Tenant boundaries and actual cohort suppression |
| `--attribution` | Boolean Reddit consent and explicit Google consent states. A denied choice is valid. | Withdrawal and prevention of unapproved tracking |
| `--insights`, `--product-analytics` | Database and browser callbacks, enabled predicate, endpoints and identity | Consent before starting, lifecycle cleanup and event handling |
| `--performance` | Resource endpoint, route cardinality, batching and timing settings | Representative load and delivery under backpressure |
| `--support` | Database input and optional change callback | Ticket access and private note visibility |
| `--blog`, `--tour` | Site metadata, post list, reactive steps, checklist and hotspot callbacks | Rendered paths, accessibility and navigation |

## Defensive reporting

`--vulnerabilities` checks that evidence includes the asset and scan summary.
`--vulnerabilities-epss`, `--vulnerabilities-kev`, `--vulnerabilities-osv`
and `--vulnerabilities-ubuntu` review the supplied feed lists, optional
fetch hooks and applicable retry settings. `--vulnerabilities-witness`
checks host authentication, service dependencies and state persistence
callbacks. Verify freshness, provenance, persistence and recovery in
the deployment. These scans perform no live lookups.

## Evidence and limits

Run `bun test tests/integrations.test.ts` for the
[offline cases](../tests/integrationCases.ts). After `bun run build`, run
`bun tests/integrations-consumer.mjs` for the packed package. The consumer
checks 62 supported imports across 43 packages against non-failing and
broken examples, verifies metadata-only and unrelated selections, and
checks manifest discovery across all 61 packages in this review. It isolates
source findings from unrelated peer setup.

The [metadata decisions](reviews.md#intentionally-generic) explain why
18 packages in this group rely on existing validation. For example, the
framework CLI owns frontend checks and the DBML CLI owns explicit schema
exports. Revisit these decisions when new package versions add app settings.

## Release verification for 0.132.0

The [release commit](https://github.com/absolutejs/doctor/commit/055001a9088454cbca5773a698b472dba79c7d8c)
passed 257 local tests and the [Linux, macOS and Windows checks](https://github.com/absolutejs/doctor/actions/runs/51885365302).
The [publish workflow](https://github.com/absolutejs/doctor/actions/runs/51885365254)
rebuilt Doctor and published with [signed provenance](https://search.sigstore.dev/?logIndex=4590860187).
The local, CI and npm tarballs matched byte for byte. The Doctor entry in
[coverage.json](coverage.json) records their SHA-512 integrity value.
The consumer test passed all 62 import pairs and 61 manifest checks with
[0.132.0 from npm](https://www.npmjs.com/package/@absolutejs/doctor/v/0.132.0).
