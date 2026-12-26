# Integration diagnostics in Doctor 0.133

See [Doctor 0.134 priority audits](priority-review.md) for the follow-up on all 15 open packages from this group.

Run `absolute-doctor --browser-session --production` in the host project, replacing
the selector with the package you want to review. Doctor follows named imports,
aliases and direct factory receivers. It reads visible source without executing the
application. An error takes precedence over a production warning or a skipped
dynamic value. Review skips against the actual host configuration.

The [completeness queue](completeness.md) distinguishes an audited scope from
a baseline check. The [registry](../src/integrations.ts) selects a rule by exact
import and export. [Client methods](../src/packageChecks.ts) also require the
matching factory. Destructured methods, arbitrary wrappers and values populated
by another service can evade static analysis.

## Browser Session

```ts
const pool = createBrowserSessionPool({
  authorize,
  launch,
  maximumSessions: 4,
  lifetimeMs: 60_000,
});
await pool.create(actor.id, {
  ownerId: actor.id,
  accountRef: approved.account,
  resourceRef: approved.resource,
  serviceOrigin: "https://accounts.example.org",
});
```

In [Browser Session](../src/browserSession.ts), set 1–20 sessions, a 1,000–3,600,000 ms
lifetime, and callable launch and authorization hooks. Use functions for optional
`now` and `onClosed`. An unconditional true authorization result warns in production.
Use a nonblank Chromium executable path when overriding it. Limit each response
to 1,024–33,554,432 bytes. Keep the actual Playwright worker isolated with
bounded resources and egress. Doctor cannot establish isolation from a callback.

Use matching owner and actor IDs, nonempty account and resource references and
an exact HTTPS origin on the default port. Inspect, close, interact and verify
require actor and session IDs. Interact and verify also require work callbacks.
Recheck authorization before submission. Test revocation and expiration in the
host. Stop and metrics take no configuration. The failure classifier maps
exceptions to public codes and needs no configuration check.

The Playwright helpers need a live page. For human input, supply an exact approved
origin, a click within 1280 × 800, a scroll within ±2000 pixels, a supported key,
or 1–4096 characters bound to a current focus ID. Refresh focus after document
changes. Keep previews human-only. Static checks cannot verify masking, live
focus or whether the page changed after authorization.

Pass a pool with `metrics()` to the health factory. Use positive `windowMs` and
`failAfter`, nonnegative `graceMs`, a callable clock and a nonblank group.
Use the exported launch, capacity and termination check names for descriptions
and exclusions. Keep termination monitoring enabled. The optional Health peer
accepts versions from 0.6 up to 0.8 exclusive. The [peer tests](../tests/doctor.test.ts)
exercise absent, compatible and incompatible installations.

## Business clients

The [client checks](../src/businessClients.ts) cover the following setup and
method inputs. These four packages have no required peer packages at the audited
pins. Inject callable transports and test abort, authorization, pagination and
retries in the host. A recognized function cannot prove its return type.

| Selector | Visible checks and fixes | Runtime boundary |
| --- | --- | --- |
| `--hcss` | Provide client ID and secret up to 4096 characters. Use positive safe integers for timeout, response bytes, item and page limits. Supply a business unit UUID to jobs and a job UUID to job materials, material budgets and cost codes. | Business unit listing has no arguments. The error class has no setup. Check access and provider units with the correct tenant. |
| `--job-sources` | Inject authorized fetch. Limit pages to 100, jobs to 10,000, response bytes to 32 MiB and timeout to 120 seconds. For validation, board keys and list requests use a board slug with Greenhouse, Ashby or Lever. EU works only with Lever. | URL parsing returns a board or null and has no policy settings. Verify the optional cancellation signal and partial feed handling. |
| `--quickbooks` | Select production or sandbox, a 1–30 digit realm and a token callback. Use valid entity names, catalog offsets from 1 to 100,000 and numeric reference and bill IDs. For bill payloads and createBill use USD, real calendar dates, up to 21 document characters, a note and 1–100 lines with positive two-decimal amounts. Use a stable 1–50 character alphanumeric or hyphenated request ID. | Company lookup takes an optional signal. The error class carries failure details. Confirm tenant, token scope and prior submission state before retrying. Long or spread arrays may require manual review. |
| `--procore` | Select environment, token callback, optional signal and positive request, page, byte and item limits. Use positive company, project and log IDs. Validate dates, hours, minutes, text and up to ten distinct upload IDs before creating a delivery. Upload PDF, JPEG, PNG or plain text with a simple filename. | Company listing has no arguments. The error class has no setup. Check permissions, file bytes (1 byte to 2 MiB), cancellation and server receipt. |

## Additional checks with open audits

| Packages | What to fix or confirm |
| --- | --- |
| Arazzo, Attach | Provide distinct action IDs, workflows and paths, object input schemas and valid OAuth settings. Supply dotted lowercase file extensions and enforce the size cap before upload. |
| Audiense, Audit Elysia, Calendar | Use a credential-free service URL, valid Basic client ID, an audit handle with append, callable hooks and a valid request header. Pass an AbortSignal to calendar calls or enforce fetch deadlines. |
| Commerce Operations, Commerce Wishes | Check supplier and webhook destinations, keep tokens nonblank, and separate server and collection keys. |
| Insights, Performance, Product Analytics | Respect consent, use complete queue storage and database handles, and check rollup intervals and endpoint paths. Keep event/version pairs unique and bound retention and numeric fields. |
| Search | Check tenant cache scope, reader timeout and fallback reserve, allowed redirect origins, robots product token, Brave header values and renderer isolation. |
| Support, Tour | Supply a database handle and valid response and purge windows. Keep tour storage keys nonblank and provide live and demo bindings. |
| Vulnerabilities, Ubuntu, Witness | Supply an identified asset, scan counts and policy bounds, and at least one Ubuntu component. Use an HTTPS witness origin, persistent storage and backup monitoring. Check schema initialization before using Bun SQL. |
| EPSS, OSV | Provide a nonempty list of CVE identifiers or package and commit queries respectively. |
| Enrich, Hotkeys | Use known DNS, SMTP or verifier health names. Supply an event target with add and remove handlers and a boolean preventDefault option. |

Health integrations validate timing, check names and production exclusions where
available. Runtime probes and host policy remain the application's responsibility.

## Reproduce the inventory

From the repository root, run the following with npm registry access.

```sh
directory=$(python3 -B scripts/integrationArchives.py)
node scripts/integrationExports.mjs "$directory"
bun scripts/completeness.ts
bun test tests/reviews.test.ts tests/integrations.test.ts
bun run build
bun tests/integrations-consumer.mjs
bun tests/integration-contracts.mjs
bun tests/integration-peers.mjs
```

The archive reader checks SHA-512 against [coverage.json](coverage.json). The
TypeScript inventory reads exported type entry points without executing the
packages. It omits manifests and records unresolved paths. External re-exports,
wildcards and methods returned by factories still need manual inspection.
The packed consumer tests both valid and broken calls and checks selection
and redaction. No provider credentials or live sessions are needed.

The [contract test](../tests/integration-contracts.mjs) calls the pinned
clients' own local validators in a separate disposable consumer. It checks
accepted and rejected boundaries and fails if a transport, authorization,
token or browser launch callback runs. This test is separate from Doctor's
static scan.

## Ubuntu advisory integration

For `--vulnerabilities-ubuntu`, provide at least one component with a nonblank
package name, version and `Ubuntu:<release>` ecosystem. Supply a function when
overriding fetch. Use Vulnerabilities 0.14 up to 0.18 exclusive and the OSV
adapter 0.1.8 up to 0.2 exclusive. The contract test checks the adapter against
the pinned OSV implementation using synthetic advisory metadata, including
alias preservation, the canonical source URL and rejection of invalid times.
The URL builder and normalizer operate on individual records and have no
persistent configuration. Verify feed freshness, package inventory and
network availability in the host.

The [peer test](../tests/integration-peers.mjs) uses each package's installed
manifest and simulates an absent peer, a version in range and a version outside
the range. It exercises Doctor's metadata decisions. Runtime interoperability
requires separate tests with the actual dependencies.

## Release verification for 0.133.0

The [release commit](https://github.com/absolutejs/doctor/commit/5c8c16869b5483ed8d74b536b1d947574360530a)
passed 320 local tests and the [Linux, macOS and Windows checks](https://github.com/absolutejs/doctor/actions/runs/51889277727).
The [publish workflow](https://github.com/absolutejs/doctor/actions/runs/51889277741)
rebuilt the package and published with [signed provenance](https://search.sigstore.dev/?logIndex=4591000489).
The local build, CI artifact and [npm download](https://www.npmjs.com/package/@absolutejs/doctor/v/0.133.0)
matched byte for byte. The Doctor entry in [coverage.json](coverage.json) records
the SHA-512 integrity value.

With `DOCTOR_SPEC=0.133.0`, the three consumer scripts above verified 91 import
pairs across 45 packages, five client method pairs, 61 manifests, six offline
contract fixtures and 294 outcomes for 98 peer declarations across 42 packages.
These counts measure test coverage. See the [audit queue](completeness.md)
for outstanding package work.
