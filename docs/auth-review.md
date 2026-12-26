# Auth diagnostics review

## Doctor 0.138 offline sign-off

Use `absolute-doctor --auth --production` for the host and mobile client, `--auth-expo` for the Expo bridge and `--auth-twilio` for Verify. Run `--all` to include installed peer checks. The [tracker](completeness.md) records these three package audits separately. Sign-off covers the selected configuration and client calls below.

**Compatibility warning.** Auth Twilio 0.4.2 and 0.4.3 declare Auth >=0.70.0 and <0.114.0. Neither range includes the Auth 0.119.0 census pin or the additional 0.122.1 test release. The Twilio package needs a compatible peer before using it with a newer host. Expo 0.0.10 depends directly on Auth 0.113.3. Installing it does not change the host's declared version.

| Auth | Auth Twilio | Verified result with Twilio SDK 6.0.2 |
| --- | --- | --- |
| 0.113.3 | 0.4.2 | Peer accepted. A fake Verify client exercised start, check and cancel. |
| 0.119.0 | 0.4.2 | Peer rejected. Host, agent guide, session and mobile tests ran separately. |
| 0.122.1 | 0.4.3 | Peer rejected. The same host checks ran against the newer APIs. |

### Host security

- On root `auth`, `createAuthApplications` and `/server` `auth`, supply a user resolver and a provider configuration. Keep session cookies secure in production. Review explicit opt-outs from account-linking session binding. The runtime environment still determines cookie defaults.
- Check positive session durations and device counts. Use shared storage in production. The store checks cover memory, Redis, Neon and Drizzle Postgres. Provide a decoder, and give Redis key enumeration and a namespace without glob characters. Test data retention and cross-replica revocation on the deployed store.
- Keep API client and OIDC token routes distinct. Push needs OIDC and one of the current or legacy push configurations. Supply a user ID resolver, client, code and refresh-token stores, and a signing identity. Doctor checks visible callback shapes including rotation and revocation. Keep private fields out of the public JWK. Verify key access and atomic token rotation at runtime.
- Match agent authorization servers with the OIDC issuer. Declare all pre-claim, post-claim and guide scopes. Anonymous registration needs a revocation callback. Choose distinct guide routes and unique protected resource URLs. The `providersFromEnv` check validates scope lists. Existing manifest rules handle selected environment key names.
- Mobile client checks cover the `/client` and `/client/mobile` entry points. Use an HTTPS issuer, absolute redirect URI and trusted origins. An allowed origin with a path grants the entire origin. Supply secure storage and app-link methods. For native and Expo `signIn`, leave protocol parameters such as state, nonce, client ID and PKCE challenge under client control. Expo also checks storage prefixes, launch timeout and the injected native dependencies.
- Verify profiles need a VA service ID, a client and a service token lifetime of 120,000–86,400,000 ms. Match the actual service's lifetime. Use HJ template IDs and VE challenge references. Doctor checks visible channel, purpose, destination and method inputs without copying values into findings.

### Evidence and limits

The [host and adapter handlers](../src/auth.ts), [Expo checks](../src/censusChecks.ts), [unit tests](../tests/auth.test.ts) and [runtime fixture](../tests/auth-runtime.mjs) document the boundaries. Static checks defer unresolved expressions and cannot establish external delivery, native storage availability, live identity verification, database durability or remote token policy. The fixture uses a local Redis double, mocked Expo modules and synthetic user data. It runs no sign-in with a real provider.

Run `bun run build`, `bun test tests/auth.test.ts tests/census.test.ts tests/reviews.test.ts`, `bun tests/auth-security-consumer.mjs`, `bun tests/auth-consumer.mjs` and `bun tests/census-runtime-consumer.mjs`. Set `DOCTOR_SPEC` to an exact release to test an npm install. The older consumer retains Auth 0.113.3 for compatible environment and slot tests.

### Release verification

[Doctor 0.138.0](https://github.com/absolutejs/doctor/commit/6e9dd99e3f6aaa0581bb7deb958b5cb148cb069a)
passed 495 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51903414813).
The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51903414783)
rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4591583746).
The local archive, GitHub artifact and public npm download matched byte for byte.
The SHA-512 digest is in [coverage.json](coverage.json).

With `DOCTOR_SPEC=0.138.0`, fresh installs passed the compatibility matrix
above, including 44 valid and invalid input pairs across three version
combinations, both production cookie modes, Redis session round trips and
the original OAuth environment suite. Regression fixtures passed across
265 manifests, including 14 providers, four CLI installations, 459 broken
calls, 1,167 simulated peer outcomes, 145 import pairs and 39 method pairs.

## Historical baseline

Doctor 0.136 adds [Expo client and adapter checks](census-audit.md) for visible options. Confirm the redirect on a device.

The initial snapshot of Auth 0.113.2 detected the root `auth` session
store recipe. It missed the recommended `/server` entry, optional verification
provider, two client-backed session factories and all twenty conditional
OAuth keys. The first review covers Auth 0.113.3, Auth Twilio 0.4.2 and
Auth Expo 0.0.10 with Doctor 0.13.

| Consumer question | Evidence and behavior |
| --- | --- |
| Is the session store wired to the correct slot? | Auth declares root `auth`, root `createAuthApplications` and `/server` `auth`. Their first argument uses the same config. Doctor compares the imported factory against the manifest contract. Missing explicit stores warrant a review of the process-local default. |
| Which store implementations are known? | Memory and Neon have wiring recipes. Drizzle Postgres and Redis need a caller-owned client. Auth opts into named self-references for those factories. Contract matches do not prove persistence or connectivity. |
| Is the MFA provider in the right place? | The optional `verificationProvider` accepts the Twilio Verify adapter. Switching it with the session store fails both checks. A custom factory remains unverified. |
| Are values within documented limits? | For visible literal settings, Doctor reads the manifest's numeric limits, integer and boolean types. It does not infer HTTPS, deployment mode or session policy. |
| Which OAuth environment keys apply? | Auth's `providersFromEnv` uses its own defaults only when no custom environment is supplied. A visible selection such as `{ google: {} }` activates the declared pair. Manual credentials and unresolved selections remain skipped. Only key names are used. |
| Does Twilio work with this Auth? | Twilio 0.4.1 excluded Auth 0.112 and later. Check the SDK peer and the Auth peer separately from the three environment prerequisites. The adapter's own tests validate the verification lifecycle and configuration against a fake client. Service credentials, token lifetime on the remote service and delivery remain external. |
| Is the Expo client ready? | The manifest and npm peers cover Linking, SecureStore, WebBrowser and React Native. Crypto is a direct dependency. Adapter tests cover the platform bindings. Secure storage availability, app lifecycle and actual callback delivery need device tests. Do not import native modules inside Doctor to probe them. |

## Verification

Build Doctor, then run `bun tests/auth-consumer.mjs` for an isolated package
install. Set `ABSOLUTE_SPEC` to an exact framework version to exercise
`absolute doctor` instead. The fixture checks valid and swapped stores,
a missing and present Google key pair, other providers left unselected,
a custom environment, invalid settings, metadata-only mode, and an unrelated
application. It also asserts that marker values never enter the report.

Run Auth's package gate and its optional Postgres tests on disposable
databases. The agent store suite requires the Auth migrations first. Run
Twilio's adapter suite with both newly admitted Auth minor versions. Run
Expo's typecheck, tests, browser build and package checks. Keep live OAuth,
SMS and device checks separate from this offline source analysis.

### Recorded release checks

- Doctor 0.13.0 and AbsoluteJS 0.20.0-beta.529 both passed the consumer
  suite from npm. The framework fixture supplies a minimal config for
  `--all`. Both swapped adapter contracts failed as expected.
- Auth's 809 ordinary tests passed. The ten database tests also passed
  separately with isolated Postgres databases and the agent schema migrated.
- All 22 Twilio tests passed with Auth 0.112.0 and 0.113.3. Expo's seven
  tests passed. A fresh Expo consumer reported four missing peers before
  linking the matching packages and four successful peer checks afterward.
