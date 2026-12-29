import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--queue-postgres",
  {
    "@absolutejs/queue-postgres": process.env.QUEUE_POSTGRES_SPEC ?? "0.3.7",
    "@absolutejs/queue": "0.14.0",
    elysia: "2.0.0-rc.0",
    "@absolutejs/health": "0.7.0",
    "drizzle-orm": "1.0.0-rc.6",
    "@electric-sql/pglite": "0.3.14",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {drizzle} from "drizzle-orm/pglite";
import {defineJobs,t} from "@absolutejs/queue";
import {buildPostgresJobStore,createPostgresJobJournal,protectedJobMigration} from "@absolutejs/queue-postgres/drizzle";
const client=new PGlite();
try{
await client.exec(protectedJobMigration);
const j=createPostgresJobJournal({query:async(q,args)=>(await client.query(q,args)).rows});
assert(await j.commit("tenant","job",null,"one","mail","pending",1));
assert.equal(await j.read("other","job"),null);
assert.deepEqual(await j.scan("tenant","mail","pending",1,10),["one"]);
assert.equal(await j.commit("tenant","job","wrong","two","mail","leased",2),false);
assert(await j.commit("tenant","job","one","two","mail","leased",2,"grant",Date.now()+60000));
assert.equal(await j.read("tenant","job"),"two");
await client.exec("CREATE TABLE queue_jobs(id text PRIMARY KEY,kind text NOT NULL,payload jsonb NOT NULL,status text NOT NULL,run_at bigint,attempts integer,max_attempts integer,idempotency_key text,claim_token text,locked_at bigint,locked_by text,last_error text,created_at bigint,updated_at bigint);CREATE UNIQUE INDEX active_key ON queue_jobs(idempotency_key) WHERE status IN ('pending','claimed');");
const store=buildPostgresJobStore(drizzle({client}),defineJobs({mail:t.Object({text:t.String()})}));
const enqueue=()=>store.enqueue({idempotencyKey:"once",kind:"mail",payload:{text:"note"},runAt:1});
const id=await enqueue();
assert.equal(await enqueue(),id);
await client.exec("CREATE FUNCTION finish_job() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NOT EXISTS(SELECT FROM inserted_rows) THEN UPDATE queue_jobs SET status='done' WHERE idempotency_key='once'; END IF; RETURN NULL; END $$; CREATE TRIGGER finish_job AFTER INSERT ON queue_jobs REFERENCING NEW TABLE AS inserted_rows FOR EACH STATEMENT EXECUTE FUNCTION finish_job();");
const next=await enqueue();
assert.notEqual(next,id);
assert.equal((await store.get(next)).status,"pending");
const [job]=await store.claimDue({limit:1,now:2,workerId:"worker"});
assert.equal(job.id,next);
assert(job.claimToken);
assert(await store.cancel(next));
assert.equal((await store.get(next)).claimToken,undefined);
assert.equal(await store.completeClaim(next,job.claimToken),false);
}finally{await client.close()}
`,
    );
    run(root, ["check.mjs"]);
  },
);
console.log(
  "Queue Postgres driver-neutral journal, admission race, claim cancellation and stale receipt checks passed",
);
