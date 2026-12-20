# Release evidence review

Run `absolute doctor --attest` or `absolute-doctor --attest` with Attest 0.3. Check workflow identity, ref consistency, immutable image references and required release inputs. Dynamic policies need runtime verification. Metadata-only mode skips the installed provider. A clean scan cannot establish authenticity.

## Migration checks

Follow the [Attest migration guide](https://github.com/absolutejs/attest#migrating-to-03). Pin the GitHub Actions issuer and require matching workflow and event refs. Check the SHA-256 of the exact deployed bytes. For images verify the signature, provenance and SBOM against the same digest. For local builds pin the builder and verifier keys independently. Retain the target, policy, evidence and signed receipt across restarts.

Recheck the receipt against the trusted activation record using `traceAttestedRelease` from `@absolutejs/attest/compliance` with Compliance 0.13. Change the environment or toolchain and verify rejection. Test a receipt issued after activation and confirm the missing pre-activation check remains visible alongside the retrospective result. Preserve independent approval review.

## Reproduce

Run `bun run build` and `bun tests/attest-consumer.mjs` from Doctor. Repeat with `ABSOLUTE_SPEC=0.20.0-beta.564`. Set ATTEST_SPEC to a candidate tarball for local verification. The fixture covers four invalid calls, valid and dynamic inputs, redaction, metadata-only behavior and the installed Compliance integration. Attest maintains a [manual main-only integration](https://github.com/absolutejs/attest/actions/workflows/evidence.yml) for real OIDC signatures on synthetic files and images. Running it publishes test digests and workflow identity to the public transparency log.
