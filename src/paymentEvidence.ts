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
