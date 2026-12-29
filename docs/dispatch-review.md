# Messaging and notifications

Use `absolute-doctor --dispatch --production` or `absolute doctor --dispatch --production`.
Dispatch 0.11 advertises both host factories. Doctor 0.94 reads source without
loading your app or calling a provider. Use a focused selector such as
`--dispatch-twilio` for a single dependency. The consumer test exercises 16
factories across 13 adapter packages, including both PostgreSQL stores and the
Resend execution and query drivers. Dynamic clients and unresolved bindings
need runtime verification. Metadata-only mode skips the source review.

```ts
import { createDispatcher } from "@absolutejs/dispatch";
import { createTwilioAdapter } from "@absolutejs/dispatch-twilio";

const messaging = createTwilioAdapter({
  accountSid,
  client,
  messagingServiceSid,
  statusCallbackUrl: "https://example.org/hooks/status",
});
createDispatcher({ messaging, protection });
```

A missing primary, an empty backup list or a blank idempotency scope fails.
Dispatch 0.11 requires protection for live sends. Doctor checks the visible
tenant, account, reviewed cutover prefix, durable ledger and callbacks. It
rejects explicit synthetic mode in production. Verify dynamic configuration
at runtime, including each route's SDK retry settings, credential scope and
the evidence behind verifyAcceptance. Resend's effect adapter needs protection
and a client factory. Direct vendor sends require a one-use Dispatch permit.

Stop old writers. Inventory legacy claims using dispatch-push-postgres 0.4,
quarantine the old keys and require a new reviewed prefix for new work. Grant
the exact request and each frozen recipient separately. Recheck permission
and device credentials before sending. Keep receipts protected and distinguish
provider acceptance from confirmed delivery. Only switch providers after a
trusted refusal that proves no effect. Resolve uncertain sends through audited
confirmation or verified no effect with fresh approval. See the
[Dispatch migration](https://github.com/absolutejs/dispatch#breaking-migration-to-011)
and [Reliability review](reliability-review.md).

## Private evidence

Use the existing provider readiness helpers in the application, where
credentials and real configuration are available. For example, Twilio's
`checkTwilioMessagingReadiness` reviews operational assertions and storage.
Its deeper inspection and the Telnyx, Vonage and Sinch helpers can query
vendor configuration. Run those deliberately, outside Doctor.

```ts
import { inspectDispatchReadiness } from "@absolutejs/dispatch";

const report = inspectDispatchReadiness({
  observedAt: oldestObservationTimeMs,
  providers: [providerReadiness],
  fanouts: [pushFanoutResult],
});
await Bun.write("dispatch.json", JSON.stringify(report));
```

Run `absolute doctor --dispatch --evidence dispatch.json` within one minute.
Write only the summary to a private path. It has no recipient IDs, tokens,
provider error strings or message bodies. Doctor rejects inconsistent totals,
expired snapshots and future timestamps. Failed capability checks and failed
or indeterminate pushes fail the review. Pending checks, retries, retirements,
skips and missing provider checks warrant review. A push marked delivered in
the fanout result means provider acceptance. Confirm final delivery through
authenticated callbacks and a durable inbox. The report covers supplied
observations only. It cannot prove the origin of a file or that the deployed
route actually verifies signatures.

## In-app notifications

Use `--sync-pack-notifications --production` with version 0.5.4. The simple
inbox defaults to process-local storage. The persistent pack needs distinct
inbox and preference tables, notification kinds, actor lookup, resource
authorization and transactional store methods. For example,
`createPersistentNotificationsPack({ store: {} })` fails these checks.
The host must compare preference revisions atomically, enqueue external work
in the business transaction and recheck account status, access and channel
preferences before sending. The Sync pack itself sends no external messages.

Regression coverage lives in `tests/dispatch-consumer.mjs`, Dispatch's
readiness and fanout tests, the PostgreSQL adapter contention suites and the
notification pack's actor-isolation and preference tests.

## Doctor 0.95

Use the production selector for each installed adapter. Review the scope, runner, codec, authorization and recovery callbacks for createPostgresDispatchInbox. Migrate old workers before enabling managed intake. Synthetic workers and provider fixtures are for offline tests only. Doctor checks the visible configuration of the Twilio pending importer and the verified Twilio and Resend routes. Dynamic values require runtime review. The CLI cannot establish account ownership, validate consent, authenticate provider receipts or prove stopped writers.

## Native push in Doctor 0.96

Use --dispatch --production with Dispatch 0.12. Check --dispatch-apns and --dispatch-fcm for synthetic transports or custom network configuration. Native subscriptions need verified re-registration, an exact route, a protected capture and a revision-aware store. The CLI inspects visible settings. Exercise live permissions, the stopped-worker procedure, storage and device proof verification separately with offline fixtures. Provider success counts as acceptance. Only a matching device acknowledgement counts as delivery.

## Web Push and installation ownership in Doctor 0.97

Review Dispatch 0.13 and PWA 0.20 together. Run `doctor --package @absolutejs/pwa --production` alongside the Dispatch, Auth and Devices adapter checks. The scanner checks visible key configuration, exact service origins, bounded timeouts, foreground rotation, action route paths and the registration and removal callbacks. Dynamic inputs still need host review. Doctor never sends a notification or validates a live browser subscription.

Before enabling writes, stop old writers and run the push-postgres 0.6 history migration. Preserve fingerprint history and quarantine unbound subscriptions. Require reviewed removal, local unsubscribe and verified fresh registration. Confirm that the server selects the route, authorizes the current principal and compares installation revisions during both updates and deletes.

Test a stale device and a lost response. Require protected capture and matching 201 acceptance evidence. Verify the device acknowledgement separately. Reject redirects, ambiguous replies and unapproved origins. Only retire on captured 404 or 410 for the same revision. Disable while offline and test account switching before and after confirmed removal. Clicks must target host-configured routes that independently approve the current user, registration revision, receipt and action.

Dispatch 0.14 requires protection.preferences.verify on live routes. Verify every
destination at enqueue and before network activity, including copies, fallback
providers and fanout. Confirm recordStop commits before acknowledgment and START
requires reviewed clearance. Inspect suppressed totals separately from failures.
Doctor can inspect visible wiring. Verify host evidence and transaction isolation
in integration tests.

### Managed Sync notifications

For Digest 0.5, Notifications 0.7 and Mentions 0.5 inspect Queue authority,
verified source hooks, protected storage and Dispatch preferences. Keep
synthetic factories outside production. Verify scope, evidence, disabled
periods and crash recovery in the deployment. Static checks only inspect wiring.

## Managed collaboration

Comments 0.9 checks cover actor identity, authorization, reviewed adoption,
mention resolution, protected storage and bounded search. Chat pack 0.3
checks cover account revisions, verified adapters, recovery and authorization.
Production checks reject the old fixture factories. Verify that every
comment.mention inbox binds visibleMention on the server. Static inspection
cannot establish the live result of a permission or storage callback.

## Presence, Favorites and Triage

Doctor checks live session and capacity limits for Presence 0.8, protected state
and reviewed adoption for Favorites 0.6 and Triage 0.7, and managed Queue wake
configuration. Offline factories fail production review. Exercise live identity,
resource access, rollback and expired-session handling separately. Notifications
0.7.2 reuses Sync Pack Utils 0.1.8 without changing the inbox table or key format.

## Reactive queries and Counters

Run `absolute-doctor --sync --production` and `absolute-doctor --sync-pack-counters --production` with Sync 4.6 and Counters 0.3. Doctor inspects cache and recheck limits, visibility, permission hooks and row filters. Production fixtures fail. Review dynamic bindings, permission revisions and any shared scope with the host. Test revoked sessions and tenant separation on a running server.

## Mobile Sync sessions

Run absolute-doctor --sync --production and select sync-expo or sync-capacitor with --package using the full package name. Doctor checks literal session configuration, durable clients, legacy persistence, background workers and cutover reviews. Verify dynamic checks with two independent client runtimes, a lost response and a logout during reconnect. Confirm the server resolves the same scope from authentication for HTTP and sockets, and that a new login cannot reopen a retired namespace. Enable durable-receipts only after testing atomic deduplication with the actual mutation receiver.

For Sync 4.7.1, check createNativeSyncBroker from @absolutejs/sync-capacitor/server and createExpoManagedSyncBridge from @absolutejs/sync-expo/bridge. Exercise device revocation between lease and send, duplicate token consumption, concurrent wakes, WebView navigation during a delayed read and denial during a subscription. Verify native origin metadata independently. A static check cannot establish the provenance of the frame or atomicity of the host store.

## Dispatch core package review

The [0.14.5 runtime change](https://github.com/absolutejs/dispatch/commit/f37ae4432a292ed2eef4a5fb0026858cc9a2d3ba) validates memory adapter retention before sending. A negative count could leave email, messaging and push stuck trimming an empty queue. Use a nonnegative safe integer. Zero acknowledges synthetic sends without retaining them. The three regression tests failed before the fix. The [build](https://github.com/absolutejs/dispatch/actions/runs/52470287684) matched the local archive with integrity `sha512-YWmjfNm8M+bWTWZGbpQYWgy4mXQrAjvcZd5dXfhQsGqDErk7+bjL/8o0o5VsKvufRzm0Mmat1m9ip6V7NiH9GQ==`.

The separate provider checks six factories and eleven operations. Supply the channel's adapter and message fields. Protected sends require tenant and idempotency evidence. Push registration uses a platform-specific credential and a matching protected route. Use the server-issued installation ID and current revision for protected changes. Limit attempts to 1 through 100. Verify the provider and account against the inbox scope, use distinct event IDs, drain at most 500 at a time and supply the review actor, reason, evidence and decision.

Run `bun tests/deep-audits.mjs dispatch` after building Doctor. The [runtime fixture](../tests/dispatch-runtime.mjs) checks retention, ownership rejection, duplicate fanout and removal. The [consumer](../tests/dispatch-consumer.mjs) also exercises host checks for 13 adapter packages. The package suite passed 93 tests using a temporary PostgreSQL 17 database. Use a fresh disposable database for each optional PostgreSQL consumer run because its installation IDs persist. No live delivery or production authorization was attempted.
