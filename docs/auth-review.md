# Auth diagnostics review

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

## Follow-up

Auth's existing runtime checks for push and OIDC combinations, agent
registration scopes, route conflicts and issuer consistency operate on
resolved configuration. Extract pure validation before extending static
analysis to those combinations. Avoid executing user callbacks. The
Neon connection key is an adapter prerequisite, not evidence the app
actually uses Neon. Custom OAuth helpers without declared conditions
remain outside the environment check.
