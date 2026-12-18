import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const spec = (name, version) =>
  process.env.FULFILLMENT_PACKS
    ? "file:" + join(process.env.FULFILLMENT_PACKS, name + ".tgz")
    : version;
withConsumer(
  "--commerce",
  {
    "@absolutejs/commerce": spec("commerce", "0.40.1-beta.69"),
    "@absolutejs/commerce-customcat": spec("customcat", "0.6.20-beta.9"),
    "@absolutejs/commerce-dubow": spec("dubow", "0.2.0-beta.3"),
    "@absolutejs/commerce-easypost": spec("easypost", "0.19.19-beta.6"),
    "@absolutejs/commerce-operations-procurement": spec("procurement", "0.2.0"),
    "@absolutejs/agent-runtime": "0.3.0",
    "@absolutejs/execution": "0.16.0",
    "drizzle-orm": "1.0.0-rc.6",
  },
  ({ check, root, run }) => {
    const imports = `
import {createStorefrontFulfillmentService as service} from "@absolutejs/commerce/drizzle"
import {createDubowFulfillment as factory,createDubowClient} from "@absolutejs/commerce-dubow"
import {createCustomCatFulfillment as custom} from "@absolutejs/commerce-customcat"
import {createEasyPostProvider as ship} from "@absolutejs/commerce-easypost"
import {createHttpProcurementAdapter as partner} from "@absolutejs/commerce-operations-procurement"
`;
    const broken =
      imports +
      `
const worker=service({db,enabled:true,credentialAvailable:async()=>true,prepare:make,providerFor:load})
worker.recover({ownerKey:"shop",jobId:"job",operatorId:"ops"})
worker.audit({ownerKey:"shop",limit:51})
worker.runCycle("",101)
const dubow=factory({userId:0,password:"PRIVATE_MARKER"},{customerId:0,contactId:0,shipMethod:""})
dubow.getOrder("PO")
const d=createDubowClient(config)
d.readOrder(4,{CustomerPo:"PO",OrderID:1})
const cat=custom({apiKey:"PRIVATE_MARKER"})
cat.submitOrder({externalOrderId:"",lines:[]})
const postage=ship({apiKey:"PRIVATE_MARKER"})
postage.buyLabel({shipmentId:"shp"})
postage.inspectLabel({rateId:"rate"})
const procurement=partner({id:"s",url:"https://supplier.test/new",token:"PRIVATE_MARKER",statusUrl:"https://other.test/query"})
procurement.inspect({idempotencyKey:"",payload:"PRIVATE_MARKER",reference:"PO",kind:"x12-850",contentType:"text/xml"})
`;
    const flags = [
      "--commerce",
      "--commerce-customcat",
      "--commerce-dubow",
      "--commerce-easypost",
      "--commerce-operations-procurement",
    ];
    const result = check(broken, [...flags, "--production"], 1).filter(
      (c) => c.source,
    );
    const finding = (name, part) =>
      assert(
        result.some(
          (c) =>
            c.source.api === name &&
            c.status === "fail" &&
            c.detail.includes(part),
        ),
        name +
          " " +
          JSON.stringify(result.map((c) => [c.source.api, c.status, c.detail])),
      );
    finding("createStorefrontFulfillmentService.recover", "allowRecovery");
    finding("createStorefrontFulfillmentService.audit", "50");
    finding("createStorefrontFulfillmentService.runCycle", "workerId");
    finding("createDubowFulfillment", "customerId");
    finding("createDubowClient.readOrder", "CustomerPo");
    finding("createDubowFulfillment.getOrder", "numeric");
    finding("createCustomCatFulfillment.submitOrder", "externalOrderId");
    finding("createEasyPostProvider.buyLabel", "rateId");
    finding("createEasyPostProvider.inspectLabel", "shipmentId");
    finding("createHttpProcurementAdapter", "same-origin");
    finding("createHttpProcurementAdapter.inspect", "contentType");
    assert(
      !check(broken, ["--commerce-dubow"], 1).some((c) =>
        c.source?.api.includes("EasyPost"),
      ),
    );
    assert(!check(broken, [...flags, "--metadata-only"]).some((c) => c.source));
    const good = check(
      imports +
        `
const worker=service({db,enabled:true,allowRecovery:true,credentialAvailable:available,prepare:make,providerFor:load})
worker.recover({ownerKey:"shop",jobId:"job",operatorId:"ops",expectedExternalOrderId:"PO",expectedProviderOrderId:"123"})
const client=createDubowClient({userId:1,password:"PRIVATE_MARKER"})
client.readOrder(2,{CustomerPo:"PO"})
const shipper=ship({apiKey:"PRIVATE_MARKER"})
shipper.inspectLabel({shipmentId:"shp",rateId:"rate"})
`,
      flags,
    );
    for (const api of [
      "createStorefrontFulfillmentService.recover",
      "createDubowClient.readOrder",
      "createEasyPostProvider.inspectLabel",
    ])
      assert(good.some((c) => c.source?.api === api && c.status === "ok"));
    function verify(changes, status) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({
          package: "@absolutejs/commerce",
          kind: "fulfillment-reconciliation",
          contract: 1,
          counts: { matched: 1 },
          complete: true,
          observedAt: Date.now(),
          ...changes,
        }),
      );
      const rows = check(
        "",
        ["--commerce", "--evidence", "report.json"],
        status === "fail" ? 1 : 0,
      );
      assert.equal(
        rows.find((c) => c.id.endsWith("/evidence/fulfillment-reconciliation"))
          ?.status,
        status,
        JSON.stringify(rows),
      );
    }
    verify({}, "ok");
    verify({ complete: false }, "warn");
    verify({ counts: { pending: 1 } }, "warn");
    for (const name of [
      "failed",
      "stalled",
      "recoverable",
      "retryable",
      "conflict",
      "unavailable",
      "missing_order",
      "PRIVATE_MARKER",
    ])
      verify({ counts: { [name]: 1 } }, "fail");
    verify({ jobId: "PRIVATE_MARKER" }, "fail");
    verify({ observedAt: 0 }, "fail");
    run(root, [
      "-e",
      `
import assert from "node:assert/strict"
import {createDubowFulfillment} from "@absolutejs/commerce-dubow"
import {createCustomCatFulfillment} from "@absolutejs/commerce-customcat"
import {createEasyPostProvider} from "@absolutejs/commerce-easypost"
import {createHttpProcurementAdapter} from "@absolutejs/commerce-operations-procurement"
const cat=createCustomCatFulfillment({apiKey:"fixture",fetch:async()=>Response.json({ORDER_ID:"PO",ORDER_STATUS:"Partially Shipped"})})
assert.equal((await cat.getOrderByExternalId("PO")).status,"partially_shipped")
const dubow=createDubowFulfillment({userId:1,password:"local",fetch:async()=>Response.json({ResponseSummary:{IsSuccess:true,Authorization:{IsAuthenticated:true}},Orders:[{OrderID:3,CustomerPo:"PO",CustomerID:2,OrderStatus:"Shipped"}]})},{customerId:2,contactId:4,shipMethod:"UPS"})
assert.equal((await dubow.getOrderByExternalId("PO")).status,"shipped")
assert.equal(typeof createEasyPostProvider({apiKey:"fixture"}).inspectLabel,"function")
const partner=createHttpProcurementAdapter({id:"p",url:"https://example.test/"})
assert.equal((await partner.inspect({})).state,"unsupported")
`,
    ]);
  },
);
console.log(
  "Fulfillment recovery, labels, procurement receipts and redacted evidence passed",
);
