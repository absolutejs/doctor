import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const spec = (name, v) =>
  process.env.PAYMENT_PACKS && name !== "billing"
    ? "file:" + join(process.env.PAYMENT_PACKS, name + ".tgz")
    : v;
withConsumer(
  "--wallet",
  {
    "@absolutejs/wallet": spec("wallet", "0.12.0"),
    "@absolutejs/wallet-stripe": spec("wallet-stripe", "0.6.0"),
    "@absolutejs/billing": spec("billing", "0.20.3"),
    "@absolutejs/agency": "0.8.0",
    stripe: "22.3.2",
    "drizzle-orm": "1.0.0-rc.6",
  },
  ({ root, run, check }) => {
    const write = (file, text) => writeFileSync(join(root, file), text);
    const wallet =
      "import {createMemoryWalletStore as memory,createPostgresWalletStore as pg} from '@absolutejs/wallet';";
    const stripe =
      "import {createStripeWalletAdapter as adapter} from '@absolutejs/wallet-stripe';";
    const source = (code, api, flags, exit = 0) =>
      check(code, flags, exit).find((c) => c.source?.api === api);
    assert.equal(
      source(wallet + "memory()", "createMemoryWalletStore", [
        "--wallet",
        "--production",
      ])?.status,
      "warn",
    );
    assert.equal(
      source(wallet + "pg({})", "createPostgresWalletStore", ["--wallet"], 1)
        ?.status,
      "fail",
    );
    assert.match(
      source(wallet + "pg({client:db})", "createPostgresWalletStore", [
        "--wallet",
      ])?.detail,
      /walletPostgresSchemaSql/,
    );
    for (const flag of ["--wallet", "--wallet-stripe"]) {
      for (const bad of [
        "{stripe:client,webhookSecret:' '}",
        "{webhookSecret:'PRIVATE_MARKER'}",
        "{stripe:null,webhookSecret:'ok'}",
        "{stripe:client,webhookSecret:'a b'}",
      ]) {
        assert.equal(
          source(
            stripe + "adapter(" + bad + ")",
            "createStripeWalletAdapter",
            [flag],
            1,
          )?.status,
          "fail",
        );
      }
      assert.equal(
        source(
          stripe + "adapter({stripe:client,webhookSecret:'PRIVATE_MARKER'})",
          "createStripeWalletAdapter",
          [flag],
        )?.status,
        "skip",
      );
    }
    write(
      "capture.mjs",
      `import Stripe from "stripe";
 import {createMemoryWalletStore,createWallet,inspectWalletFundingPolicy,inspectWalletFunding} from "@absolutejs/wallet";
 import {createStripeWalletReconciler,createStripeWalletAdapter,probeStripeWalletWebhook,toWalletFundingEvent} from "@absolutejs/wallet-stripe";
 import {inspectCreditReceipt} from "@absolutejs/billing/prepaid";
 const stripe=new Stripe("sk_test_synthetic");
 const options={stripe,webhookSecret:"whsec_PRIVATE_MARKER"};
 const adapter=createStripeWalletAdapter(options);
 const signed=await probeStripeWalletWebhook(options,adapter);
 const wrong=await probeStripeWalletWebhook({...options,webhookSecret:"whsec_other"},adapter);
 const store=createMemoryWalletStore();
 const wallet=createWallet(store);
 await wallet.createAccount("PRIVATE_MARKER","buyer");
 await store.createAccount({id:"clearing",ownerId:null,currency:"USD",allowNegative:true,status:"active",createdAt:new Date().toISOString()});
 const payload=JSON.stringify({object:"event",created:Math.floor(Date.now()/1000),livemode:false,type:"checkout.session.completed",id:"evt_test",data:{object:{id:"cs_test",object:"checkout.session",mode:"payment",currency:"usd",livemode:false,status:"complete",payment_intent:"pi_PRIVATE_MARKER",metadata:{kind:"wallet_funding",owner_id:"PRIVATE_MARKER",user_sub:"PRIVATE_MARKER"},amount_total:110000,payment_status:"paid"}}});
 const signature=await stripe.webhooks.generateTestHeaderStringAsync({payload,secret:options.webhookSecret});
 const action=await adapter.verifyAndNormalizeWebhook(payload,signature);
 const event=toWalletFundingEvent(action,{accountId:"buyer",clearingAccountId:"clearing"});
 const missing=await inspectWalletFunding(store,event);
 const [first,retry]=await Promise.all([wallet.applyFundingEvent(event),wallet.applyFundingEvent(event)]);
 if(first.transaction.id!==retry.transaction.id||(await wallet.history("buyer")).length!==1)throw Error("duplicate");
 const matched=await inspectWalletFunding(store,event);
 const policy=inspectWalletFundingPolicy(store);
 const endpointId="we_test",endpointUrl="https://test.invalid/hook",delivered=JSON.parse(payload);
 const money={currency:"usd",livemode:false,status:"succeeded"};
 const charge={...money,id:"ch_test",payment_intent:"pi_PRIVATE_MARKER",paid:true,captured:true,amount_captured:110000,refunded:false,amount_refunded:0,disputed:false,balance_transaction:{id:"txn_test",source:"ch_test",currency:"usd",type:"charge",amount:110000,fee:100,net:109900,status:"available"}};
 const reader={webhooks:stripe.webhooks,webhookEndpoints:{retrieve:async()=>({id:endpointId,url:endpointUrl,status:"enabled",enabled_events:["*"],livemode:false})},events:{retrieve:async()=>delivered},checkout:{sessions:{retrieve:async()=>({...delivered.data.object,payment_intent:{...money,id:"pi_PRIVATE_MARKER",amount_received:110000,latest_charge:charge}})}}};
 const reconciler=createStripeWalletReconciler({...options,stripe:reader,endpointId,endpointUrl,livemode:false});
 const captured=await reconciler.receive(new Request(endpointUrl,{method:"POST",headers:{"stripe-signature":signature},body:payload}));
 const settlement=await reconciler.reconcile({store,eventId:"evt_test",receipt:captured.receipt,order:{ownerId:"PRIVATE_MARKER",userSub:"PRIVATE_MARKER",sessionId:"cs_test",accountId:"buyer",clearingAccountId:"clearing",amountCents:110000}});
 const conflict=await inspectWalletFunding(store,{...event,clearingAccountId:"other"});
 const account={periodId:"2026-01-01T00:00:00.000Z",periodEnd:null,periodAllowance:0,periodRemaining:0,purchasedRemaining:500,promotionalRemaining:0,debt:0,reserved:0,consumed:0};
 const command={kind:"grant",credits:500,bucket:"purchased"};
 const ledger={transaction:async(_,fn)=>fn({account,receipt:async()=>({command,account})})};
 const receipt=await inspectCreditReceipt(ledger,"PRIVATE_MARKER","op",command);
 const mismatch=await inspectCreditReceipt(ledger,"PRIVATE_MARKER","op",{...command,credits:501});
 console.log(JSON.stringify({policy,settlement,signed,wrong,missing,matched,conflict,receipt,mismatch}));`,
    );
    const raw = run(root, ["run", "capture.mjs"]);
    assert(!raw.includes("PRIVATE_MARKER"));
    const reports = JSON.parse(raw);
    function verify(name, status, change = {}, production = false) {
      const data = reports[name];
      write("report.json", JSON.stringify({ ...data, ...change }));
      const flags = [
        "--" + data.package.split("/")[1],
        "--evidence",
        "report.json",
      ];
      if (production) flags.push("--production");
      const checks = check("", flags, status === "fail" ? 1 : 0);
      const result = checks.find((c) =>
        c.id.endsWith("/evidence/" + data.kind),
      );
      assert.equal(result?.status, status, JSON.stringify(result));
    }
    for (const report of [
      "policy",
      "settlement",
      "signed",
      "matched",
      "receipt",
    ])
      verify(report, "fail", { raw: "PRIVATE_MARKER" });
    verify("policy", "ok");
    verify("policy", "fail", { outcome: "unsupported" });
    verify("settlement", "ok");
    verify("settlement", "fail", {}, true);
    verify("settlement", "fail", { outcome: "pending" });
    verify("settlement", "fail", { observedAt: 0 });
    for (const k of ["signed", "matched", "receipt"]) {
      verify(k, "ok");
      for (const change of [
        { observedAt: 0 },
        { package: "wrong" },
        { kind: "wrong" },
        { outcome: "PRIVATE_MARKER" },
      ])
        verify(k, "fail", change);
    }
    for (const k of ["wrong", "missing", "conflict", "mismatch"])
      verify(k, "fail");
  },
);
console.log("Payment adapter, funding replay and credit receipt checks passed");
