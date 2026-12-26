# Agent Exchange extensions in Doctor 0.141

Run `absolute-doctor --all --production` in the consumer project, or select one package with a flag such as `--agent-exchange-permissions`. The [completion tracker](completeness.md) links the 21 direct-import audits to their handlers and tests. The [core Exchange review](agent-contracts-review.md) covers the request validators separately.

## Provider eligibility

The pinned Gmail and Microsoft Graph descriptors both fail the package's phishing-resistant OAuth profile. Both report missing pushed authorization requests, rich authorization requests and resource indicators. Gmail reports unsupported sender-constrained access tokens. Graph reports that capability and issuer identification as unknown. A valid Graph tenant UUID identifies the authority. It does not establish provider eligibility. Gmail exports a descriptor value, so calling it as a factory is an error.

## Reviewed scope

Each name below follows `@absolutejs/agent-exchange-`. The checks apply to the pinned versions. Dynamic values can require manual review.

| Extension | Checks | Remaining verification |
| --- | --- | --- |
| permissions | Profile wildcards and bounds, list callback and PostgreSQL client.query plus tenantId | Verify tenant isolation, permission transitions and revocation in the live store. |
| broker | Clock hook, execute assurance, tenant binding, request identifiers and single use | Verify provider behavior, replay and ledger recovery. |
| destinations | Descriptor IDs, submit assurance and matching origin, operation and secret kind | Confirm live adapter behavior and result handling. |
| browser | Profile and request origin and operation agreement, challenge, assurance and secret kind | Verify navigation, timing and authenticated session state in the browser. |
| http-destination | Fixed form field syntax, size and reference bounds | Verify the actual endpoint and response. |
| local | Source permission and email profile fields for clipboardServiceProfile | Recheck authorization and clipboard isolation on the host. |
| discovery | Mailbox structure and numeric discovery clock alongside origin and candidate limits | Confirm service identity using the real mailbox. |
| email | Lookup timeout from 1 to 300000 ms and clock hook | Verify sender and challenge correlation with the chosen adapter. |
| mandate-stores | Redis prefix length and eval callback | Test atomic consumption and revocation in Redis. |
| oauth-stores | Redis prefix length, clock and session sealer callbacks | Check expiration and single-use consumption in Redis. |
| secure-messaging-stores | Redis prefix, tenant byte limit and receipt codec callbacks | Verify replay behavior and persistence with live storage. |
| postgres | Tenant identifier length and clock for Exchange stores | Verify migrations, tenant isolation and concurrency in PostgreSQL. |
| secure-messaging | Protected receipt requirement, send timeout and transport hooks | Verify authorized delivery and recovery across devices. |
| a2a | Advertised Exchange extension, fetch callback and preparation channel | Verify the full remote card and scoped grants. |
| webauthn | Approval begin subject, challenge and verifier origin against requester and provider | Exercise authenticators and credential ownership in the deployed origin. |
| oauth | Client clock and begin assurance and resource binding | Complete a provider flow and verify grant persistence. |
| mandate-webcrypto | Visible private key metadata and signing usage | Validate actual non-exportable CryptoKey handles at runtime. |
| oauth-webcrypto | Visible signing key metadata, awaited createProof method, HTTPS target and nonce length | Verify real key custody and provider interoperability. |
| provider-conformance | Provider identifier bound alongside descriptor and capability checks | Assess the issuer's actual feature support. |
| google | Gmail descriptor value use and pinned capability gaps | Reassess eligibility when provider facts change. |
| microsoft | Exact tenant UUID and production eligibility warning | Verify the tenant and provider capabilities independently. |

## Reproduction

Run `bun test tests/exchangeExtensions.test.ts tests/exchange.test.ts`, then `bun run build` and `bun tests/exchange-extensions-consumer.mjs`. Use `DOCTOR_SPEC=0.141.0` for the published package. The packed suite checks 27 API paths, including five client methods and the Gmail value. The scanner fixtures are inert source examples. Separate runtime tests use installed packages, local doubles and a temporary Web Crypto key pair. They exercise constructors, policy refusals and provider descriptors without network requests, live credentials, clipboard writes or database connections.

## Release verification

[Doctor 0.141.0](https://github.com/absolutejs/doctor/commit/c20bdf4f06321dc1f9bd6f3e22ce037daaca3d4e) passed 548 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51912286845). The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51912286960) rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4592065797). The unsigned local tarball, CI artifact and public download matched byte for byte. The verified SHA-512 digest is in [coverage.json](coverage.json).

Fresh installs of 0.141.0 passed 27 extension API checks, 21 extension runtime fixtures, the historical Exchange suite and the earlier 22 Agent and AI cases. Regression checks covered 265 manifests, 459 broken calls, four CLIs, 1,167 peer outcomes, 145 import pairs and 39 method pairs.
