import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const packed = process.env.WORKER_PACKS;
const spec = (name, v) => (packed ? "file:" + join(packed, name + ".tgz") : v);
withConsumer(
  "--queue",
  {
    "@absolutejs/queue": spec("queue", "0.10.10"),
    "@absolutejs/compute": spec("compute", "0.12.2"),
    elysia: "2.0.0-rc.1",
    typebox: "^1.4.8",
  },
  ({ root, check, run }) => {
    const write = (name, data) => writeFileSync(join(root, name), data);
    write(
      "work.mjs",
      `import {defineTask} from '@absolutejs/compute';
 export default defineTask(import.meta.url,async value=>{if(value===0)process.exit(1);return value;});`,
    );
    write(
      "capture.mjs",
      `import {createQueueWorker,createJobRegistry,createInMemoryJobStore,defineJobs,queue} from '@absolutejs/queue';
 import {createPool} from '@absolutejs/compute';
 import task from './work.mjs';
 import {Type} from 'typebox';
 const reports={};
 const jobs=defineJobs({PRIVATE_MARKER:Type.Object({})});
 const registry=createJobRegistry(jobs).on('PRIVATE_MARKER',async()=>{});
 const store=createInMemoryJobStore(jobs);
 const worker=createQueueWorker({registry,store});
 const plugin=queue({registry,store,runWorker:false}).get('/',({queue})=>queue.diagnostics());
 reports.producer=await (await plugin.handle(new Request('http://localhost/'))).json();
 await store.enqueue({kind:'PRIVATE_MARKER',payload:{}});
 await worker.runOnce();
 reports.manual=worker.diagnostics();
 worker.start();
 reports.auto=worker.diagnostics();
 worker.drain();
 reports.drain=worker.diagnostics();
 worker.resume();
 await worker.stop();
 reports.stop=worker.diagnostics();
 const pool=createPool({maxWorkers:1});
 reports.idle=pool.diagnostics();
 try{
 await pool.run(task,0).catch(()=>{});
 reports.exit=pool.diagnostics();
 await pool.run(task,1);
 reports.recovered=pool.diagnostics();
 }finally{await pool.close()}
 reports.closed=pool.diagnostics();
 console.log(JSON.stringify(reports));`,
    );
    const output = run(root, ["run", "capture.mjs"]);
    assert(!output.includes("PRIVATE_MARKER"));
    const data = JSON.parse(output);
    function verify(name, status, changes = {}, pattern) {
      const report = { ...data[name], ...changes };
      write("report.json", JSON.stringify(report));
      const flag =
        name === "manual" || data[name].kind === "queue-worker"
          ? "--queue"
          : "--compute";
      const checks = check(
        "",
        [flag, "--evidence", "report.json"],
        status === "fail" ? 1 : 0,
      );
      const found = checks.find((c) =>
        c.id.endsWith("/evidence/" + data[name].kind),
      );
      assert.equal(found?.status, status, JSON.stringify(found));
      if (pattern) assert.match(found.detail, pattern);
    }
    for (const k of ["manual", "auto", "producer", "idle"]) verify(k, "ok");
    for (const k of ["stop", "closed", "exit"]) verify(k, "fail");
    verify("drain", "warn");
    verify("recovered", "ok", {}, /completed after EXIT/);
    verify(
      "manual",
      "warn",
      { active: 1, oldestActiveMs: 60000, lostClaims: 1 },
      /lease window.*lost claims/,
    );
    verify(
      "manual",
      "warn",
      { pendingPolls: 1, oldestPollMs: 60000 },
      /Store read/,
    );
    verify("manual", "fail", { tickErrors: 1, lastTickFailed: true });
    verify("auto", "fail", { handlers: 0 });
    verify("idle", "fail", { capacity: 0, backgroundLimit: 0 });
    verify(
      "idle",
      "warn",
      { active: 1, workers: 1, ready: 1, pending: 1, oldestPendingMs: 60000 },
      /slots occupied.*Age threshold/,
    );
    verify(
      "idle",
      "ok",
      {
        capacity: 2,
        workers: 1,
        ready: 1,
        active: 1,
        pending: 1,
        backgroundPending: 1,
        reservationBlocked: true,
      },
      /reservation/,
    );
    for (const change of [
      { observedAt: 0 },
      { package: "wrong" },
      { active: 2 },
      { stallMs: -1 },
      { lastIncident: "PRIVATE_MARKER" },
      { recovered: true },
      { kind: "queue-worker" },
      { contract: 2 },
      { ready: 1 },
    ])
      verify("idle", "fail", change);
  },
);
console.log("Queue and Compute evidence passed");
