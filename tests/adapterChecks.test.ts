import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectAdapter } from "../src/adapterChecks.js";
import { inspectLinked } from "../src/linked.js";

function scan(
  name: string,
  api: string,
  args: string,
  production = true,
  version = "0.0.4",
) {
  const from = "@absolutejs/" + name,
    pkg = from.split("/").slice(0, 2).join("/");
  const results: ReturnType<typeof inspectAdapter>[] = [];
  visitCalls(
    "app.ts",
    `import {${api} as use} from "${from}";use(${args})`,
    (call) => {
      const loc = {
        file: "app.ts",
        path: "app.ts",
        line: 1,
        id: "1",
        label: "app",
      };
      const result =
        inspectAdapter(call, loc, pkg, production, version) ??
        inspectLinked(call, loc, pkg, production, "0.1.0");
      if (result) results.push(result);
    },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!.status;
}

test("SQL adapters distinguish a tag, a query callback, a wrapped database and a positional database", () => {
  for (const [pkg, api] of [
    ["audit-postgres", "createPostgresAuditSink"],
    ["errors-postgres", "createPostgresIssueStore"],
    ["vulnerabilities-postgres", "createPostgresVulnerabilityStore"],
  ] as const) {
    expect(scan(pkg, api, "{sql:client}")).toBe("skip");
    expect(scan(pkg, api, "{sql:'PRIVATE_MARKER'}")).toBe("fail");
  }
  expect(
    scan(
      "audit-postgres",
      "createPostgresAuditSink",
      "{sql:client,table:'bad.table'}",
    ),
  ).toBe("fail");
  for (const [pkg, api] of [
    ["audit-postgres", "createDrizzleAuditSink"],
    ["errors-postgres", "createDrizzleIssueStore"],
  ] as const) {
    expect(scan(pkg, api, "{db:connection}")).toBe("skip");
    expect(scan(pkg, api, "{}")).toBe("fail");
  }
  expect(
    scan(
      "vulnerabilities-postgres",
      "createDrizzleVulnerabilityStore",
      "database",
    ),
  ).toBe("skip");
  expect(
    scan("vulnerabilities-postgres", "createDrizzleVulnerabilityStore", "null"),
  ).toBe("fail");
  for (const api of [
    "createPostgresCRMTokenStore",
    "createPostgresCRMLocalEntityStore",
    "createPostgresCRMSyncQueue",
  ]) {
    expect(scan("crm", api, "{query(){}}")).toBe("ok");
    expect(scan("crm", api, "{query:1}")).toBe("fail");
  }
});
test("queue clients and explicit connection options", () => {
  for (const [sub, api, key] of [
    ["neon", "createNeonJobStore", "pool"],
    ["postgres", "createPostgresJobStore", "client"],
  ] as const) {
    const check = (arg: string) => scan("queue-postgres/" + sub, api, arg);
    expect(check("{jobs:jobs," + key + ":db}")).toBe("skip");
    expect(check("{jobs:jobs,connectionString:'PRIVATE_MARKER'}")).toBe("skip");
    expect(check("{connectionString:'PRIVATE_MARKER'}")).toBe("fail");
    expect(check("{jobs:jobs}")).toBe("fail");
  }
});
test("production-only guidance, dynamic options and scoped e-signature inputs", () => {
  expect(scan("rules", "createMemoryRuleStore", "[]", false)).toBe("ok");
  expect(scan("rules", "createMemoryRuleStore", "[]")).toBe("warn");
  expect(scan("onchain-base", "baseAdapter", "{}")).toBe("warn");
  expect(scan("onchain-base", "baseAdapter", "{}", true, "0.0.5")).toBe("ok");
  expect(
    scan("audit-s3", "createS3AuditSink", "{put(){},flushIntervalMs:0}"),
  ).toBe("ok");
  expect(
    scan("audit-s3", "createS3AuditSink", "{put(){},maxBatchSize:0}"),
  ).toBe("fail");
  expect(scan("audit-s3", "createS3AuditSink", "{...config}")).toBe("skip");
  expect(
    scan(
      "esign",
      "linkedESignProvider",
      "resolver,{ownerRef:'o',provider:'p'},factory",
    ),
  ).toBe("skip");
  expect(
    scan(
      "esign",
      "linkedESignProvider",
      "resolver,{ownerRef:'PRIVATE_MARKER'},false",
    ),
  ).toBe("fail");
});
