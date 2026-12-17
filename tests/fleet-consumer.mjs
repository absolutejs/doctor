import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--queue",
  {
    "@absolutejs/queue": "0.10.10",
    "@absolutejs/compute": "0.12.2",
    elysia: "2.0.0-rc.1",
    typebox: "^1.4.8",
  },
  ({ root, check, run }) => {
    const write = (name, data) => writeFileSync(join(root, name), data);
    write(
      "task.mjs",
      `import {defineTask} from '@absolutejs/compute';
 export default defineTask(import.meta.url,async n=>n*2);`,
    );
    write(
      "member.mjs",
      `import {createPool,bindTask} from '@absolutejs/compute';
 import {createInMemoryJobStore,createJobRegistry,createQueueWorker,defineJobs} from '@absolutejs/queue';
 import {workerMember,workerFleet,trackJobRecovery} from '@absolutejs/doctor/workers';
 import {Type} from 'typebox';
 import task from './task.mjs';
 const slot=Number(process.argv[2]);
 const pool=createPool({maxWorkers:1});
 const jobs=defineJobs({PRIVATE_MARKER:Type.Number()});
 const store=createInMemoryJobStore(jobs);
 let reject=true;
 const handler=bindTask(pool,task).handler(async result=>{if(result===42&&reject)throw Error("PRIVATE_MARKER")});
 const registry=createJobRegistry(jobs).on("PRIVATE_MARKER",handler);
 const options={registry,store,backoff:()=>0};
 const first=createQueueWorker(options),second=createQueueWorker(options);
 const id=await store.enqueue({kind:"PRIVATE_MARKER",payload:21});
 const read=trackJobRecovery(store,id);
 const other=await store.enqueue({kind:"PRIVATE_MARKER",payload:1});
 try{
 await first.runOnce();
 const pending=await read();
 const unrelated=await trackJobRecovery(store,other)();
 reject=false;
 await second.runOnce();
 const recovered=await trackJobRecovery(store,id)();
 second.start();
 const queue=workerMember(slot,second);
 const compute=workerMember(slot,pool);
 const pools=Array.from({length:16},()=>createPool({maxWorkers:1}));
 const large=workerFleet("@absolutejs/compute",16,pools.map((p,i)=>workerMember(i+1,p)));
 await Promise.all(pools.map(p=>p.close()));
 console.log(JSON.stringify({queue,compute,pending,unrelated,recovered,large}));
 }finally{await second.stop();await pool.close()}`,
    );
    const capture = (slot) => {
      const text = run(root, ["run", "member.mjs", String(slot)]);
      assert(!text.includes("PRIVATE_MARKER"));
      return JSON.parse(text);
    };
    const a = capture(1),
      b = capture(2);
    function verify(report, status, pattern) {
      write("report.json", JSON.stringify(report));
      const flag =
        report.package === "@absolutejs/queue" ? "--queue" : "--compute";
      const checks = check(
        "",
        [flag, "--evidence", "report.json"],
        status === "fail" ? 1 : 0,
      );
      const result = checks.find((c) =>
        c.id.endsWith("/evidence/" + report.kind),
      );
      assert.equal(result?.status, status, JSON.stringify(result));
      assert.match(result.detail, pattern);
    }
    verify(a.pending, "fail", /pending/);
    verify(a.unrelated, "fail", /without evidence/);
    verify(a.recovered, "ok", /recorded failed attempt/);
    assert(JSON.stringify(a.large).length > 4096);
    verify(a.large, "ok", /16.16 available/);
    for (const key of ["queue", "compute"]) {
      const fleet = {
        ...a.large,
        package: a[key].report.package,
        observedAt: Date.now(),
        expected: 2,
        members: [a[key], b[key]],
      };
      verify(fleet, "ok", /2.2 available/);
      verify({ ...fleet, members: [a[key]] }, "fail", /Missing slots 2/);
      verify({ ...fleet, members: [a[key], a[key]] }, "fail", /Duplicate/);
    }
  },
);
console.log("Cross-process fleet and cross-worker Compute retry passed");
