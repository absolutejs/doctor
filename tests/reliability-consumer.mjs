import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--reliability",
  { "@absolutejs/reliability": process.env.RELIABILITY_SPEC ?? "0.2.0" },
  ({ check }) => {
    const prefix = `import {createMemoryWebhookInboxStore as inbox,createMemoryIdempotentOperationStore,createPostgresTransactionRunner,drainWebhookInbox,operationId} from "@absolutejs/reliability";
const store=inbox();const ops=createMemoryIdempotentOperationStore();`;
    const broken =
      prefix +
      `
createPostgresTransactionRunner({query(){}});
operationId({key:"PRIVATE_MARKER"});
ops.begin({scope:{namespace:"send",key:"x"},fingerprint:"",leaseMs:0});
store.complete("PRIVATE_MARKER","token");
store.accept({eventId:"a",provider:"",streamId:"s",occurredAt:1,payload:{}});
store.resolve({eventId:"a",provider:"p",streamId:"s"},{decision:"replay",reason:"",actor:"ops",reviewId:"r"});
drainWebhookInbox({store,limit:0,handler:false});
`;
    const rows = check(broken, ["--reliability"], 1);
    assert.equal(
      rows.filter((c) => c.status === "fail").length,
      7,
      JSON.stringify(rows),
    );
    assert(rows.some((c) => c.detail.includes("full webhook identity")));
    const valid = check(
      prefix +
        `createPostgresTransactionRunner({connect(){}});ops.begin({scope:{namespace:"send",key:"k"},fingerprint:"p",leaseMs:1000});store.enqueue({eventId:"e",provider:"p",streamId:"s",payload:{},occurredAt:1});drainWebhookInbox({store,handler:()=>{}});operationId(dynamic)`,
    );
    assert.equal(
      valid.filter((c) => c.detail.includes("Static Reliability")).length,
      4,
      JSON.stringify(valid),
    );
    assert(
      valid.some((c) => c.status === "skip" && c.detail.includes("Dynamic")),
    );
    assert(
      !check(broken, ["--reliability", "--metadata-only"]).some((c) =>
        c.detail.includes("full webhook identity"),
      ),
    );
    assert(
      !check("const store=other();store.complete('id','token')").some(
        (c) => c.status === "fail",
      ),
    );
    console.log("Reliability consumer passed");
  },
);
