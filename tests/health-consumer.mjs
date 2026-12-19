import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--health",
  { "@absolutejs/health": process.env.HEALTH_SPEC ?? "0.7.0" },
  ({ check }) => {
    const prefix =
      'import {createHealthChecker as create, healthPlugin, freshnessCheck, thresholdCheck, probeCheck,withStartupGrace} from "@absolutejs/health";';
    const broken =
      prefix +
      `
create({checks:[{name:'PRIVATE_MARKER',check:()=>{}},{name:'PRIVATE_MARKER',check:()=>{}}]});
create({defaultTimeoutMs:0});
create({checks:[{name:'broken',check:42}]});
create({checks:[{name:'broken',check:()=>{},timeoutMs:2147483648}]});
create({checks:false});
healthPlugin({checker:create(),describePath:'/healthz'});
healthPlugin({checker:create(),readinessPath:'/healthz'});
freshnessCheck('a',read,{warnAfterMs:10,failAfterMs:2});
thresholdCheck('b',read,{direction:'below',warn:1,fail:2});
probeCheck('c',read,{kind:'typo'});
withStartupGrace(probe,{graceMs:'forever'});
`;
    const composed = check(
      prefix +
        `create({checks:[probeCheck("db", read)]});create({checks:[{name:"db",check(){return {status:"pass"}}}]});`,
    );
    assert(
      composed.some((c) => c.status === "skip" && c.detail.includes("Dynamic")),
      JSON.stringify(composed),
    );
    const rows = check(broken, ["--health"], 1);
    const bad = rows.filter((c) => c.status === "fail");
    assert.equal(bad.length, 11, JSON.stringify(rows));
    assert(bad.some((c) => c.detail.includes("unique")));
    const valid = check(
      prefix +
        `const checker=create({checks:[{name:'db',check:()=>({status:'pass'})}]});healthPlugin({checker});thresholdCheck('b',read,{fail:2});create(dynamic);`,
    );
    assert(
      valid.some((c) => c.status === "skip" && c.detail.includes("Dynamic")),
      JSON.stringify(valid),
    );
    assert.equal(
      valid.filter((c) => c.detail.includes("Static Health")).length,
      3,
    );
    assert(
      !check(broken, ["--health", "--metadata-only"]).some((c) =>
        c.detail.includes("unique"),
      ),
    );
    assert(
      !check(
        "function createHealthChecker(){};createHealthChecker({defaultTimeoutMs:0})",
      ).some((c) => c.status === "fail"),
    );
    const large = check(prefix + "create({defaultTimeoutMs:100});".repeat(125));
    assert(
      large.some((c) => c.status === "warn" && c.detail.includes("incomplete")),
    );
    assert.equal(
      large.filter((c) => c.detail.includes("Static Health")).length,
      96,
    );
    console.log("Health provider checks passed");
  },
);
