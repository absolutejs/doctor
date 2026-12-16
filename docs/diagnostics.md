# Diagnostic inventory

[The inventory](./diagnostic-inventory.json) covers the 262 exact npm versions in
[the discovery snapshot](https://github.com/absolutejs/manifest/blob/a7743283d170f73c7bb6950128566ad72a7ea31a/docs/coverage-2026-12-16.json).
The package metadata comes from archives verified against the recorded SHA-512
digests. It describes the baseline before the new providers in this rollout.
The companion source scan records candidate exported functions, classes and
scripts by name. It can miss re-exports and includes unrelated helpers.
A matching name alone never authorizes a call.

## Where checks belong

| Evidence | Who checks it |
| --- | --- |
| Package requirements, Bun range, adapter contracts and declared requirements | Doctor reads metadata. 84 packages declare implementations, including 58 with environment requirements, 27 with peers and 16 with services. 26 hosts declare slots. |
| Queue wiring and Compute native artifacts | Existing providers inspect project source or local build outputs. |
| Project package exports | Manifest reuses its coverage validator. |
| Release history | Changelog parses local JSON without loading pending entries or querying npm. |
| JavaScriptCore support | Isolated JSC reuses the resolver behind its CLI on focused and all runs. |
| Messaging registration, consent and durable storage | Dispatch readiness helpers need operator assertions or authenticated APIs. Do not infer those from installed SDKs. |
| Commerce launch readiness and health checks | Require an application configuration or running services. Keep these in application tests until the caller can supply explicit evidence. |
| HAR capture and diagnostic archives | Require an explicit capture target and privacy review. Never start capture during package discovery. |

Run the CLI against representative consumers when adding a provider. Include a
missing prerequisite, a working case, an unrelated app and metadata-only mode.
Check the actual packed export in a new project. A valid manifest establishes
discovery only. Runtime wiring, provider availability and service reachability
are separate results.
