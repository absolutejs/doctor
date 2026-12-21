import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--metrics",
  { "@absolutejs/metrics": process.env.METRICS_SPEC ?? "0.8.1" },
  ({ check, run, root }) => {
    const scan = (options, exit = 0) => {
      const source =
        'import {createIsolatedCollector as isolated} from "@absolutejs/metrics/isolated";isolated({module:"file:///PRIVATE_MARKER.mjs",' +
        options +
        "});";
      const finding = check(source, ["--metrics", "--production"], exit).find(
        (c) => c.source?.api === "createIsolatedCollector",
      );
      assert(finding);
      return finding.status;
    };
    assert.equal(scan('parent:"/sys/fs/cgroup/service"'), "ok");
    assert.equal(scan("parent:config.parent"), "skip");
    for (const mode of ["trusted-thread", "trusted-process"])
      assert.equal(scan('isolation:"' + mode + '"'), "warn");
    for (const options of [
      "",
      'isolation:"other"',
      'parent:"relative"',
      'parent:"/ok",maxReplyBytes:67108865',
      'parent:"/ok",timeoutMs:0',
      'parent:"/ok",module:"https://example.invalid"',
      'isolation:"trusted-thread",memoryMiB:64',
    ])
      assert.equal(scan(options, 1), "fail");
    run(root, [
      "-e",
      `
 import {createIsolatedCollector} from '@absolutejs/metrics/isolated';
 import {createMetricsRegistry} from '@absolutejs/metrics';
 await Bun.write('collector.mjs','export default {url:import.meta.url,execute:()=>[{name:"worker_ok",value:1,type:"gauge"}]}');
 const source=createIsolatedCollector({isolation:"trusted-process",module:new URL("file://"+process.cwd()+"/collector.mjs")});
 try{const registry=createMetricsRegistry();registry.register("worker",source);if(!(await registry.render()).includes("worker_ok 1"))throw Error()}finally{await source.close()}
`,
    ]);
    console.log(
      "Verified isolated collector wiring, redaction and installed worker",
    );
  },
);
