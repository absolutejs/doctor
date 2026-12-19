import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--logs",
  { "@absolutejs/logs": process.env.LOGS_SPEC ?? "0.3.0" },
  ({ root, check, run }) => {
    const prefix = `import { createLogger as logger, memorySink as memory, consoleJsonSink, consolePrettySink, rotatingFileSink as file } from "@absolutejs/logs";`;
    const bad =
      prefix +
      `
logger({sinks:[]});
logger({sinks:[{write:1}]});
logger({sinks:[memory]});
logger({sinks:[custom],level:"PRIVATE_MARKER"});
logger({sinks:[custom],maxPending:0});
logger({sinks:[custom],drainMode:"silent"});
logger({sinks:[custom],onDrop:3});
logger({sinks:[custom],redact:false});
logger({sinks:customSink() ,clock:3});
memory({max:-1});
file({path:" "});
file({path:"PRIVATE_MARKER",keep:1.5});
file({path:"x",maxBytes:0});
consolePrettySink({errorThreshold:"invalid"});
consoleJsonSink({write:false});`;
    const rows = check(bad, ["--logs"], 1);
    assert.equal(
      rows.filter((r) => r.status === "fail").length,
      15,
      JSON.stringify(rows),
    );
    assert(
      !check(bad, ["--logs", "--metadata-only"]).some((r) =>
        r.detail.includes("maxPending"),
      ),
    );
    const good = check(
      prefix +
        `
const sink=memory({max:5});
logger({sinks:[sink,consoleJsonSink(),consolePrettySink(),file({path:"app.log",maxBytes:1})],level:"warn",maxPending:10});
logger({sinks:[{write:()=>{},close:async()=>{}}],drainMode:"best-effort"});
logger(config);`,
    );
    assert.equal(
      good.filter((r) => r.detail.includes("Static Logs")).length,
      6,
      JSON.stringify(good),
    );
    assert(
      good.some(
        (r) => r.status === "skip" && r.detail.includes("Dynamic Logs"),
      ),
    );
    check("function createLogger(){};createLogger({sinks:[]})");
    run(root, [
      "-e",
      prefix +
        `
const sink=memory();const log=logger({sinks:[sink],readTraceId:async()=>"trace",maxPending:1});
log.info("kept");log.info("overflow");
const e=await log.close().catch(e=>e);
if(e?.failures?.dropped!==1||sink.inspect()[0]?.traceId!=="trace")throw Error();`,
    ]);
    console.log("Logs provider and installed drain passed");
  },
);
