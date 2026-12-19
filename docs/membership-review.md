# Membership reconciliation

## Customer operations in Commerce beta.82 and Stripe beta.26

Apply the [self-service migration](https://github.com/absolutejs/commerce#membership-self-service-in-beta82). Keep session verification, plan selection and operator authorization on the server. Never include SetupIntent secrets or customer action records in Doctor evidence. Inspect pendingAction privately when a worker repeatedly flags a membership. Recheck the provider and resume the original operation through retryPending. A payment conflict can block cancellation while still allowing the customer to replace a failed card.

The [Stripe sandbox tests](https://github.com/absolutejs/commerce-adapters/blob/578882d/stripe/scripts/renewal-clock.ts) verified SetupIntent ownership and subscription-specific card replacement, period-end cancellation, undo and immediate cancellation. After a decline the subscription-specific replacement succeeded on Stripe retry two with the customer default unchanged. The embedded helper was checked with Stripe.js 10.5.1 types.

### Hosted Payment Element

The [Chromium regression suite](https://github.com/absolutejs/commerce-adapters/tree/8e12ada5ba27425f958f93940a989795bc77e8fb/stripe/scripts/browser) passed twice with the published packages below. The earlier timeout occurred before the test page dispatched its Save handler. The fixture keeps Save clear of the resizing payment form and checks that submission starts.

- A Stripe test decline left the subscription unchanged. Retrying the same setup succeeded.
- The fixture dropped the response after Commerce applied the change. Reloading the page recovered the same card through the original action.
- The browser completed Stripe’s test 3D Secure challenge. The test explicitly requested a full redirect and verified the action ID, successful return and removal of setup parameters before calling Commerce.
- Server checks confirmed the successful SetupIntent, the selected subscription’s default card, an unchanged customer default and an unchanged second subscription. Cleanup removed test clocks and archived catalog fixtures.

Run this opt-in suite with a dedicated Stripe sandbox. It uses a loopback page, Playwright bindings to the real Commerce service and a disposable PGlite database. Verify your application’s own HTTPS origin, login session and return route separately. Never grant access from a browser callback alone.

The published npm packages matched their GitHub Actions tarballs byte for byte. The installed self-service database scenario passed six times using eight PostgreSQL connections.

| Package                        | SHA-256                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| commerce 0.40.1-beta.82        | `c8cb6fdd6b075a6bb3721b8619fc76b572b889b1ff083c7bfb6481d1c227d403` |
| commerce-stripe 0.25.1-beta.26 | `12f9eab4b48720d163ae590052fb31e6a1b7e465d0a7abe6d08ce93cf2299f88` |

## Renewal worker operations

Use Commerce beta.81, Stripe beta.25 and Doctor 0.44. Add commerce_renewal_workers before enabling the [managed scheduler](https://github.com/absolutejs/commerce#managed-renewals-in-beta81). Poll auditRenewalWorker from independent monitoring. Save its aggregate report privately and check within a minute using `absolute doctor --commerce --evidence worker.json`. The report includes no identifiers. An active upgrade window warns. Expired windows, missing or stalled workers, incomplete sweeps, overdue accounts and reviews fail. Inspect each merchant privately. A passing worker report cannot prove payment or entitlement.

A Stripe test clock left an open invoice unattempted after auto_advance alone. The updated adapter initiates the first payment on the verified invoice and delegates retries to Stripe. Check previous releases for open, unattempted invoices. Review the payment history before any operator action.

### Sandbox verification

The [Stripe test clock suite](https://github.com/absolutejs/commerce-adapters/blob/4f9cf74/stripe/scripts/renewal-clock.ts) ran in a test account with no live payments. A paid renewal and a trial conversion collected under the draft hold. A decline produced a scheduled retry. After changing the test payment method and advancing the clock, the invoice was paid on attempt two. The scheduled downgrade preserved the draft hold, a 10% tax raised the draft from 1,000 to 1,100, and a failed upgrade restored the hold. Period-end cancellation took effect. Replaying an interrupted release left the invoice with a single payment attempt. All three runs deleted their clocks and archived catalog fixtures.

Duplicate paid events and late failure and cancellation notifications were tested locally with a controlled event verifier. These tests exercise reconciliation against current state. They do not establish delivery to a production webhook endpoint. The installed Queue 0.10.10 scheduler produced a worker report accepted by Doctor. The installed lease and renewal scenarios passed six runs each against PostgreSQL with eight connections. See the [Commerce release](https://github.com/absolutejs/commerce/commit/85780ea) for the database tests.

## Guarded renewals in Commerce beta.80 and Stripe beta.24

Follow the [schema and enrollment migration](https://github.com/absolutejs/commerce#guarding-renewals-in-beta80). Resolve pending changes and earlier unpaid invoices, discard old quotes and record the approved recurring maximum and currency separately from any proration. Verify each enrollment against Stripe. A missing or pending guard does not establish a collection hold.

When using the earlier manual API, run `runMembershipRenewals` every minute per merchant through every page, even with webhooks enabled. Stop manual scheduling before starting the managed worker. Alert on worker outages. Investigate blocked drafts and finalized invoices privately. An authorized operator may approve the exact snapshot with a reason through `processMembershipRenewal`. Check the final total again if it changes. Only a verified payment or qualifying zero invoice permits renewal access.

Schedule immediate upgrades at least 24 hours before renewal. An operator must authorize one accepted quote with a reason. Verify restoration of the draft hold after submission. A crash may leave collection enabled until the worker restores an expired window. Restore the hold manually if recovery is unavailable, then review the original change and invoices before retrying.

## Baseline checks

Doctor 0.43 checks Commerce beta.77 membership scopes, removed email setters, grant settings, audit page limits and Stripe subscription identifiers. Run `absolute doctor --commerce --commerce-stripe --production` or use the standalone CLI. Static checks cannot establish ownership or inspect provider credentials.

Before upgrading, stop email writers, install the two membership tables and their unique indexes, and explicitly bind each legacy record to its verified customer, merchant, installation, subscription, price and plan. Never infer access from a historical status. Follow the [Commerce migration guide](https://github.com/absolutejs/commerce#migrating-memberships-in-beta77).

Use the installation-specific reader to run `auditMemberships(db, { ownerKey }, services)` privately. Save only the returned evidence object, then run `absolute doctor --commerce --evidence memberships.json` within one minute. No customer, subscription, order or invoice identifiers belong in the file. A conflict requires private review. Empty or paged results cannot demonstrate complete coverage. Follow each cursor in the host application. Check unassigned legacy rows separately.

Reconcile missing events from fresh provider data. Retry pending allowances with syncMembershipCredit against the original Billing ledger. Check operation receipts separately if ledger data was restored or edited. A successful report only confirms agreement with the provider and recorded delivery state.

## Published verification

The membership scenario passed six consecutive times with installed packages and eight concurrent PostgreSQL connections. The test used a separate PGlite Billing ledger, signed synthetic Stripe events and simulated subscription reads. No live payment was made. Checks covered explicit assignment, trial access, discounted periods, failed renewal grace, invoice reuse, concurrent duplicates, delivery failure and retry, and a signed stale update after cancellation. Doctor rejected the pending delivery report and accepted the reconciled aggregate.

The framework build passed the unit, browser and stylesheet checks. The two scaffold checks skipped in the isolated archive passed with the scaffold checkout supplied. A separate fresh application ran from its copied executable. Local framework and docs builds were signed with a temporary local key. The npm publisher built independently. The following registry tarballs matched their CI artifacts byte for byte.

| Release                        | npm SHA-256                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| billing 0.21.0                 | `6226db77222dbf9824a711289b76a3b385cd53f20706f7f29af9263d62ade981` |
| commerce 0.40.1-beta.77        | `d5e9f66da921fe7c2a2a17c394032b50133e83efd4274dc1f73b348c3c08cc08` |
| commerce-stripe 0.25.1-beta.20 | `dfaf4415101dd8cea95c064669a71ae21a0e0ea464e250bb1d26541fc0a97527` |
| doctor 0.43.0                  | `e7757a42dc1a056341e0daf59a7bd76c6bf4a107d78f46284d570a6de8d16e59` |
| absolute 0.20.0-beta.563       | `496b6e4d4948b83d05e6c3f93997f86cde023d18ed1caadd408e6932c73ac7f5` |

## Changing plans with Commerce beta.78

Apply the commerce_membership_changes migration before starting workers. Use Stripe beta.21 and Billing 0.22. The [plan change guide](https://github.com/absolutejs/commerce#migrating-plan-changes-in-beta78) covers server-side price selection and customer confirmation. The existing membership evidence format also reports uncertain submissions, missing scheduled changes when the provider supplies a schedule ID, and overdue transitions. Static source checks cannot verify what the customer approved.

Keep quote and invoice IDs private. Investigate an ambiguous confirmation with reviewMembershipChange and the original installation. An approved quote, a schedule and a submitted invoice each need live payment reconciliation before the plan changes. Retry pending credits on the original ledger account using the verified plan scope. A paid upgrade from 100 to 151 halfway through a period adds 25 credits. If the account had spent 20 and reserved 30, the available period balance becomes 75.

The installed plan change scenario passed six runs across eight PostgreSQL connections with a separate PGlite ledger. It checked concurrent confirmations, quote mismatch, timeout recovery, expiry, failed renewal grace, scheduled renewal and the balance example above. The CLI rejected the uncertain submission aggregate and accepted the reconciled aggregate. An installed Stripe adapter with a simulated transport recovered a lost upgrade response with one provider write. No customer was charged. These npm tarballs matched their respective publisher artifacts byte for byte.

| Release                        | npm SHA-256                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| billing 0.22.0                 | `bc29c3f0a434a0b40cdb68da4479cc1cec6813de78aa16fcabdfcb555d1d288a` |
| commerce 0.40.1-beta.78        | `cfe4449dcada7d759def21315d2c830c88ac657a4d5f00716369a8a1736333cf` |
| commerce-stripe 0.25.1-beta.21 | `5fe87b3d4b5bf9938b31f2ae2637744da58ca193ffad48ab33313a51bfc180f9` |

## Tax and discount review with Commerce beta.79

Use Stripe beta.22 with explicit membershipItems mappings for subscriptions with add-ons. See the [migration guide](https://github.com/absolutejs/commerce#discounted-plan-changes-and-add-ons-in-beta79). Review older pending approvals before starting workers. The redacted membership report flags a plan transition that has yet to be reconciled. In the private review, verify the approved item mapping, price and currency. Check the whole renewal invoice against the ceiling. Review higher totals before switching access. This check happens after Stripe collection. It does not authorize automatic refunds.

A fully discounted membership grants access even when an add-on is paid. In the installed consumer test, the plan cost 500 before a discount of 500. Storage cost 200. The adapter reported 200 for the whole invoice and zero for membership, and rejected a changed storage quantity. Tests used simulated Stripe transport.

The two installed plan scenarios passed six runs each across eight PostgreSQL connections. A 201 renewal against a 200 approval was rejected, while the verified 200 renewal activated the discounted plan without a second grant. The published adapter type checked as a Commerce plan provider and membership reader. Registry tarballs matched CI artifacts byte for byte.

| Release                        | npm SHA-256                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| commerce 0.40.1-beta.79        | `b5d77593740fe981b872bf91881170df24e970fa7e4f44de0ad248a83005e52b` |
| commerce-stripe 0.25.1-beta.22 | `c8fd7c79aead045811463f56f62c2fe333846314a4be4249ec0d9c9222a85982` |

## Guarded renewal verification

The public npm tarballs matched the GitHub Actions artifacts byte for byte. The strict consumer type check assigns the installed Stripe adapter to all three Commerce membership interfaces. The three plan, discount and guarded renewal scenarios each passed six runs across eight PostgreSQL connections.

In the installed-package simulation, finalization raised an invoice from 500 to 520 against a 500 ceiling. The worker held collection, accepted the exact reviewed snapshot and enabled automatic collection once. Credits advanced only after paid verification. Doctor flagged the blocked evidence and accepted the reconciled evidence. Stripe tests used simulated SDK transport. Before live rollout verify invoice collection, retries and hold restoration with a Stripe test clock in the target account.

| Package                        | SHA-256                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| commerce 0.40.1-beta.80        | `b98f14ea57332e29ed059360113023591a28ab0d25c093cc3b759c286a2f3876` |
| commerce-stripe 0.25.1-beta.24 | `20b809158ae8aeeb816ec297b82a0fa9df90fcdcbce18218f189098a64b1ee7d` |
