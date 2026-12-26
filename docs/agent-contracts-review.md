# Agent diagnostics in Doctor 0.140

Run `absolute-doctor --all --production` in the consumer project. These six reviews cover the direct root imports below. The [completion tracker](completeness.md) lists the exact imports, client methods and source handlers. Other versions retain the earlier checks.

| Package | Checked scope | Remaining runtime work |
| --- | --- | --- |
| agent-memory 0.3.0 | Memory clock and visible live store durability, get and put scope, shared access callback, request epoch, update preconditions, provenance fields and UTC timestamps | Verify actors, retention against the actual clock, erasure and write policy on the durable backend. |
| agent-inbox 0.5.0 | Webhook ingest callback, source and header names, body size up to 1 MiB and timeout up to 60 seconds | Authenticate deliveries and test deduplication and recovery with real storage. |
| agent-discovery 0.3.0 | HTTPS registry and document URLs, nonempty submission signatures and required signature fields | Validate the complete document and verify signatures and registry acceptance independently. |
| agent-exchange 0.8.0 | Request and input identities, origins, assurance combinations, mandate IDs, lifetime, processing mode and single use | Check actual approval, replay protection and delivery with the intended counterparties. |
| agent-trust 0.3.0 | Guarded context policy lists, instruction source and authority, sensitive content, taints and required proof fields | Verify proofs against the real scope and review dynamic content at runtime. |
| agent-conformance 0.17.0 | Report profile, observation time, known suites, scenario membership, duplicate cases, error fields and totals | Run the actual harnesses. Consistent reports may still describe failed scenarios. |

## Reproduction

Run `bun test tests/agentExecution.test.ts`, then `bun run build` and `bun tests/agent-execution-consumer.mjs`. Use the 0.140.0 release commit with `DOCTOR_SPEC=0.140.0` to reproduce the historical fixture. The current fixture also covers the [protocol audits](protocol-contracts-review.md). The shared fixture includes the [earlier eight audits](agent-execution-review.md). It scans valid, invalid and unresolved calls and checks that private markers stay out of diagnostics.

The six new fixtures exercise the installed packages locally. Memory denies a cross-tenant read and an old request epoch. Inbox accepts a bounded POST and rejects an oversized one. A fake registry confirms a matching ID and fails a mismatched one. Exchange rejects excess lifetime and repeated use. Trust rejects sensitive context and a web instruction. Conformance checks a complete synthetic suite and rejects inconsistent totals. These exercises use no external services.

## Release verification

[Doctor 0.140.0](https://github.com/absolutejs/doctor/commit/7e3cc879020f92a842e219943c4b0844e6684d06) passed 517 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51910279390). The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51910279302) rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4591987684). The unsigned local tarball, CI artifact and public download matched byte for byte. The verified SHA-512 digest is in [coverage.json](coverage.json).

Fresh npm installs passed 22 API cases across 14 packages, including nine cases for this release. Regression checks covered 265 manifests, 459 broken calls, four CLIs, 1,167 peer outcomes, 145 import pairs and 39 method pairs.
