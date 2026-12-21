import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--billing",
  {
    "@absolutejs/metering": "0.10.0",
    "bun-types": "1.3.14",
    "@absolutejs/billing": process.env.BILLING_SPEC ?? "0.24.0",
  },
  ({ check, run, root }) => {
    const flags = ["--billing", "--production"];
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
 const bills=createInvoiceLedger({ledger,meter,roster:async scope=>({...scope,complete:true,currency:"usd",planVersion:"p1",plan:{name:"test",pricedDimensions:{cpu:{perUnitMicros:100}}},sources:[{kind:"meter",id:"app",map:{cpuMs:"cpu"}}]})});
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
 await meter.dispose();db.close();`,
    ]);
    console.log("Installed Billing, Metering and Doctor invoice checks passed");
  },
);
