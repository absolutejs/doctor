import { test, expect } from "bun:test";
import { scans, extensions } from "./exchangeExtensionCases.js";
import { inspectAction } from "../src/agentExecution.js";
import { exchangeValues, exchangeApis } from "../src/exchange.js";
import { visitCalls } from "../src/source.js";
const loc = { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "test" };
test("all Exchange extensions have pinned fixtures", () =>
  expect(extensions).toHaveLength(21));
for (const { pkg, api, source, version, expected } of scans)
  test(pkg + " " + api, () => {
    const [name, method] = api.split(".");
    expect(exchangeApis(pkg).find(([p]) => p === pkg)?.[1] ?? []).toContain(
      name!,
    );
    const actual: string[] = [];
    visitCalls(
      "app.ts",
      source,
      (c) => {
        if (c.method !== method) return;
        const finding = inspectAction(c, loc, pkg, false, version);
        expect(inspectAction(c, loc, pkg, false, "0.0.1")).toBeUndefined();
        expect(JSON.stringify(finding) ?? "").not.toContain("PRIVATE_MARKER");
        if (finding) actual.push(finding.status);
      },
      {
        methods: new Set(method ? [method] : []),
        argumentValues: new Set(exchangeValues(pkg)),
      },
    );
    expect(actual).toEqual(expected);
  });
function checkSource(suffix: string, name: string, args: string, prod = false) {
  const pkg = "@absolutejs/agent-exchange-" + suffix;
  const version = extensions.find((row) => row.pkg === pkg.slice(12))!.version;
  let result: string | undefined;
  visitCalls(
    "app.ts",
    `import {${name} as make} from "${pkg}";make(${args})`,
    (call) => {
      result = inspectAction(call, loc, pkg, prod, version)?.status;
    },
  );
  return result as string | undefined;
}
test("Graph distinguishes tenant syntax from production eligibility", () => {
  expect(
    checkSource(
      "microsoft",
      "createMicrosoftGraphOAuthProvider",
      '"11111111-1111-4111-8111-111111111111"',
      true,
    ),
  ).toBe("warn");
});
test("a visible agent card must advertise the Exchange extension", () => {
  expect(
    checkSource(
      "a2a",
      "createAgentExchangeA2aClient",
      "{agentCard:{capabilities:{extensions:[]}},authorizeWrite(){}}",
    ),
  ).toBe("fail");
});
test("a Redis prefix cannot exceed 256 characters", () => {
  for (const n of [256, 257])
    expect(
      checkSource(
        "mandate-stores",
        "createRedisAgentExchangeMandateStore",
        `{client:{eval(){}},keyPrefix:"${"x".repeat(n)}"}`,
      ),
    ).toBe(n === 256 ? "ok" : "fail");
});
