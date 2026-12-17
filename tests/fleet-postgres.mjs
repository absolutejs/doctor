// Opt-in Docker test. Never connects to an application database.
import assert from "node:assert/strict";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--queue",
  {
    "@absolutejs/queue": "0.10.10",
    "@absolutejs/queue-postgres": "0.2.1",
    "drizzle-orm": "1.0.0-rc.6",
    postgres: "3.4.9",
    elysia: "2.0.0-rc.1",
    typebox: "^1.4.8",
  },
  ({ root, run, check }) => {
    const password = crypto.randomUUID();
    const docker = (...args) => {
      const result = Bun.spawnSync(["docker", ...args], {
        env: { ...process.env, POSTGRES_PASSWORD: password },
      });
      assert.equal(result.exitCode, 0, result.stderr.toString().slice(-300));
      return result.stdout.toString().trim();
    };
    const cid = docker(
      "run",
      "--rm",
      "-d",
      "--memory=320m",
      "--cpus=0.75",
      "--pids-limit=90",
      "-p",
      "127.0.0.1::5432",
      "-e",
      "POSTGRES_PASSWORD",
      "--tmpfs",
      "/var/lib/postgresql/data:rw,size=150m",
      "postgres:17-alpine",
    );
    try {
      const port = docker("port", cid, "5432/tcp").split(":")[1];
      const env = {
        ...process.env,
        TEST_PG:
          "postgres://postgres:" +
          password +
          "@127.0.0.1:" +
          port +
          "/postgres",
      };
      for (let i = 0; i < 30; i++) {
        try {
          docker(
            "exec",
            cid,
            "pg_isready",
            "-h",
            "127.0.0.1",
            "-U",
            "postgres",
          );
          break;
        } catch {
          Bun.sleepSync(500);
        }
      }
      docker(
        "exec",
        cid,
        "psql",
        "-U",
        "postgres",
        "-c",
        `CREATE TABLE queue_jobs (
 id varchar(255) PRIMARY KEY,kind text NOT NULL,payload jsonb NOT NULL,status text NOT NULL DEFAULT 'pending',
 run_at bigint NOT NULL,attempts integer NOT NULL DEFAULT 0,max_attempts integer NOT NULL,idempotency_key text,
 claim_token text,locked_at bigint,locked_by text,last_error text,created_at bigint NOT NULL,updated_at bigint NOT NULL);
 CREATE UNIQUE INDEX queue_jobs_idempotency_active_idx ON queue_jobs(idempotency_key) WHERE status IN ('pending','claimed');`,
      );
      writeFileSync(
        join(root, "retry.mjs"),
        `import postgres from "postgres";
 import {defineJobs,createJobRegistry,createQueueWorker} from "@absolutejs/queue";
 import {Type} from "typebox";
 import {createPostgresJobStore} from "@absolutejs/queue-postgres/postgres";
 import {trackJobRecovery} from "@absolutejs/doctor/workers";
 const jobs=defineJobs({job:Type.String()});
 const client=postgres(process.env.TEST_PG,{max:1});
 const store=createPostgresJobStore({jobs,client});
 const first=!process.argv[2];
 const registry=createJobRegistry(jobs).on("job",()=>{if(first)throw Error("PRIVATE_MARKER")});
 const worker=createQueueWorker({registry,store,backoff:()=>0,requireClaimFencing:true});
 try{
 const id=process.argv[2]??await store.enqueue({kind:"job",payload:"PRIVATE_MARKER"});
 await worker.runOnce();
 const report=await trackJobRecovery(store,id)();
 await Bun.write("job.json",JSON.stringify(report));
 console.log(id);
 }finally{await client.end()}`,
      );
      const id = run(root, ["run", "retry.mjs"], 0, env).trim();
      assert.match(id, /^[0-9a-f-]{36}$/);
      const verify = (exit) =>
        check("", ["--queue", "--evidence", "job.json"], exit).find((c) =>
          c.id.endsWith("/job-recovery"),
        );
      assert.match(verify(1).detail, /pending/);
      assert.equal(run(root, ["run", "retry.mjs", id], 0, env).trim(), id);
      assert.equal(verify(0).status, "ok");
      console.log("Postgres retry verified across two independent processes");
    } finally {
      docker("stop", "-t", "2", cid);
    }
  },
);
