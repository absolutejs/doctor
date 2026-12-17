# Payment diagnostics

Doctor 0.22 and AbsoluteJS beta.539 use the installed package contracts. Run `absolute doctor` or use the standalone `absolute-doctor` entry point. Add the packages you use as direct dependencies.

| Package             | Command                                 | Checks                                                                                                |
| ------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Wallet 0.11.1       | `absolute doctor --wallet --production` | In-memory stores in production, Postgres client input, schema reminder and installed funding adapters |
| Wallet Stripe 0.5.1 | `absolute doctor --wallet-stripe`       | Direct adapter calls, SDK and Wallet peers, signing secret and Stripe client input                    |
| Billing 0.20.3      | `absolute doctor --billing`             | Package metadata and optional provider balance configuration                                          |
| Commerce Stripe     | `absolute doctor --commerce-stripe`     | [Existing Commerce payment checks](commerce-review.md) including rotation lists                       |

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

Reports omit amounts, identifiers, secrets and errors. Local report files are operator-supplied and unauthenticated. Keep them associated with the correct operation privately. Provider settlement, refunds on the provider side and external fulfillment require separate reconciliation.

## Regression tests

Run `bun tests/payments-consumer.mjs` and `bun tests/commerce-consumer.mjs` from Doctor. Run `bun tests/funding-postgres.mjs` after building Wallet with Docker available. It runs concurrent credits and replays through native Postgres and Drizzle using a disposable database.
