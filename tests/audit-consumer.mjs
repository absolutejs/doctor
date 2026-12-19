import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--audit",
  { "@absolutejs/audit": process.env.AUDIT_SPEC ?? "0.3.0" },
  ({ root, check, run }) => {
    const prefix = `import {createAudit as audit, memorySink as memory,consoleSink,bestEffort,withIntegrity,createPostgresTransactionRunner,createAuditOutbox,auditSinkDelivery} from "@absolutejs/audit";`;
    const bad =
      prefix +
      `
audit({sinks:[]});
audit({sinks:[memory]});
audit({sinks:[{append:1}]});
audit({sinks:[custom],maxPending:0});
audit({sinks:[custom],onError:3});
memory({max:-1});
consoleSink({stream:"PRIVATE_MARKER"});
consoleSink({stringify:false});
withIntegrity(custom,{seedScanLimit:-1});
bestEffort({});
createAuditOutbox({});
const outbox=createAuditOutbox(runtime);outbox.runOnce({tenant:'',destination:'db',limit:101,deliver:3});
createPostgresTransactionRunner({connect:0});
auditSinkDelivery({append(){},bestEffort:true});`;
    const rows = check(bad, ["--audit"], 1);
    assert.equal(
      rows.filter((r) => r.status === "fail").length,
      14,
      JSON.stringify(rows),
    );
    assert(
      !check(bad, ["--audit", "--metadata-only"]).some((r) =>
        r.detail.includes("maxPending"),
      ),
    );
    const good = check(
      prefix +
        `
const sink=memory({max:10});
audit({sinks:[sink,consoleSink()],maxPending:2});
audit({sinks:[{append:async()=>{}}]});
audit(options);`,
    );
    assert.equal(
      good.filter((r) => r.detail.includes("Static Audit")).length,
      4,
      JSON.stringify(good),
    );
    assert(
      good.some(
        (r) => r.status === "skip" && r.detail.includes("Dynamic Audit"),
      ),
    );
    check("function createAudit(){};createAudit({sinks:[]})");
    run(root, [
      "-e",
      prefix +
        `
const sink=memory();const a=audit({sinks:[sink,{append(){throw Error()}}],onError:()=>{}});
const error=await a.append({kind:"test"}).catch(e=>e);
if(error?.outcomes?.[0]?.status!=="accepted"||error?.outcomes?.[1]?.status!=="uncertain"||sink.list().length!==1)throw Error()
if((await a.close().catch(e=>e))?.reason!=="drain")throw Error()
`,
    ]);
    console.log("Audit provider and installed outcomes passed");
  },
);
