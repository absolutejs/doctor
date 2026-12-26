# Artifacts, Attest and Audit in Doctor 0.143

Run `absolute-doctor --all --production` or select an installed package with `--artifacts`, `--attest`, `--audit`, `--audit-postgres` or `--audit-s3`. The [tracker](completeness.md) links each pin to its handler and fixtures. Doctor checks 25 root exports and eight returned methods in this group. The installed Audit and Attest providers still run alongside these checks.

## Artifacts 0.9.0

For managed artifacts, supply durable Agency execution, a protected catalog with transactions, exact blob pinning and inspection, read and release operations, and the host authorization hooks. Use the existing readiness evidence check to review migration and cleanup. Exercise authorization, exact versions and recovery against the actual stores before deploying.

The legacy generator registry, service, tools and two memory stores require an explicit synthetic fixture. Keep them outside production. Pass the store and registry to the service in the second argument. Tools need a service, owner ID and creator there. Doctor cannot prove that a store will persist data or that a policy callback will authorize the right principal.

## Attest 0.3.1

Use the GitHub Actions issuer, an owner/repository pair, a branch or tag ref, a full lowercase 40-digit commit SHA and a workflow file under `.github/workflows`. Point the SLSA invocation URL at a positive run ID in that repository. Blob and publication paths must name files and cannot start with a dash after trimming. Pin image names by a lowercase SHA-256 digest.

These checks cover identity construction, certificate identity, blob and image command plans and SLSA predicate inputs. Run the verification plan with the correct Cosign version and trusted identity to verify actual artifacts. Doctor does not execute signing commands or validate signatures here.

## Audit 0.3.1

Supply a nonempty sink list with an append callback on each sink. Outbox delivery needs a required sink. Choose a positive pending limit and memory capacity. Console output supports log and error. The main logger can supply a timestamp from its clock, while a direct memory append needs an explicit nonnegative safe integer. Check the event kind, actor, target, metadata shape, list window and limit. Verify serialization, delivery, integrity and drain behavior with the actual sinks.

## Audit Postgres 0.4.0

Use a simple table identifier beginning with a letter or underscore and at most 53 characters long. This applies to the native sink, schema SQL and migration plan. The native SQL tag must provide unsafe(). Doctor defers unresolved tags for review. Drizzle adapters need insert, select and delete operations. Native list limits range from 1 to 10,000. Both Drizzle adapters allow 1 to 1,000. Review migration order, privileges and transactions on the target database.

## Audit S3 0.2.0

Supply a PUT callback, positive batch limits and a finite timer from 0 through 2,147,483,647 ms or the package's Infinity setting. Unresolved timer expressions can require review. Outbox keys must fit 1,024 bytes after encoding all three identity components. Append timestamps range from 0 through 8,640,000,000,000,000 ms. Use the current review ID, actor and reason with a retry or confirm decision. Verify object permissions, actual serialized sizes, review freshness and storage durability at runtime.

## Reproduction

Run `bun test tests/agentExecution.test.ts tests/reviews.test.ts`, then `bun run build` and `bun tests/agent-execution-consumer.mjs`. The consumer checks valid, invalid and unresolved calls, including a valid Postgres tag whose implementation needs review. It runs [local runtime fixtures](../tests/audit-runtime.mjs) with in-memory sinks, fake database clients and a simulated upload failure. Run `bun tests/census-runtime-consumer.mjs` for installed providers and `bun tests/artifacts-consumer.mjs` for readiness evidence. Set `DOCTOR_SPEC=0.143.0` to repeat against the published package.

## Release verification

[Doctor 0.143.0](https://github.com/absolutejs/doctor/commit/2f4741794b2a685c0669903914b7d728cf382049) passed 601 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51916760128). The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51916760108) rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4592247731). The unsigned local archive, CI artifact and npm download matched byte for byte. The verified SHA-512 digest is in [coverage.json](coverage.json).

Fresh installs passed 74 API cases including 33 audit and artifact paths, all five local runtime fixtures, readiness evidence checks, 27 adapter pairs and 14 installed providers. Regression checks covered 265 manifests, 459 broken calls, four CLIs, 1,167 peer outcomes, 145 import pairs and 39 method pairs.
