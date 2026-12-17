import type { Check } from "./index.js";

type Spec = {
  kind: string;
  label: string;
  success: string;
  detail: string;
  errors: Record<string, string>;
};
const journalErrors = {
  missing:
    "No matching entry. Check the selected store and operation key before retrying.",
  conflict: "Recorded input differs. Reconcile the operation before retrying.",
  invalid:
    "Invalid input or record. Check the expected operation and stored data.",
  unavailable:
    "The store could not verify this operation. Check the account and connection.",
};
const specs = new Map<string, Spec>([
  [
    "@absolutejs/wallet",
    {
      kind: "wallet-funding",
      label: "Wallet funding",
      success: "matched",
      detail:
        "Both journal entries match the expected funding event and payment reference. Provider settlement was not checked.",
      errors: journalErrors,
    },
  ],
  [
    "@absolutejs/billing",
    {
      kind: "credit-receipt",
      label: "Prepaid operation",
      success: "matched",
      detail:
        "The recorded command matches and both account snapshots passed validation. Upstream payment was not checked.",
      errors: journalErrors,
    },
  ],
  [
    "@absolutejs/wallet-stripe",
    {
      kind: "stripe-wallet-webhook",
      label: "Stripe wallet webhook",
      success: "verified",
      detail:
        "Local signed and altered payload checks passed. Unpaid events were ignored and both paid events used one funding key. Endpoint delivery was not checked.",
      errors: {
        configuration:
          "Provide a nonblank endpoint signing secret without whitespace.",
        verification:
          "Local signature or normalization check failed. Check the SDK, signing secret and wallet policy.",
        tamper:
          "The verifier accepted modified payload bytes. Verify the original raw body and signature.",
        unpaid:
          "The adapter accepted an unpaid session. Require a paid funding event.",
        identity:
          "Funding identity, amount or replay key did not match across signed events.",
      },
    },
  ],
]);

export function paymentSpec(pkg: string, kind: unknown) {
  const spec = specs.get(pkg);
  return spec && spec.kind === kind ? spec : undefined;
}
export function paymentResult(
  spec: Spec,
  outcome: unknown,
): Pick<Check, "status" | "detail"> | undefined {
  if (outcome === spec.success) return { status: "ok", detail: spec.detail };
  if (typeof outcome === "string" && Object.hasOwn(spec.errors, outcome))
    return { status: "fail", detail: spec.errors[outcome]! };
}

const settlementErrors: Record<string, string> = {
  ...journalErrors,
  endpoint:
    "Check the Stripe endpoint URL, mode, enabled status and event subscriptions.",
  event: "Check the Checkout event ID, mode and funding metadata.",
  delivery:
    "No matching signed receipt. Check the endpoint, receipt key and event store.",
  order: "Compare the trusted order, owner and account mapping with Checkout.",
  payment:
    "Check the current session, intent and captured charge against the order.",
  refund:
    "A refund affects this charge. Reconcile the reversal before crediting.",
  dispute: "The charge is disputed. Review the dispute and wallet entry.",
  pending:
    "The charge balance is not yet available. Check again after settlement.",
  balance:
    "Check the charge and balance transaction amounts, source, fees and currency.",
  journal: "Check wallet connectivity and both sides of the funding entry.",
  payout:
    "Check the paid automatic payout and its balance transaction membership.",
  unavailable:
    "Check Stripe read permissions, event retention and store connectivity.",
};
export function paymentReview(
  kind: "stripe-wallet-reconciliation" | "wallet-funding-policy",
  data: Record<string, unknown>,
  production: boolean,
): Pick<Check, "status" | "detail"> | undefined {
  const { outcome, livemode, payoutRequested } = data;
  if (kind === "wallet-funding-policy") {
    if (outcome === "native")
      return {
        status: "ok",
        detail: "Store declares native atomic funding policy enforcement.",
      };
    if (outcome === "transaction")
      return {
        status: "ok",
        detail:
          "Store supplies a transaction for funding policy and journal writes.",
      };
    if (outcome === "unsupported")
      return {
        status: "fail",
        detail:
          "Funding is disabled. Use a native store or implement withFundingTransaction.",
      };
    return;
  }
  if (
    typeof livemode !== "boolean" ||
    typeof payoutRequested !== "boolean" ||
    typeof outcome !== "string"
  )
    return;
  if (outcome === "payout" && !payoutRequested) return;
  if (Object.hasOwn(settlementErrors, outcome))
    return { status: "fail", detail: settlementErrors[outcome]! };
  if (outcome !== (payoutRequested ? "paid" : "available")) return;
  if (production && !livemode)
    return {
      status: "fail",
      detail:
        "Test-mode reconciliation cannot verify production. Supply a live-mode report.",
    };
  return {
    status: "ok",
    detail:
      (livemode ? "Live mode. " : "Test mode. ") +
      "Signed receipt, captured charge, available balance and wallet journal match. " +
      (payoutRequested
        ? "The paid automatic payout includes this charge."
        : "Payout was not requested."),
  };
}
