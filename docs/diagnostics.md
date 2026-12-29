# Doctor coverage and review queue

Use [package-owned releases](provider-releases.md) to find the npm versions that ship individual Doctor checks.
Start with [diagnostic completeness](completeness.md) for open audits and [package review status](reviews.md) for baseline decisions, guides and tests.
Use the [coverage matrix](coverage.md) to look up a package and the
[machine-readable snapshot](coverage.json) for exact versions, archive
digests, declared slots and observed calls. This is a maintained sample of
published versions. A new release can be checked before moving the pin.
The refreshed census matched 265 distinct public package names in the
AbsoluteJS checkouts, including workspace members and the BVM launcher.
Private projects, worktrees, duplicate app copies and generated platform
binaries are excluded. A package can have several kinds of evidence.

## Comparing local checkouts

Run `python3 scripts/workspace.py ~/abs` locally to compare the pinned
names against tracked package files in primary checkouts. This reads
committed HEAD trees, including nested packages outside workspace globs.
It deduplicates by package name and never sends unpublished names to npm.
A missing or extra name exits nonzero. Version differences are advisory
because checkouts can lag or generate versions at release time. Confirm
ownership and publication before adding a name. Review malformed JSON and
repositories with no committed HEAD separately.

## Reproducing the matrix

From a checkout with Bun, Python 3 and the frozen dependencies installed,
use the following commands. They require network access to the npm registry.

```sh
bun scripts/coverage.ts --check
bun scripts/coverage.ts
bun scripts/coverage.ts @absolutejs/auth@0.113.3
```

The first checks the matrix, snapshot and review tracker. The second regenerates them with
the existing pins. The last updates or adds exact versions. Review changes
in Git before committing. Keep the previous pins for unpublished work.
When adding a repository, include all published workspace members, even
those outside declared workspace globs. Review removals explicitly.

The collector verifies SHA-512 and package identity. It reads JSON and
records whether exported files exist without installing package dependencies,
loading application modules or invoking providers. It rejects conflicting
archive entries. The scanner runs Doctor's metadata checks against a
synthetic project with no environment keys, then tries direct named calls
from each manifest, including unresolved arguments for slots. It records
recognition even when the correct result is a skip. It does not infer
adapter validity from a successful parse. Provider exports are listed
separately because those packages handle their own host checks.

## Review queue

The [offline contract review](census-audit.md) explains how to reproduce
the 204 additional package checks and reopen rows when contracts change.
The [completeness tracker](completeness.md) lists the selected public calls
separately from the source probe.

Start with the [open reviews](reviews.md#resume-here). After reviewing
a package, add its exact census pin, guide and regression test to
[reviews.json](reviews.json). Use a test alone to record partial work.
Set `report` for a dedicated runtime report outside the source probe. For
a metadata decision, explain the boundary in `generic`. Only advance a
decision pin after checking changes since the last review.

Run `bun scripts/reviews.ts` to rebuild the tracker offline or append
`--check` to detect drift. The full coverage command also updates it.

- **Sessions, services, analytics and reporting** have an [integration review](integration-review.md).
- **Storage, workers, meetings and integrations** share an [adapter review](adapter-review.md) with Artifacts and Stock Images.
- **Email and RAG** have a [delivery and checkpoint review](email-review.md).
- **Recovery** has a [report review](recovery-review.md).
- **HTTP and Rate Limit** have a [transport and admission review](network-review.md).
- **Egress** has an [outbound request review](egress-review.md).

- **Auth, Auth Twilio and Auth Expo** have a [package review](auth-review.md).
  Repeat the consumer checks after changing the scanner or Auth manifests.
- **Blob** has a [storage adapter review](blob-review.md). Run the packed
  consumer after changing direct factory detection or storage manifests.
- **Disputes** have an [evidence and loss review guide](dispute-review.md).
- **Returns and exchanges** have an [inspection and settlement guide](returns-review.md).
- **Loyalty and referrals** have a [migration and refund guide](loyalty-review.md).
- **Gift cards and store credit** have a [balance and refund review](gift-card-review.md).
- **Discount reservations and paid exceptions** have a [discount review](discount-review.md).
- **Counted inventory and held payments** have an [inventory review](inventory-review.md).
- **Storefront fulfillment, CustomCat, Dubow, EasyPost and procurement** have a [fulfillment review](fulfillment-review.md).
- **Commerce and Commerce Barcodes** have a [provider review](commerce-review.md).
- **Policy, Outcomes and Agent Reputation** have a [persistence review](persistence-review.md).
- **Sync** has a [cluster bus and CRDT review](sync-review.md).
- **Discover and Engagement** have a [source and capability review](discovery-review.md).
  Repeat the packed consumer checks when changing argument selection or source contracts.
- **Queue and Compute** have a [worker health review](worker-review.md).
- **Wallet, Agent, Billing, MCP, Commerce, NMI, Stripe and Square** have a [payment review](payments-review.md).
- **MCP, A2A, WebMCP and Agents MCP** have a [protocol and authorization review](protocol-review.md).
- **Agency, Execution, Agent Trust, Discovery and Conformance** share an [authorization and certification review](control-review.md).
- **Secure Messaging** has a [dispatch and recovery checklist](messaging-review.md).
- **Agent Exchange** has a [permissions, OAuth, delivery and conformance review](exchange-review.md).
- **Agent** has a [stack, execution and tool review](agent-review.md).
- **AI** has a [provider and request review](ai-review.md).
- **Voice, its 17 adapters and Voice Tester** have a [readiness and routing review](voice-review.md).
- **Attest** has a [release evidence and signature review](attest-review.md).
- **Consent** has a [tracking, GPC and withdrawal review](consent-review.md).
- **Compliance** has a [consent, deletion and signed SOC 2 evidence review](compliance-review.md).
- **Audit** has a [required delivery and transactional outbox review](audit-review.md).
- **Logs** has a [buffering, sinks and shutdown review](logs-review.md).
- **Incidents** has a [lifecycle and delivery review](incidents-review.md).
- **SLO** has a [release and incident decision review](slo-review.md).
- **Reliability** has a [transaction and webhook recovery review](reliability-review.md).
- **Dispatch and 13 adapters** have a [messaging and notification review](dispatch-review.md).
- **Secrets** has a [credential delivery and rotation review](secrets-review.md).
- **Deploy** has a [release and rollback review](deploy-review.md).
- **Health** has a [probe settings and runtime review](health-review.md).
- **Observability** has a [browser, relay, tracing and metrics review](observability-review.md).
- **Autoscaler** has a [fleet policy and recovery review](autoscaler-review.md).
- **Runtime and Router** have a [capacity and recovery review](capacity-review.md).
- **Metering** has a [ledger, budget and delivery review](metering-review.md).
- **Billing** has an [invoice and historical pricing review](invoice-review.md).
- **Frontend** diagnostics live in the framework CLI. Use `absolute doctor --framework-only --production` after building.
- **Tooling** has a [prerequisite, deployment and provider review](tooling-review.md). Prioritize high-impact configuration errors
  and use the original helper inventory below to find existing validators.
- **New metadata-only packages** also need a decision. For pure libraries, document why
  discovery or type checks suffice. For operational packages, record an
  example of a preventable failure before adding a check.

For every review, record the evidence, the owner of validation, one passing
and one broken application where meaningful, behavior on unknown input,
and remaining runtime obligations. Exercise metadata-only and unrelated
projects. Recheck the packaged export, update the pins after publishing
and link the review here. Discovery alone never closes a review.

## Original diagnostic inventory

[The inventory](./diagnostic-inventory.json) covers the 262 exact npm versions in
[the discovery snapshot](https://github.com/absolutejs/manifest/blob/a7743283d170f73c7bb6950128566ad72a7ea31a/docs/coverage-2026-12-16.json).
The package metadata comes from archives verified against the recorded SHA-512
digests. It describes the baseline before the new providers in this rollout.
The companion source scan records candidate exported functions, classes and
scripts by name. It can miss re-exports and includes unrelated helpers.
A matching name alone never authorizes a call.

## Where checks belong

| Evidence                                                                     | Who checks it                                                                                                                                                       |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package requirements, Bun range, adapter contracts and declared requirements | Doctor reads metadata. 84 packages declare implementations, including 58 with environment requirements, 27 with peers and 16 with services. 26 hosts declare slots. |
| Queue wiring and Compute native artifacts                                    | Providers inspect source or build outputs. Optional worker reports cover leases, pool pressure and recovery.                                                        |
| Project package exports                                                      | Manifest reuses its coverage validator.                                                                                                                             |
| Release history                                                              | Changelog parses local JSON without loading pending entries or querying npm.                                                                                        |
| JavaScriptCore support                                                       | Isolated JSC reuses the resolver behind its CLI on focused and all runs.                                                                                            |
| Messaging registration, consent and durable storage                          | Dispatch readiness helpers need operator assertions or authenticated APIs. Do not infer those from installed SDKs.                                                  |
| Commerce launch readiness and health checks                                  | Require an application configuration or running services. Keep these in application tests until the caller can supply explicit evidence.                            |
| HAR capture and diagnostic archives                                          | Require an explicit capture target and privacy review. Never start capture during package discovery.                                                                |

Run the CLI against representative consumers when adding a provider. Include a
missing prerequisite, a working case, an unrelated app and metadata-only mode.
Check the actual packed export in a new project. A valid manifest establishes
discovery only. Runtime wiring, provider availability and service reachability
are separate results.

See [membership reconciliation](membership-review.md) for subscription scope checks and private provider audits.
