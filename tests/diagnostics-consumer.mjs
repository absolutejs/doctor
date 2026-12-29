import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  { "@absolutejs/diagnostics": process.env.DIAGNOSTICS_SPEC ?? "0.7.3" },
  ({ root, run }) =>
    run(root, [
      "-e",
      `
import assert from "node:assert/strict";
import {createBrowserDiagnostics} from "@absolutejs/diagnostics/browser";
import {createSupportModeController} from "@absolutejs/diagnostics/ui";
import {createDiagnosticRunLifecycle,createDiagnosticResourceBudget} from "@absolutejs/diagnostics/run";
import {createWorkerDiagnosticReceiver,createWorkerDiagnosticReporter} from "@absolutejs/diagnostics/worker";
assert.throws(()=>createBrowserDiagnostics({project:"app",maxConsoleEntries:-1}),/maxConsoleEntries/);
const diagnostics=createBrowserDiagnostics({project:"app",maxNetworkEntries:0});
const source=Promise.withResolvers(),ready=Promise.withResolvers();
let submissions=0;
const controller=createSupportModeController({diagnostics,maxDurationMs:0,context:()=>{ready.resolve();return source.promise},submit:async()=>{submissions++}});
controller.start("first");
const first=controller.send();
await ready.promise;
controller.discard();
controller.start("second");
source.resolve({password:"PRIVATE_MARKER"});
await assert.rejects(first,/discarded/);
assert.equal(submissions,0);
assert.equal(controller.snapshot().phase,"recording");
controller.mark("token=PRIVATE_MARKER");
const bundle=await controller.stop();
assert(!JSON.stringify(bundle).includes("PRIVATE_MARKER"));
await controller.send();
assert.equal(submissions,1);
controller.discard();
const pending=Promise.withResolvers();
const delayed=createSupportModeController({diagnostics,submit:()=>pending.promise});
delayed.start("delayed");
await delayed.stop();
const sending=delayed.send();
delayed.discard();
pending.resolve();
await sending;
assert.equal(delayed.snapshot().phase,"idle");
const seen=[];
const receiver=createWorkerDiagnosticReceiver({jobId:"fixture",onRecord:record=>seen.push(record.event)});
const reporter=createWorkerDiagnosticReporter({jobId:"fixture",maxMessages:2,terminalReserveBytes:512,send:frame=>receiver.receive(frame)});
assert(reporter.emit("begin",{}));
assert(!reporter.emit("extra",{}));
assert(reporter.emitTerminal("done",{}));
assert.deepEqual(seen,["begin","done"]);
let now=0;
const budget=createDiagnosticResourceBudget({maxElapsedMs:5,now:()=>now});
now=6;
assert(budget.observe().exhausted);
const job=createDiagnosticRunLifecycle();
job.finish("completed",{sourceUnchanged:true});
assert.equal(job.exited(1).status,"interrupted");
`,
    ]),
);
console.log(
  "Diagnostics discard, redaction, worker reserve and run evidence passed",
);
