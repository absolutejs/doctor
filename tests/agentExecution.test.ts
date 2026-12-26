import { test, expect } from "bun:test";
import {
  actionApis,
  actionMethods,
  inspectAction,
} from "../src/agentExecution.js";
import { visitCalls } from "../src/source.js";
import { cases, components, grant } from "./agentExecutionCases.js";
import inventory from "../docs/census-exports.json";
const loc = { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "test" };
for (const row of inventory) {
  const pkg = "@absolutejs/" + row.pkg;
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
              ? `const client=make(${factory === "defineAgentStack" ? components : '{audience:"local"}'});client.${method}`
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
        expect(scan("dynamic,dynamic")).toBe("skip");
        expect(scan(bad, "0.0.1")).toBeUndefined();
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
