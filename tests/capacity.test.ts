import { test, expect } from "bun:test";
import { observations } from "../src/observability.js";
import { visitCalls } from "../src/source.js";
function scan(expr: string, version?: string) {
  const checks: Record<string, string> = {};
  const scanner = observations(true, new Set());
  visitCalls(
    "test.ts",
    'import {createRuntime,createMemoryRuntimeJournal,createSqliteRuntimeJournal,execCheckpointDriver} from "@absolutejs/runtime";import {createRouter as router} from "@absolutejs/router";import {createBunGateway} from "@absolutejs/router/bun";' +
      expr,
    (c) => {
      const rt = c.from === "@absolutejs/runtime";
      const result = scanner.inspect(
        c,
        { file: "test.ts", path: "test.ts", line: 1, id: "1", label: "test" },
        rt ? c.from : "@absolutejs/router",
        version ?? (rt ? "0.9.0" : "0.12.0"),
      );
      if (result) {
        expect(JSON.stringify(result)).not.toContain("PRIVATE_MARKER");
        checks[c.name] = result.status;
      }
    },
  );
  return checks;
}
test("supervisor settings and recovery", () => {
  const opts =
    'createRuntime({source:{kind:"directory",root:"PRIVATE_MARKER"},journal:createMemoryRuntimeJournal(),maxConcurrent:2})';
  expect(scan(opts)).toEqual({
    createMemoryRuntimeJournal: "warn",
    createRuntime: "ok",
  });
  for (const bad of [
    "createRuntime({})",
    opts.replace(":2", ":0"),
    opts.replace(":2", ":2,approveEviction:true"),
    opts.replace(":2", ":2,backoff:{maxMs:100}"),
    opts.replace(":2", ":2,checkpoint:{driver:{}}"),
  ])
    expect(scan(bad).createRuntime).toBe("fail");
  expect(scan("createRuntime({})", "0.8.1").createRuntime).toBe("warn");
  expect(scan("createRuntime(config)").createRuntime).toBe("skip");
  expect(
    scan('createSqliteRuntimeJournal(db,"")').createSqliteRuntimeJournal,
  ).toBe("fail");
  expect(
    scan(
      'execCheckpointDriver({imageDir:"PRIVATE_MARKER",checkpointCommand:["dump"],restoreCommand:["restore"]})',
    ).execCheckpointDriver,
  ).toBe("fail");
});
test("gateway admission, shard uniqueness and limits", () => {
  const shard = '{id:"PRIVATE_MARKER",url:"local"}';
  expect(scan("router({shards:[" + shard + "]})").createRouter).toBe("ok");
  for (const settings of [
    "maxTenants:0",
    "perTenantConnectionCap:-1",
    "perTenantRateLimit:{tokens:-1,refillPerSecond:1}",
    "perRouteRateLimits:{chat:{tokens:1,refillPerSecond:-1}}",
  ])
    expect(scan("router({shards:[]," + settings + "})").createRouter).toBe(
      "fail",
    );
  expect(
    scan("router({shards:[" + shard + "," + shard + "]})").createRouter,
  ).toBe("fail");
  expect(scan("router({})", "0.11.4").createRouter).toBe("warn");
  expect(
    scan("createBunGateway({router:{route(){},acquire(){}},resolve(){}})")
      .createBunGateway,
  ).toBe("fail");
  expect(
    scan("createBunGateway({router:router({shards:[]}),resolve:()=>null})")
      .createBunGateway,
  ).toBe("ok");
});
