import { test, expect } from "bun:test";
import {
  actionApis,
  actionMethods,
  inspectAction,
} from "../src/agentExecution.js";
import { visitCalls } from "../src/source.js";
import { cases, receivers, grant } from "./agentExecutionCases.js";
import inventory from "../docs/census-exports.json";
const loc = { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "test" };
for (const row of inventory) {
  const pkg = "@absolutejs/" + row.pkg;
  if (pkg.startsWith("@absolutejs/agent-exchange-")) continue;
  for (const [from, names] of actionApis(pkg))
    for (const api of [...names, ...actionMethods(pkg)]) {
      const [factory, method] = api.split(".");
      function scan(
        options: string,
        version = row.version,
      ): string | undefined {
        let status: string | undefined;
        visitCalls(
          "app.ts",
          `import {${factory} as make} from "${from}";` +
            (method
              ? `const client=make(${receivers[factory!] ?? "config"});client.${method}`
              : "make") +
            `(${options})`,
          (c) => {
            if (c.method !== method) return;
            const check = inspectAction(c, loc, pkg, false, version);
            expect(JSON.stringify(check) ?? "").not.toContain("PRIVATE_MARKER");
            status = check?.status;
          },
          { methods: new Set(method ? [method] : []) },
        );
        return status;
      }
      test(from + " " + api, () => {
        expect((row.apis as Record<string, string[]>)["."]).toContain(factory!);
        const [good, bad] = cases[api]!;
        expect(scan(good)).toBe("ok");
        expect(scan(bad)).toBe("fail");
        expect(scan("dynamic,dynamic,dynamic")).toBe("skip");
        expect(scan(bad, "0.0.1")).toBeUndefined();
        if (api === "compileGuardedAgentContext")
          for (const value of [
            '{purpose:"credential",taints:[],value:"PRIVATE_MARKER"}',
            '{purpose:"data",taints:["secret"],value:"PRIVATE_MARKER"}',
            '{purpose:"instruction",authority:"system",provenance:{sourceType:"web",digest:"d",proof:{}},taints:[],transformations:[]}',
          ])
            expect(
              scan(good.replace("values:[]", "values:[" + value + "]")),
            ).toBe("fail");
        if (api === "inspectAgentConformance") {
          const [report] = JSON.parse(good);
          for (const invalid of [
            [report, report],
            [{ ...report, observedAt: -1 }],
            [{ ...report, results: report.results.slice(1) }],
            [
              {
                ...report,
                results: report.results.map(() => report.results[0]),
              },
            ],
          ])
            expect(scan(JSON.stringify(invalid))).toBe("fail");
          expect(scan(good + ', "unsupported"')).toBe("fail");
        }
        if (method === "put")
          for (const patch of [
            { expectedId: "unexpected" },
            { expectedVersion: 1 },
            { expiresAt: "2026-02-30T00:00:00Z" },
            { scope: { ...JSON.parse(good).scope, namespace: "*" } },
          ])
            expect(
              scan(JSON.stringify({ ...JSON.parse(good), ...patch })),
            ).toBe("fail");
        if (api === "validateAgentExchangeInput") {
          const [value, opts] = JSON.parse("[" + good + "]");
          for (const patch of [
            { expiresAt: 201 },
            { expiresAt: 100 },
            { mandateId: "m" },
            {
              resource: {
                ...value.resource,
                origin: "https://agent.test/path",
              },
            },
            { processingMode: "unlisted" },
          ])
            expect(
              scan(
                JSON.stringify({ ...value, ...patch }) +
                  "," +
                  JSON.stringify(opts),
              ),
            ).toBe("fail");
        }
        if (api === "createAgentInboxWebhookHandler")
          for (const invalid of [
            good.replace("60000", "60001"),
            good.replace("x-id", "bad header"),
            good.replace("async()=>{}", "false"),
          ])
            expect(scan(invalid)).toBe("fail");
        if (method === "issue")
          for (const invalid of [
            grant.replace('["read"]', "[]"),
            grant.replace("amountMinor:1", "amountMinor:-1"),
            grant.replace("userId", "parentDelegationId"),
          ])
            expect(scan(invalid)).toBe("fail");
        if (api === "authorizeAgentSandboxAction")
          for (const invalid of [
            good.replace('capabilityId:"a"', 'capabilityId:"b"'),
            good.replace("GET", "POST"),
            good.replace("/api/x", "/api/x%20y"),
            good.replace("local.test/api", "other.test/api"),
          ])
            expect(scan(invalid)).toBe("fail");
      });
    }
}
