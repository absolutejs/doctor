import { withConsumer } from "./consumer.mjs";
const versions = {
  audit: "0.3.0",
  "audit-postgres": "0.4.0",
  "audit-s3": "0.2.0",
  "audit-elysia": "0.3.4",
  dispatch: "0.10.2",
  reliability: "0.2.1",
  health: "0.7.0",
};
const packages = Object.fromEntries(
  Object.entries(versions).map(([name, version]) => [
    "@absolutejs/" + name,
    process.env.AUDIT_PACK_DIR && name !== "health"
      ? "file:" + process.env.AUDIT_PACK_DIR + "/" + name + ".tgz"
      : version,
  ]),
);
withConsumer(
  "--audit",
  {
    ...packages,
    pg: "8.16.3",
    postgres: "3.4.9",
    "drizzle-orm": "1.0.0-rc.6",
    elysia: "2.0.0-rc.0",
  },
  ({ root, run }) => {
    run(root, [
      "-e",
      `
import assert from "node:assert/strict";
import {createAudit,createAuditOutbox,createPostgresTransactionRunner,AUDIT_OUTBOX_POSTGRES_SCHEMA,auditSinkDelivery,memorySink} from "@absolutejs/audit";
import {auditElysia} from "@absolutejs/audit-elysia";
import {createPostgresAuditSink} from "@absolutejs/audit-postgres";
import {s3AuditDelivery} from "@absolutejs/audit-s3";
import {createDispatcher,memoryEmailAdapter} from "@absolutejs/dispatch";
import {createHealthChecker} from "@absolutejs/health";
import {createDispatchHealthChecks} from "@absolutejs/dispatch/health";
import {Elysia} from "elysia";
import postgres from "postgres";
import {Pool} from "pg";
assert(createHealthChecker({checks:createDispatchHealthChecks()}).names().includes("dispatch_audit"));
const memory=memorySink(),audit=createAudit({sinks:[memory]});
const app=new Elysia().use(auditElysia({audit})).get("/",()=>"ok");
await (await app.handle(new Request("http://localhost/"))).text();
await createDispatcher({email:memoryEmailAdapter(),audit}).email({to:"test@example.invalid",subject:"audit",text:"fixture"});
for(let i=0;i<50&&memory.list().length<2;i++)await Bun.sleep(5);
await audit.close();
assert.deepEqual(memory.list().map(e=>e.kind).sort(),["dispatch.email.sent","http.request.ok"]);
const url=process.env.AUDIT_PG_TEST_URL;
if(url){
const schema="doctor_audit_"+crypto.randomUUID().replaceAll("-","");
const pool=new Pool({connectionString:url,options:"-c search_path="+schema});
const sql=postgres(url,{connection:{search_path:schema}});
try{
 await pool.query("CREATE SCHEMA "+schema);
 await pool.query(AUDIT_OUTBOX_POSTGRES_SCHEMA);
 const outbox=createAuditOutbox(createPostgresTransactionRunner(pool));
 const intent={eventId:"sample",tenant:"org",event:{kind:"op",at:1}};
 await outbox.transaction(async(tx,stage)=>{
 await tx.query("CREATE TABLE fixture(id integer)");
 for(const destination of ["pg","s3"])stage({...intent,destination});
 });
 const store=createPostgresAuditSink({sql});
 const worker={tenant:"org",destination:"pg",deliver:auditSinkDelivery(store)};
 assert.equal((await outbox.runOnce(worker)).confirmed,1);
 const archive={tenant:"org",destination:"s3"};
 let first;
 const deliver=s3AuditDelivery(async(key,body)=>{
 if(!first){first=[key,body];throw Error("uncertain")}
 assert.deepEqual([key,body],first);
 });
 assert.equal((await outbox.runOnce({...archive,deliver})).unconfirmed,1);
 const [row]=await outbox.reviews(archive);
 await outbox.resolve(row,{actor:"tester",reason:"simulated absence",reviewId:row.reviewId,decision:"replay"});
 assert.equal((await outbox.runOnce({...archive,deliver})).confirmed,1);
 assert.equal((await outbox.runOnce(worker)).claimed,0);
 assert.equal((await store.list()).length,1);
}finally{
 await sql.end();
 await pool.query("DROP SCHEMA IF EXISTS "+schema+" CASCADE");
 await pool.end();
}
}
`,
    ]);
    console.log(
      "Installed Audit, Elysia, Dispatch, Health and adapters passed",
      process.env.AUDIT_PG_TEST_URL
        ? "with PostgreSQL and simulated PUT"
        : "without database",
    );
  },
);
