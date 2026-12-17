import { test, expect } from "bun:test";
import { paymentSpec, paymentResult } from "../src/paymentEvidence.js";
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
