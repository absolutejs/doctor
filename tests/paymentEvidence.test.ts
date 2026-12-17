import { test, expect } from "bun:test";
import {
  paymentReview,
  paymentSpec,
  paymentResult,
} from "../src/paymentEvidence.js";
test("payment evidence is scoped to the declaring package and fixed outcomes", () => {
  for (const [name, kind, success, failures] of [
    [
      "wallet",
      "wallet-funding",
      "matched",
      ["missing", "invalid", "unavailable", "conflict"],
    ],
    [
      "billing",
      "credit-receipt",
      "matched",
      ["missing", "invalid", "unavailable", "conflict"],
    ],
    [
      "wallet-stripe",
      "stripe-wallet-webhook",
      "verified",
      ["configuration", "verification", "identity", "unpaid", "tamper"],
    ],
  ] as const) {
    const spec = paymentSpec("@absolutejs/" + name, kind)!;
    expect(paymentSpec("@vendor/" + name, kind)).toBeUndefined();
    expect(paymentSpec("@absolutejs/" + name, "wrong")).toBeUndefined();
    expect(paymentResult(spec, success)?.status).toBe("ok");
    for (const failure of failures)
      expect(paymentResult(spec, failure)?.status).toBe("fail");
    for (const invalid of [
      "PRIVATE_MARKER",
      "__proto__",
      "constructor",
      null,
      {},
      false,
    ])
      expect(paymentResult(spec, invalid)).toBeUndefined();
  }
});

test("settlement requires consistent mode and payout evidence", () => {
  const review = (
    outcome: string,
    payoutRequested: unknown = false,
    livemode: unknown = true,
  ) =>
    paymentReview(
      "stripe-wallet-reconciliation",
      { outcome, payoutRequested, livemode },
      true,
    )?.status;
  expect(review("paid", true)).toBe("ok");
  expect(review("available")).toBe("ok");
  expect(review("paid", true, false)).toBe("fail");
  for (const outcome of [
    "invalid",
    "delivery",
    "event",
    "endpoint",
    "order",
    "payment",
    "refund",
    "dispute",
    "balance",
    "pending",
    "missing",
    "conflict",
    "journal",
    "payout",
    "unavailable",
  ])
    expect(review(outcome, true)).toBe("fail");
  expect(review("available", true)).toBeUndefined();
  expect(review("paid")).toBeUndefined();
  expect(review("available", false, "false")).toBeUndefined();
  expect(review("available", 0)).toBeUndefined();
  expect(review("__proto__")).toBeUndefined();
  for (const outcome of ["native", "transaction", "unsupported"])
    expect(
      paymentReview("wallet-funding-policy", { outcome }, false)?.status,
    ).toBe(outcome === "unsupported" ? "fail" : "ok");
});
