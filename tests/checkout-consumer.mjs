import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--billing",
  {
    "@absolutejs/agent": "0.41.0",
    "@absolutejs/agent-runtime": "0.3.0",
    "@absolutejs/agency": "0.8.0",
    "@absolutejs/auth": "0.113.3",
    "@absolutejs/execution": "0.16.0",
    "@absolutejs/wallet": "0.12.0",
    "@absolutejs/wallet-stripe": "0.6.0",
    "@absolutejs/billing": "0.20.3",
    "@absolutejs/mcp": "0.34.1",
    "@absolutejs/commerce": process.env.COMMERCE_SPEC ?? "0.40.1-beta.67",
    "@absolutejs/commerce-stripe": "0.25.1-beta.17",
    "@absolutejs/commerce-square": "0.1.0-beta.3",
    "drizzle-orm": "1.0.0-rc.6",
    elysia: "2.0.0-rc.1",
    stripe: "22.3.2",
  },
  ({ check, run, root }) => {
    const billing = `
import {createCreditAccountLedger as ledger} from "@absolutejs/billing/prepaid";
import {createPostgresCheckoutHandoffs} from "@absolutejs/billing/checkout-handoff";
const credits=ledger(store),handoff=createPostgresCheckoutHandoffs(db);
`;
    const broken =
      billing +
      `
import {createWallet} from "@absolutejs/agent/wallet";
import {createStripeWalletAdapter,createStripeWalletReconciler} from "@absolutejs/wallet-stripe";
import {createStripePayment} from "@absolutejs/commerce-stripe";
import {createSquareTerminal} from "@absolutejs/commerce-square";
import {createStorefrontPaymentService} from "@absolutejs/commerce/drizzle";
import {createCheckoutHandoffTool} from "@absolutejs/mcp";
const wallet=createWallet({post(){}})
wallet.fund({accountId:"x",clearingAccountId:"x",amountCents:0,paymentRef:"PRIVATE_MARKER"})
credits.execute("account","",{kind:"grant",bucket:"fake",credits:-1})
handoff.issue("account",{productId:"sku",credits:1,amountCents:500,currency:"USD"},{workId:"work",returnPath:"//PRIVATE_MARKER"})
const stripe=createStripePayment(options)
const payload=JSON.stringify(body)
stripe.verifyEvent(payload,sig)
stripe.createCheckout({lineItems:[]})
const square=createSquareTerminal({accessToken:token})
square.verifyWebhook(raw,sig)
const adapter=createStripeWalletAdapter(config)
adapter.verifyWebhook(JSON.stringify(body),sig)
const audit=createStripeWalletReconciler({stripe:client,webhookSecret:secret,endpointId:"we_test",endpointUrl:"https://example.test/hooks",livemode:true})
audit.reconcile({})
const service=createStorefrontPaymentService({enabled:false,db,paymentFor:factory,credentialAvailable:available})
service.processWebhook({ownerKey:"o",installationId:"i",signature:"s",payload:JSON.stringify(body)})
service.runWebhookConnectionReconciliationCycle("worker")
createCheckoutHandoffTool({issue:0,origin:"https://example.test"})
`;
    const flags = [
      "--billing",
      "--agent",
      "--commerce",
      "--commerce-square",
      "--commerce-stripe",
      "--wallet-stripe",
      "--mcp",
      "--production",
    ];
    const rows = check(broken, flags, 1);
    const source = rows.filter((c) => c.source);
    const expectFinding = (api, part = "") =>
      assert(
        source.some(
          (c) =>
            c.source.api === api &&
            c.status === "fail" &&
            c.detail.includes(part),
        ),
        api +
          " " +
          JSON.stringify(source.map((c) => [c.source.api, c.status, c.detail])),
      );
    expectFinding("createWallet.fund", "withFundingTransaction");
    expectFinding("createCreditAccountLedger.execute", "operationId");
    expectFinding("createPostgresCheckoutHandoffs.issue", "returnPath");
    for (const api of [
      "createStripePayment.verifyEvent",
      "createStripeWalletAdapter.verifyWebhook",
      "createStorefrontPaymentService.processWebhook",
    ])
      expectFinding(api, "raw");
    for (const api of [
      "createStripePayment.createCheckout",
      "createSquareTerminal.verifyWebhook",
      "createStripeWalletReconciler.reconcile",
      "createStorefrontPaymentService.runWebhookConnectionReconciliationCycle",
      "createCheckoutHandoffTool",
    ])
      expectFinding(api);
    assert(
      !check(broken, ["--billing"], 1).some((c) =>
        c.source?.api.includes("Wallet"),
      ),
    );
    assert(
      !check(broken, ["--billing", "--metadata-only"]).some((c) => c.source),
    );
    const valid =
      billing +
      `
credits.execute("account","grant-1",{kind:"grant",bucket:"purchased",credits:10})
handoff.issue("account",{productId:"sku",credits:1,amountCents:500,currency:"USD"},{workId:"work",returnPath:"/return"})
`;
    const zero = check(
      billing +
        'credits.execute("a","r",{kind:"reserve",reservationId:"r",credits:0})',
      ["--billing"],
      1,
    );
    assert(
      zero.some(
        (c) =>
          c.source?.api === "createCreditAccountLedger.execute" &&
          c.status === "fail" &&
          c.detail.includes("credits"),
      ),
    );
    const good = check(valid);
    for (const method of [
      "createCreditAccountLedger.execute",
      "createPostgresCheckoutHandoffs.issue",
    ])
      assert(
        good.some((c) => c.source?.api === method && c.status === "ok"),
        JSON.stringify(good.filter((c) => c.source)),
      );
    run(root, [
      "-e",
      `
import assert from "node:assert/strict"
import {createHmac} from "node:crypto"
import {createSquareTerminal} from "@absolutejs/commerce-square"
import {createStripePayment} from "@absolutejs/commerce-stripe"
import Stripe from "stripe"
const webhookUrl="https://shop.test/webhook", key="fixture"
const terminal=createSquareTerminal({accessToken:"local",webhookUrl,webhookSignatureKey:key,fetchImpl:async()=>{throw Error("unexpected request")}})
const payload=JSON.stringify({type:"terminal.checkout.updated",data:{object:{}}})
const sig=createHmac("sha256",key).update(webhookUrl+payload).digest("base64")
assert.equal((await terminal.verifyWebhook(payload,sig)).type,"terminal.checkout.updated")
await assert.rejects(terminal.verifyWebhook(payload+" ",sig))
await assert.rejects(terminal.verifyWebhook(payload,sig,webhookUrl+"/"))
let index
const adapter=createStripePayment({secretKey:"sk_test_fixture",webhookSecrets:["current","previous"],httpClient:Stripe.createFetchHttpClient(async()=>Response.json({data:[],has_more:false})),onWebhookSecretVerified:i=>{index=i}})
for(const paid of [false,true]){
const body=JSON.stringify({id:"evt_test",type:paid?"checkout.session.async_payment_succeeded":"checkout.session.completed",data:{object:{id:"cs_test",amount_total:500,status:"complete",payment_status:paid?"paid":"unpaid"}}})
const signature=await Stripe.webhooks.generateTestHeaderStringAsync({payload:body,secret:"previous"})
assert.equal((await adapter.verifyEvent(body,signature)).checkout.isComplete,paid)
assert.equal(index,1)
await assert.rejects(adapter.verifyEvent(body+" ",signature))
}
`,
    ]);
  },
);
console.log("Checkout, credit, webhook and delayed-payment checks passed");
