import { test, expect } from "bun:test";
import { observations } from "../src/observability.js";
import { visitCalls } from "../src/source.js";
const imports =
  'import {createMeter as meter,createSqliteMeterLedger,createPostgresMeterLedger,createDurableSink} from "@absolutejs/metering";import {createWorkloadMeterReporter as reporter} from "@absolutejs/metering/reporter";import {workloadMeterElysia} from "@absolutejs/metering/elysia";';
function scan(code: string, version = "0.10.0") {
  const result: Record<string, string> = {};
  const scanner = observations(true, new Set());
  visitCalls("test.ts", imports + code, (c) => {
    const r = scanner.inspect(
      c,
      { file: "test.ts", path: "test.ts", line: 1, id: "1", label: "test" },
      "@absolutejs/metering",
      version,
    );
    if (r) {
      expect(JSON.stringify(r)).not.toContain("PRIVATE_MARKER");
      result[c.name] = r.status;
    }
  });
  return result;
}
const ledger = "ledger:createSqliteMeterLedger(db)";
test("ledger, delivery contract and legacy API", () => {
  const d = '{id:"PRIVATE_MARKER",mode:"review",send:async()=>{}}';
  expect(
    scan("meter({" + ledger + ",destinations:[" + d + "]})").createMeter,
  ).toBe("ok");
  for (const code of [
    "{}",
    "{ledger:null}",
    "{ledger:{}}",
    "{" + ledger + ",sinks:[]}",
    "{" + ledger + ",budgets:{t:{cpuMs:-1}}}",
    "{" + ledger + ",deliveryTimeoutMs:0}",
    "{" + ledger + ",destinations:[" + d + "," + d + "]}",
    "{" + ledger + ",destinations:[{}]}",
  ])
    expect(scan("meter(" + code + ")").createMeter).toBe("fail");
  expect(scan("meter(config)").createMeter).toBe("skip");
  expect(scan("meter({})", "0.9.0").createMeter).toBe("warn");
  expect(scan("createDurableSink({})").createDurableSink).toBe("fail");
  expect(
    scan("createPostgresMeterLedger(null)").createPostgresMeterLedger,
  ).toBe("fail");
  expect(scan("workloadMeterElysia({})").workloadMeterElysia).toBe("fail");
});
test("reject ambiguous acknowledgements, unsafe endpoints and overflow", () => {
  const base =
    "reporter({" +
    ledger +
    ',tenant:"t",sourceId:"s",token:"PRIVATE_MARKER",endpoint:"https://host",durableIdempotency:true})';
  expect(scan(base).createWorkloadMeterReporter).toBe("ok");
  for (const v of [
    base.replace("https", "http"),
    base.replace("true", "false"),
    base.replace("true", "true,maxPending:5"),
    base.replace("host", "host?PRIVATE_MARKER"),
    base.replace('"s"', '""'),
  ])
    expect(scan(v).createWorkloadMeterReporter).toBe("fail");
});
test("rolling rules must be positive and unique per tenant", () => {
  const rule = '{dimension:"requests",windowMs:50,limit:1}';
  const budget = (value: string) =>
    scan("meter({" + ledger + ",rollingBudgets:{t:[" + value + "]}})")
      .createMeter;
  expect(budget(rule)).toBe("ok");
  expect(budget(rule + "," + rule)).toBe("fail");
  expect(budget(rule.replace("50", "0"))).toBe("fail");
  expect(budget(rule.replace("requests", "spawns"))).toBe("fail");
});
