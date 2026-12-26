# Doctor 0.135 integration audits

This review covers the remaining 40 of the [61 pinned integrations](completeness.md).
Thirty-nine have callable APIs. Renown exposes a CLI and package metadata.
The [records](completeness.json) identify each checked import and client method.
The [export inventory](integration-exports.json) includes additional helpers,
constructors and entry points outside this scope. A sign-off applies to the
listed offline checks at the recorded version.

Run `absolute-doctor --chat-matrix --production` with the desired selector.
Fix visible contradictions before deployment. Review production warnings
and check dynamic inputs in the host. Doctor follows direct imports and
simple client assignments. It cannot resolve every alias, mutation, spread,
wrapper or computed option. Host behavior and other public helpers remain
outside this audit.

| Package | Checked inputs | Fixes and remaining host checks |
| --- | --- | --- |
| absolute | API client fetch, headers, base URL and five HTTP verbs | Use root-relative routes and a credential-free base URL. Check generated routes, frontend builds and server responses in the app. |
| admin | Static roles and site capabilities | Choose a role that grants the requested capability. Verify the authenticated user and actual permissions on the server. |
| analytics | Schema dimensions, privacy, cohort limits and quantiles | Remove sensitive dimensions and use quantiles from zero through one. Verify observation data and cohort isolation at ingestion. |
| attribution | Storage, retention and Google Ads and Reddit consent | Supply getItem, setItem and removeItem together. Verify consent transitions, storage persistence and tag delivery in a browser. |
| audience | Entity text, posts, signals and generation callbacks | Provide generateObject and add embed for affinity profiles. Model output quality and provider quotas require host tests. |
| blog | Site URLs, paths, authors and post collections | Use lowercase hyphenated author IDs and paths without queries or fragments. Check duplicate post slugs, dates and generated feeds at build time. |
| chat | Delta adapter, checkpoint reads and commits | Implement readChanges for incremental sync and commit changes atomically. Test expired checkpoints and concurrent writers with the real store. |
| chat-matrix | Matrix origins, cursors and room IDs | Use HTTPS and a null initial cursor. Joined rooms take a single page. Test token permissions and server pagination separately. |
| collectibles | Seeded edition catalogs, weights, supply and attempts | Use distinct keys, positive weights and whole supplies. Verify rarity and serial allocation across the actual collection. |
| commerce-barcodes-bwip | Barcode formats, values, dimensions and text options | Choose a supported symbology and positive sizes. Scan printed samples to verify check digits and printer resolution. |
| commerce-operations-promostandards | Supplier credentials, SOAP endpoints, mapper pairs and stock filters | Configure inventory and order endpoints and pair custom builders with parsers. Confirm supplier-specific XML and network access separately. |
| commerce-programs | Kit line identity, quantity and cent allocation | Use positive quantities and nonnegative integer cents. Test rounding across the actual cart and validate credits with the store. |
| commerce-stores | Earnings modes, basis points, costs and refunds | Use integer cents and a percentage between zero and 10000 basis points. Confirm release visibility and ledger settlement with the storefront. |
| dbml | Prefix grouping, table names and minimum group size | Supply a table list and positive grouping threshold. Run explicit schema export and migrations in the database environment. |
| devices | Push permission and required adapter capabilities | Provide lifecycle, links, storage, network and platform callbacks. Test permissions and device events on each target. |
| e2ee | Provider identity, roles, protocols, runtimes and security declarations | Declare unique supported modes and audit evidence for audited providers. Confirm assurance and provider behavior independently. |
| e2ee-mls | Authentication service, clock, state protection and membership hooks | Supply credential methods, seal and open callbacks. Test persisted state and membership policy on the deployment target. |
| e2ee-webcrypto | Key resolver, export flags and plaintext bounds | Keep private keys nonextractable unless reviewed. Confirm actual key storage and platform permissions separately. |
| enrich | Health exclusions, contact inputs, pattern and verifier settings | Choose a supported pattern and positive candidate count. Verify consent, DNS and mailbox behavior outside Doctor. |
| esign-docusign | Account origin, signing secrets, OAuth redirects and token calls | Use the HTTPS account origin from DocuSign userinfo. Review sandbox use and validate callbacks against the actual account. |
| esign-dropbox-sign | API key and token precedence, test mode and OAuth calls | Set the webhook API key and review mixed authentication. Confirm callback verification and production delivery with the provider. |
| handoff | Evidence storage, observations, summaries and record fields | Implement append and use a correlation ID across observations. Verify durable retention and reconciliation in the host. |
| hotkeys | Keyboard target, registry clock, bindings and scopes | Pass a handler and a nonblank scope. Test focus, keyboard layout and text-entry behavior in the UI. |
| key-transparency | Provider and view store methods, clock and evidence age | Implement load and save and use nonnegative age and skew. Verify persistence and provider trust separately. |
| key-transparency-memory | Log identity, authorization callback, clock and production use | Provide a log ID and authorization callback. Use durable history in production and test restart behavior. |
| machines-bridge | Socket and poll URLs, transport, timers and hooks | Use HTTPS or WSS in production and a root-relative socket path. Test connectivity, printer discovery and actions on the machine. |
| marketplace | Idempotency key presence and length | Keep keys within 200 trimmed characters. Check uniqueness, authorization and settlement under concurrent requests. |
| partnership | Candidate store, policy versions, clock and entry scope | Provide nonnegative policy values and a company or person kind. Check storage isolation and recheck timing with the real store. |
| rapier3d | WebAssembly memory reservation | Use a nonnegative integer byte count within the 32-bit interface. Test initialization, memory capacity and world stepping on the target. |
| rendering | Invalidation timing, scheduler and lifecycle callbacks | Set the minimum interval from 1 through 60000 milliseconds. Test timer disposal, frame scheduling and GPU resources in the scene. |
| renown | Packaged Renown CLI target and file presence | Reinstall a missing or empty command. The check does not start Renown or access user history, editor state or background services. |
| reports | CSV headers, rows and column alignment | Supply string headers and align each row. Check export authorization, spreadsheet interpretation and chart accessibility separately. |
| scoped-state | Scoped initial values, preservation and direct functions | Supply a value for each field and avoid functions in cloneable data. Test deep cloning, cookies and session isolation in Elysia. |
| svg-parts | SVG input and root markup | Provide SVG markup and review fragments. Check sanitization, geometry, paint selection and rendering in the asset pipeline. |
| theme | Theme preferences, browser target, subscription and setter | Select light, dark or system. Confirm storage, CSP, hydration and media query listeners in the browser. |
| vue-composables | Offset pagination totals, initial page and page size | Use a zero-based page and a positive page size. Test reactive references, updates and hydration in Vue. |
| vulnerabilities-epss | CVE batches, dates, URL and request limits | Use valid CVE identifiers, calendar dates and positive batch limits. Test provider response size and rate limits separately. |
| vulnerabilities-kev | KEV endpoint, catalog metadata, count and CVE IDs | Match count to entries and supply a release timestamp. Validate complete advisory records and freshness during ingestion. |
| vulnerabilities-osv | Query identity, retry policy and advisory timestamps | Identify a package or commit and provide valid timestamps. Test pagination, rate limits and advisory normalization with provider data. |
| vulnerabilities-report | Report scope, source, timestamps, issue IDs and determinations | Supply source details and distinct issue IDs. Use the package schema to validate full evidence, disposition and remediation records. |

## Reproduce the evidence

Run `bun run check:package` and then the following consumer tests.
They install pinned packages in temporary projects with lifecycle scripts
disabled. Set `DOCTOR_SPEC` to test a published version.

- `bun tests/integrations-consumer.mjs` scans valid and broken calls, verifies
  the Renown command and checks all 61 manifests.
- `bun tests/integration-runtime-consumer.mjs` runs the 40 offline fixtures.
  It uses fake callbacks, in-memory stores and local WebAssembly. The Renown
  fixture checks file presence without launching the CLI.
- `bun tests/integration-peers.mjs` simulates missing, supported and incompatible
  peer versions. This tests Doctor's interpretation of package metadata.
  Live transport, database, browser and provider behavior require separate tests.

## Release verification for 0.135.0

[Release 3223b66](https://github.com/absolutejs/doctor/commit/3223b6609b81529d07855873719a88a76af5e46f)
passed 423 local tests and [CI on Linux, macOS and Windows](https://github.com/absolutejs/doctor/actions/runs/51895142283).
The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51895142298)
rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4591224473).
The local build, GitHub artifact and public npm tarball matched byte for byte.
The npm SHA-512 digest is pinned in [coverage.json](coverage.json).

With `DOCTOR_SPEC=0.135.0`, the installed release passed 145 import pairs,
39 client-method pairs and all 61 manifest checks. Offline fixtures passed
for the 40 packages above and the earlier groups of six and fifteen.
The peer suite checked 294 simulated outcomes across 42 packages.
The tracker also tests registration of all 70 client methods against their
factories. Registration checks alone do not establish runtime behavior.
