# Payment diagnostics

Doctor 0.35 and AbsoluteJS beta.554 use the installed package contracts. Run `absolute doctor` or use the standalone `absolute-doctor` entry point. Add the packages you use as direct dependencies.

| Package                        | Command                 | Checks                                                                                                    |
| ------------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------- |
| Wallet 0.12.0 and Agent 0.41.0 | `--wallet` or `--agent` | Funding store capability, distinct accounts, positive amounts and retry keys                              |
| Wallet Stripe 0.6.0            | `--wallet-stripe`       | Raw signed bodies, endpoint identity, live mode and durable receipt configuration                         |
| Billing 0.25.0                 | `--billing`             | [Invoice pricing, delivery and settlement](invoice-review.md), credits, handoffs and return paths                                      |
| Commerce 0.40.1-beta.68        | `--commerce`            | Checkout lines, redirect URLs, payment service switches and reconciliation                                |
| Commerce Stripe 0.25.1-beta.18 | `--commerce-stripe`     | [Adapter wiring](commerce-review.md), signing key rotation, hosted or embedded returns and refund amounts |
| Commerce NMI 0.1.0-beta.3      | `--commerce-nmi`        | Trusted gateway origin, query and sale capabilities, raw signatures, vault tokens and transaction IDs     |
| Commerce Square 0.1.0-beta.3   | `--commerce-square`     | Signing key, notification URL and terminal checkout identity                                              |
| MCP 0.34.1                     | `--mcp`                 | Checkout handoff, purchase status and billing tool callbacks                                              |

## Reconcile existing checkouts

Run `absolute doctor --commerce --commerce-nmi --production` or select `--commerce-stripe` for Stripe. A query-only NMI profile requires the query feature and a query key. Keep secrets and gateway selection on the server. Use `verifyNmiSignature` on the raw body and deduplicate events in the host.

Use `createStorefrontPaymentReconciliation` from `@absolutejs/commerce/drizzle` in a trusted job. Its `readerFor` callback selects a server-configured live reader for the stored installation. Stripe checks the expanded charge. NMI checks the transaction, USD amount, successful sale or capture and matching settlement. NMI requires the exact stored transaction ID and matches the merchant order ID to the checkout intent ID by default. For legacy orders use a trusted `nmiOrderIdFor` lookup scoped to owner, installation, intent and transaction. The report cannot prove that your NMI credentials point to a live merchant.

```ts
const review = createStorefrontPaymentReconciliation({ db, readerFor });
const page = await review.audit({ ownerKey, installationId, limit: 10 });
await Bun.write("reconciliation.json", JSON.stringify(page.evidence));
```

Run `absolute doctor --commerce --evidence reconciliation.json` within one minute of starting that page. Keep `page.findings` private. Doctor accepts only fixed count names and report metadata. Empty pages, partial scans, pending and failed checkouts warn. Discrepancies fail. Follow `page.next` using `after` until null. These reports describe existing intents in one installation. They cannot discover unlinked provider charges.

For a missing order, confirm fulfillment history and delivery details before enabling `allowRecovery` in a separate operator service. Authenticate the operator and call `recover` with ownerKey, installationId, checkoutIntentId, expectedReference and operatorId. The service reads settlement again and records an order, fulfillment job and operator event in one transaction. It never retries an existing job or moves funds. Doctor cannot initiate recovery.

## Review a checkout

Run `absolute doctor --billing --commerce --commerce-stripe --production`. Select each direct dependency you use. Doctor follows supported factory results to calls such as `ledger.execute`, `handoffs.issue` and `payment.verifyEvent`. It flags a reserialized webhook body, a missing operation ID or an external return path. Keep the original signed body intact. Use one stable ID per operation and reuse it on retries. Dynamic values can produce skipped checks. Use `--metadata-only` to omit source review.

Agent 0.41 upgrades its Wallet export to 0.12. For custom stores, implement `withFundingTransaction` so policy checks and journal writes commit or roll back together. Only declare `atomicFundingPolicy` when the store already enforces that guarantee. Test retries, conflicting input and rollback before deployment.

Upgrade both Commerce packages above before fulfilling delayed Stripe payments. Subscribe to `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed` alongside completion. An unpaid completion stays pending. Reconcile orders processed by older versions against Stripe before shipping. Doctor does not inspect historical orders.

A direct factory call describes construction. Doctor cannot determine which instance serves traffic or whether an injected client connects. Use the real store in the application to collect the following reports. Save each report privately as compact JSON and check it within one minute. Individual reports are limited to 4 KiB. Doctor does not connect to a database, call Stripe or execute the app to read these reports.

## Local wallet signature test

```ts
import { probeStripeWalletWebhook } from "@absolutejs/wallet-stripe";

const report = await probeStripeWalletWebhook(
  { stripe, webhookSecret },
  adapter,
);
await Bun.write("stripe.json", JSON.stringify(report));
```

Run `absolute doctor --wallet-stripe --evidence stripe.json`. Use the actual wallet adapter and a trusted expected signing secret. The probe signs synthetic paid and unpaid sessions, changes the raw bytes of a signed payload and checks that the delayed success event yields the same funding key. The default adapter uses the same secret as the signer. A pass cannot confirm the endpoint registered at Stripe, HTTP body handling or provider delivery. Keep the Checkout request's optional idempotency key stable across retries of one request. The journal uses a separate key from the verified action.

## Verify a recorded funding event

```ts
import { inspectWalletFunding } from "@absolutejs/wallet";
import { toWalletFundingEvent } from "@absolutejs/wallet-stripe";

const event = toWalletFundingEvent(verifiedAction, trustedAccounts);
if (event) {
  const report = await inspectWalletFunding(store, event);
  await Bun.write("wallet.json", JSON.stringify(report));
}
```

Run `absolute doctor --wallet --evidence wallet.json`. Use the original verified action and the account mapping from your application. The lookup compares both accounts, signed amounts, kind and payment reference against the selected journal key. A missing row can indicate a pending write or the wrong store. A conflict requires reconciliation. Neither result authorizes reissuing a payment. Built-in stores enforce funding balance limits under lock. Third-party stores must implement the atomic policy contract for the same concurrency guarantee.

## Verify a prepaid receipt

```ts
import { inspectCreditReceipt } from "@absolutejs/billing/prepaid";

const report = await inspectCreditReceipt(
  store,
  accountId,
  operationId,
  expectedCommand,
);
await Bun.write("receipt.json", JSON.stringify(report));
```

Run `absolute doctor --billing --evidence receipt.json`. This uses the store's account transaction to read a receipt and validate the recorded and current balances. The comparison uses the same command normalization as replay. Later spending can legitimately change the balance. A match confirms the recorded command only.

Reports omit amounts, identifiers, secrets and errors. Local report files are operator-supplied and unauthenticated. Keep them associated with the correct operation privately. Use the Stripe check below for settlement. Verify external fulfillment separately.

## Atomic funding and Stripe settlement

Wallet 0.12 rejects funding writes on unsupported stores. Save `inspectWalletFundingPolicy(store)` from Wallet as JSON, then run `absolute doctor --wallet --evidence policy.json`. A pass means the store declares native atomic enforcement or provides a funding transaction. For custom stores, implement `withFundingTransaction` with locks on both accounts and the operation key. Bind every query to the transaction and test rollback and concurrent retries across connections. See the [Wallet implementation guide](https://github.com/absolutejs/wallet#readme).

For Wallet Stripe 0.6, configure [receipt storage](https://github.com/absolutejs/wallet-adapters/tree/main/stripe#readme) before accepting payments. Keep the receipt key stable across signing secret rotations. Call `reconciler.receive(request)` in the webhook handler on the original HTTPS POST. Validate the returned session and action against the order before applying funding. After the journal commits, load the expected order independently and run the following in the trusted app.

```ts
const report = await reconciler.reconcile({ eventId, order, store, payoutId });
await Bun.write("settlement.json", JSON.stringify(report));
```

Run `absolute doctor --wallet-stripe --production --evidence settlement.json` within one minute. Production rejects test-mode reconciliation. Doctor reads the redacted report locally. The app verifies the signed receipt against the Stripe event, endpoint configuration, current payment, charge, balance and both journal entries. For the HTTP response observed by Stripe, use endpoint delivery logs.

Omit `payoutId` to check available balance alone. Supply it to require the charge in a paid automatic payout. A pending balance, refund, dispute, incomplete search or unavailable provider fails the check. Investigate before retrying any writes. A report describes one observation and cannot predict later reversals.

## Regression tests

Run `bun tests/payments-consumer.mjs` and `bun tests/commerce-consumer.mjs` from Doctor. Run `bun tests/funding-postgres.mjs` after building Wallet with Docker available. It runs concurrent credits and replays through native Postgres and Drizzle using a disposable database.

## Reconciliation release verification

Doctor 0.35.0 and AbsoluteJS beta.554 were checked with the published Commerce 0.40.1-beta.68, NMI 0.1.0-beta.3 and Stripe 0.25.1-beta.18 archives. The archives matched the corresponding GitHub publisher artifacts. The installed-package test in `tests/reconciliation-consumer.mjs` covers merchant configuration, webhook inputs, recovery authorization and redacted reports.

Both published readers also ran against disposable PGlite databases with simulated gateway transports. Each audit found a missing order, explicit recovery created one order, one fulfillment job and one confirmation event, and a second recovery returned `matched`. Doctor failed the original report and accepted the follow-up report for both providers. The [Commerce database tests](https://github.com/absolutejs/commerce/blob/1f74c0c/src/drizzle/settlement.test.ts) also cover rollback, concurrent delivery and trusted legacy mappings. These tests used no live merchant credentials or customer orders.

## Prepaid credits and provider budgets

Run `bunx @absolutejs/doctor@0.56.0 --billing --production` against Billing 0.26 or later. Doctor inspects literal policy and request fields, charge ceilings, provider outcomes and operator evidence. It also checks credit-work event identity, funding mismatches and the SQL client contract. Dynamic values require host review. A passing scan cannot verify database migrations, operator authority, effectiveness of a provider cap or absence of duplicate events.

Follow the [credit migration](https://github.com/absolutejs/billing/blob/1c9f2497575037d442a741aa738e1be22950468c/docs/prepaid-credits.md#026-migration). Reconcile each account from its reviewed opening. Confirm real provider spend is bounded before enabling admission. Keep unknown effects reserved until evidence and totals match. Use `bun tests/invoices-consumer.mjs` for a packed CLI and ledger exercise.

## Provider spend admission in Billing 0.27

Use `--billing --production` to review server-side spend scopes. Doctor checks the transaction client, run and authorization IDs, period, scope, positive request and monetary limits, approval and lookup callbacks, reviewed recovery evidence and zero-cost policies. Synthetic test setup is rejected in production.

AI 0.13, RAG 0.33, Voice 0.1 and the 0.1 Voice adapters also warn when Doctor cannot identify the host Billing installation or spend scope. An observed call does not prove that every path runs inside it. Verify single-use caps, independent provider receipts, crash recovery, session close and local-only routing with integration tests. See the [Billing migration](https://github.com/absolutejs/billing/blob/main/docs/spend.md).

## AI Gateway 0.1

Use `absolute-doctor --ai-gateway --production` with the [gateway](https://github.com/absolutejs/ai-gateway). Doctor checks the transaction client, credential placement, storage acceptance, pinned model, default-tier pricing, account match, validity window, budget rounding and run limits. Dynamic settings still require host review. The gateway covers stored text only. A gateway run does not establish authority for RAG, Voice or tools. The LMNT selector warns about the [hosted service shutdown](https://docs.lmnt.com/).

No provider request runs during diagnosis. Verify that production credentials have no alternate route, PostgreSQL records survive a restart, the account accepts storage, and the operator's terms cover every billed unit.
