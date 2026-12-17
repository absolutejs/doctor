import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectPayments } from "../src/payments.js";

function scan(
  from: string,
  api: string,
  args: string,
  prod = true,
  version?: string,
) {
  const pkg = "@absolutejs/" + from;
  const checks: ReturnType<typeof inspectPayments>[] = [];
  visitCalls(
    "app.ts",
    "import {" + api + ' as use} from "' + pkg + '";use(' + args + ")",
    (call) => {
      const row = inspectPayments(
        call,
        { file: "app.ts", path: "app.ts", line: 1, id: "a", label: "sample" },
        pkg.split("/").slice(0, 2).join("/"),
        prod,
        version,
      );
      if (row) checks.push(row);
    },
  );
  expect(checks).toHaveLength(1);
  expect(JSON.stringify(checks)).not.toContain("PRIVATE_MARKER");
  return checks[0]!;
}
test("funding capability and reconciliation are checked separately", () => {
  expect(
    scan(
      "agent/wallet",
      "createWallet",
      "{withFundingTransaction(){}}",
      true,
      "0.40.0",
    ).detail,
  ).toContain("Upgrade");
  expect(
    scan(
      "wallet",
      "createWallet",
      "{withFundingTransaction(){}}",
      true,
      "0.12.0",
    ).status,
  ).toBe("ok");
  expect(scan("wallet", "createWallet", "store").status).toBe("skip");
  const secret = "PRIVATE_MARKER".repeat(3);
  const opts =
    '{stripe:client,webhookSecret:"' +
    secret +
    '",endpointId:"we_test",endpointUrl:"https://shop.test/events",livemode:true';
  expect(
    scan(
      "wallet-stripe",
      "createStripeWalletReconciler",
      opts + ',receiptSecret:"' + secret + '"}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "wallet-stripe",
      "createStripeWalletReconciler",
      opts.replace("livemode:true", "livemode:false") + "}",
    ).status,
  ).toBe("fail");
  expect(
    scan("wallet-stripe", "createStripeWalletReconciler", opts + "}").detail,
  ).toContain("receiptSecret");
});
test("production highlights old delayed-payment handling and unsafe webhook configuration", () => {
  expect(
    scan(
      "commerce-stripe",
      "createStripePayment",
      "{secretKey:key,webhookSecret:secret}",
      true,
      "0.25.1-beta.16",
    ).detail,
  ).toContain("Upgrade");
  const service =
    "{enabled:true,db,credentialAvailable:auth,paymentFor:adapter}";
  expect(
    scan(
      "commerce/drizzle",
      "createStorefrontPaymentService",
      service,
      true,
      "0.40.1-beta.66",
    ).detail,
  ).toContain("Upgrade");
  expect(
    scan(
      "commerce/drizzle",
      "createStorefrontPaymentService",
      service.replace("db", "webhookReconciliationEnabled:true,db"),
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "commerce-square",
      "createSquareTerminal",
      '{accessToken:"PRIVATE_MARKER",webhookUrl:"https://shop.test/hook"}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "mcp",
      "createCheckoutHandoffTool",
      '{origin:"javascript:PRIVATE_MARKER",issue(){}}',
    ).status,
  ).toBe("fail");
  expect(
    scan("agent/mcp", "createPurchaseStatusTool", "{read(){}}").status,
  ).toBe("ok");
});
