# Messaging and notifications

Use `absolute-doctor --dispatch --production` or `absolute doctor --dispatch --production`.
Dispatch 0.10.0 advertises both host factories. Doctor 0.26 reads source without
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
createDispatcher({ messaging });
```

A missing primary, an empty backup list or a blank idempotency scope fails.
For keyed failover, share one durable operation store across workers. Only
fail over on an explicit provider decline. Never automatically replay an
uncertain send. Use Reliability 0.2 for atomic first claims. See the [recovery review](reliability-review.md) for scoped inbox migration, execution fencing and reviewed replay.
Give push fanout a durable claim store and stable keys. A failed receipt write
after acceptance now returns an indeterminate outcome without sending again.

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
