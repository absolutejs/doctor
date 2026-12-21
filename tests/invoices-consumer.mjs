import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--billing",
  {
    "@absolutejs/metering": "0.10.0",
    "bun-types": "1.3.14",
    "@absolutejs/billing": process.env.BILLING_SPEC ?? "0.26.0",
  },
  ({ check, run, root }) => {
    const flags = ["--billing", "--production"];
    const provider =
      'import {createProviderBudget} from "@absolutejs/billing/provider-budget";const b=createProviderBudget({query(){},transaction(){}});b.';
    const call =
      '{scope:"team",period:"month",id:"PRIVATE_MARKER",requestDigest:"digest",maximumMicros:10}';
    const work =
      'import {createPostgresCreditWork} from "@absolutejs/billing/credit-work";const w=createPostgresCreditWork({query(){},transaction(){}});w.';
    for (const [code, api, pass] of [
      [
        provider + "reserve(" + call + ")",
        "createProviderBudget.reserve",
        true,
      ],
      [
        provider +
          "reserve(" +
          call.replace("maximumMicros", "reserveMicros") +
          ")",
        "createProviderBudget.reserve",
        false,
      ],
      [
        provider + "settle(" + call + ',"unknown",0)',
        "createProviderBudget.settle",
        false,
      ],
      [
        provider +
          "resolve(" +
          call +
          ',"fulfilled",2,{actor:"a",reason:"reason"})',
        "createProviderBudget.resolve",
        false,
      ],
      [
        work + 'record("account","job","event",3,"ref",2)',
        "createPostgresCreditWork.record",
        true,
      ],
      [
        work + 'record("account","job","event",3,"ref",-1)',
        "createPostgresCreditWork.record",
        false,
      ],
      [
        work +
          'resolveDeferred("a","j",{effectId:"e",authorizationId:"x"},"failed","result",{actor:"a",evidence:"e",reason:"r",charged:2,absorbed:0})',
        "createPostgresCreditWork.resolveDeferred",
        true,
      ],
    ]) {
      const rows = check(code, flags, pass ? 0 : 1);
      assert(
        rows.some(
          (r) => r.source?.api === api && r.status === (pass ? "ok" : "fail"),
        ),
        JSON.stringify(rows.map((r) => [r.source?.api, r.status, r.detail])),
      );
    }
    const code =
      'import {computeInvoice} from "@absolutejs/billing";computeInvoice({tenant:"PRIVATE_MARKER",period:{start:0,end:1},usage:{calls:0},plan:{name:"p",pricedDimensions:{calls:{perUnitMicros:1}}}})';
    assert(
      check(code, flags).some(
        (c) => c.source?.api === "computeInvoice" && c.status === "ok",
      ),
    );
    assert(
      check(code.replace("calls:0", ""), flags, 1).some(
        (c) => c.source?.api === "computeInvoice" && c.status === "fail",
      ),
    );
    const factory =
      'import {createInvoiceLedger} from "@absolutejs/billing/invoices";';
    assert(
      check(factory + "createInvoiceLedger({})", flags, 1).some(
        (c) => c.source?.api === "createInvoiceLedger" && c.status === "fail",
      ),
    );
    const setup =
      factory +
      `
 import assert from "node:assert/strict";
 import {Database} from "bun:sqlite";
 import {INVOICE_SCHEMA} from "@absolutejs/billing/invoices";
 import {createSqliteMeterLedger,createMeter} from "@absolutejs/metering";
 const db=new Database("receipts.sqlite");
 const ledger=createSqliteMeterLedger(db);db.exec(INVOICE_SCHEMA)
 const meter=createMeter({ledger});
 const request={tenant:"owner",period:{start:1,end:10},revision:"r1"};
 const tenant="owner";
 const destination={id:"payments",binding:"merchant-v1",account:"merchant",kind:"collect",mode:"review",minorDigits:{usd:6},
 async submit({key,body}){const {binding}=JSON.parse(body);await Bun.write("ack-"+key,JSON.stringify(binding));return {...binding,externalId:"payment"}},
 async lookup({key}){return {...await Bun.file("ack-"+key).json(),externalId:"payment",version:1,status:"paid",paidMinor:29,refundedMinor:0,disputedMinor:0}}};
 const delivery={destinations:[destination,{...destination,id:"books",kind:"report"}],approval:async()=>({tenant,invoiceId:await Bun.file("receipt.txt").text(),actor:"test",approvalId:"grant",destination:"payments",account:"merchant",customer:"customer",totalMicros:29,currency:"usd",denomination:1000000,minorDigits:6,amountMinor:29})}
 const bills=createInvoiceLedger({ledger,meter,delivery,roster:async scope=>({...scope,complete:true,currency:"usd",planVersion:"p1",plan:{name:"test",pricedDimensions:{cpu:{perUnitMicros:100}}},sources:[{kind:"meter",id:"app",map:{cpuMs:"cpu"}}]})});
 `;
    assert(
      check(
        setup +
          'await bills.finalize({tenant:"PRIVATE_MARKER",period:{start:1,end:2}})',
        flags,
        1,
      ).some(
        (c) =>
          c.source?.api === "createInvoiceLedger.finalize" &&
          c.status === "fail",
      ),
    );
    const adapter =
      'import {createHttpsInvoiceDestination} from "@absolutejs/billing/invoices";createHttpsInvoiceDestination({kind:"report",mode:"review",id:"r",account:"a",token:()=>secret,endpoint:"http://PRIVATE_MARKER"})';
    assert(
      check(adapter, flags, 1).some(
        (c) =>
          c.source?.api === "createHttpsInvoiceDestination" &&
          c.status === "fail",
      ),
    );
    assert(
      check(
        setup +
          'await bills.reviewDelivery({tenant:"a",key:"k",actor:"operator",token:"PRIVATE_MARKER",reason:"reason",decision:"replay"})',
        flags,
        1,
      ).some(
        (c) =>
          c.source?.api === "createInvoiceLedger.reviewDelivery" &&
          c.status === "fail",
      ),
    );
    run(root, [
      "-e",
      setup +
        `
 await meter.record({type:"handler",tenant:"app",source:"gateway",eventId:"1",at:2,durationMs:1,ok:true,cpuMs:0.29});
 await meter.seal("app",request.period);
 const {record,created}=await bills.finalize(request);
 assert(created);assert.equal(record.invoice.totalMicros,29);
 await Bun.write("receipt.txt",record.id);await meter.dispose();db.close();`,
    ]);
    run(root, [
      "-e",
      setup +
        `
 const {record,created}=await bills.finalize(request);
 assert(!created);assert.equal(record.id,await Bun.file("receipt.txt").text());
 assert.deepEqual((await bills.reconcile(request)).record,record);
 assert.equal((await bills.deliveryWork({tenant,task:"send"})).length,1);
 await bills.authorizeCollection({tenant,approvalId:"grant"});
 assert.deepEqual((await bills.drainInvoices(tenant)).map(x=>x.status),["accepted","accepted"]);
 await meter.dispose();db.close();`,
    ]);
    run(root, [
      "-e",
      setup +
        `
 const [work]=await bills.deliveryWork({tenant,task:"settlement"});
 assert.equal(work.settlement,null);
 assert.equal(await bills.refreshSettlement({tenant,key:work.key}),"verified");
 assert.equal((await bills.deliveryWork({tenant,task:"settlement"}))[0].settlement.status,"paid");
 assert.deepEqual(await bills.drainInvoices(tenant),[]);
 await meter.dispose();db.close();`,
    ]);
    console.log("Installed Billing, Metering and Doctor invoice checks passed");
  },
);
