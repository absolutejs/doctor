# Membership reconciliation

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
