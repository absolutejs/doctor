import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--metering",
  {
    "bun-types": "1.3.14",
    "@absolutejs/metering": process.env.METERING_SPEC ?? "0.10.0",
  },
  ({ check, run, root }) => {
    const setup = `import {Database} from "bun:sqlite";import {createMeter,createSqliteMeterLedger} from "@absolutejs/metering";
const m=createMeter({ledger:createSqliteMeterLedger(new Database("ledger.db"))});
const event={type:"handler",source:"host",tenant:"team",eventId:"id",cpuMs:1,durationMs:1,ok:true,at:1};`;
    const flags = ["--metering", "--production"];
    assert(
      check(setup, flags).some(
        (c) => c.source?.api === "createMeter" && c.status === "ok",
      ),
    );
    assert(
      check(
        setup +
          'import {createWorkloadMeterReporter} from "@absolutejs/metering/reporter";createWorkloadMeterReporter({token:"PRIVATE_MARKER"})',
        flags,
        1,
      ).some(
        (c) =>
          c.source?.api === "createWorkloadMeterReporter" &&
          c.status === "fail",
      ),
    );
    run(root, [
      "-e",
      setup +
        'await m.record(event);await m.seal("team",{start:0,end:2});await m.dispose()',
    ]);
    run(root, [
      "-e",
      setup +
        `import assert from "node:assert/strict";
assert.equal((await m.record(event)).status,"duplicate");
assert.equal((await m.record({...event,eventId:"late"})).issue,"late");
assert.equal((await m.seal("team",{start:0,end:2})).usage.requests,1);
await m.dispose()`,
    ]);
    console.log(
      "Installed Metering restart, sealed usage and Doctor checks passed",
    );
  },
);
