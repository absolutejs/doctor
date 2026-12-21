import { expect, test } from "bun:test";
import { observations } from "../src/observability.js";
import { visitCalls } from "../src/source.js";
function scan(expr: string, version = "0.4.0", prod = true) {
  const results: Record<string, string> = {};
  const scanner = observations(prod, new Set());
  visitCalls(
    "test.ts",
    'import {createPolicy,createAutoscaler as make,createMemoryFleetStore,ratioSignal} from "@absolutejs/autoscaler";import {createSqliteFleetStore as sqlite} from "@absolutejs/autoscaler/sqlite";' +
      expr,
    (call) => {
      const result = scanner.inspect(
        call,
        { file: "test.ts", path: "test.ts", line: 1, id: "1", label: "test" },
        "@absolutejs/autoscaler",
        version,
      );
      if (result) {
        expect(JSON.stringify(result)).not.toContain("PRIVATE_MARKER");
        results[call.name] = result.status;
      }
    },
  );
  return results;
}
const policy = "{min:0,max:5,scaleUp:{threshold:1},scaleDown:{threshold:0}}";
const signal =
  '{name:"PRIVATE_MARKER",read:()=>({score:1,observedAt:Date.now()})}';
const valid =
  'make({fleetId:"PRIVATE_MARKER",maxSignalAgeMs:100,store:sqlite(db),policy:' +
  policy +
  ",signals:[" +
  signal +
  "],actuator:{list:()=>[],spawn:()=>instance,drain:()=>{},terminate:()=>{}}})";
test("static fleet settings and production stores", () => {
  expect(scan(valid)).toEqual({
    createAutoscaler: "ok",
    createSqliteFleetStore: "skip",
  });
  expect(scan("make({})", "0.3.0").createAutoscaler).toBe("warn");
  expect(scan("make(config)").createAutoscaler).toBe("skip");
  expect(scan("createMemoryFleetStore()").createMemoryFleetStore).toBe("warn");
  expect(
    scan("createMemoryFleetStore()", "0.4.0", false).createMemoryFleetStore,
  ).toBe("ok");
  expect(scan(valid.replace(signal, "")).createAutoscaler).toBe("warn");
  expect(scan("sqlite()").createSqliteFleetStore).toBe("fail");
});
test("visible invalid options and duplicate signal names", () => {
  for (const input of [
    "make({})",
    valid.replace("store:sqlite(db),", ""),
    valid.replace("100", "0"),
    valid.replace("max:5", "max:-1"),
    valid.replace("100", "100,readTimeoutMs:0"),
    valid.replace(signal, signal + "," + signal),
    valid.replace(signal, '{name:"cpu"}'),
    valid.replace("100", "100,combine:()=>1"),
    valid
      .replace("100", '100,combine:"avg"')
      .replace("read:", "weight:0,read:"),
  ]) {
    expect(scan(input).createAutoscaler).toBe("fail");
  }
});
test("policy and ratio factories", () => {
  expect(scan('ratioSignal("cpu",2,()=>sample)').ratioSignal).toBe("ok");
  expect(scan('ratioSignal("cpu",0,()=>sample)').ratioSignal).toBe("fail");
  expect(scan("createPolicy(" + policy + ")").createPolicy).toBe("ok");
  expect(
    scan("createPolicy(" + policy.replace("threshold:1", "threshold:0") + ")")
      .createPolicy,
  ).toBe("fail");
});
test("legacy readings and duplicate factory names fail without invoking callbacks", () => {
  const ratio =
    'ratioSignal("PRIVATE_MARKER",2,async()=>({value:1,observedAt:Date.now()}))';
  expect(scan(valid.replace(signal, ratio)).createAutoscaler).toBe("ok");
  expect(
    scan(valid.replace(signal, ratio + "," + signal)).createAutoscaler,
  ).toBe("fail");
  expect(
    scan(valid.replace(",observedAt:Date.now()", "")).createAutoscaler,
  ).toBe("fail");
  expect(scan('ratioSignal("cpu",1,()=>2)').ratioSignal).toBe("fail");
  expect(scan('ratioSignal("cpu",1,async()=>({value:1}))').ratioSignal).toBe(
    "fail",
  );
  expect(scan('ratioSignal("cpu",1,async()=>monitor.read())').ratioSignal).toBe(
    "ok",
  );
});
