import { expect, test } from "bun:test";
import { inspectNetwork } from "../src/network.js";
import { visitCalls } from "../src/source.js";
function scan(name: string, api: string, args: string, production = true) {
  const from = "@absolutejs/" + name;
  const results: ReturnType<typeof inspectNetwork>[] = [];
  visitCalls(
    "test.ts",
    "import {" + api + ' as use} from "' + from + '";use(' + args + ")",
    (call) => {
      const res = inspectNetwork(
        call,
        { file: "test.ts", path: "test.ts", id: "1", line: 1, label: "test" },
        from.split("/").slice(0, 2).join("/"),
        production,
      );
      if (res) results.push(res);
    },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!;
}

test("HTTP origin and budget decisions do not disclose input", () => {
  expect(
    scan(
      "http/ssr",
      "createSsrHttpTransport",
      '{origin:"https://PRIVATE_MARKER@localhost"}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "http/web",
      "createWebHttpTransport",
      '{origin:"http://localhost:3000"}',
      false,
    ).status,
  ).toBe("ok");
  expect(
    scan("http", "createAbsoluteHttpClient", "{timeoutMs:2147483648}").status,
  ).toBe("fail");
  expect(
    scan("http", "createAbsoluteHttpClient", "{maxResponseBytes:env.limit}")
      .status,
  ).toBe("warn");
});
test("rate settings cover key isolation, capacity and migration-sensitive configuration", () => {
  for (const arg of [
    '{algorithm:a,key:"authorization"}',
    '{algorithm:a,trustedProxies:2,trustedProxyCidrs:["10.0.0.0/0"]}',
    '{algorithm:a,trustedProxies:1,clientIpHeader:"cookie"}',
  ])
    expect(scan("rate-limit", "rateLimit", arg).status).toBe("fail");
  expect(scan("rate-limit/core", "memoryStore", "{maxKeys:1}").status).toBe(
    "warn",
  );
  expect(
    scan(
      "rate-limit/postgres",
      "postgresStore",
      '{table:"PRIVATE_MARKER.invalid"}',
    ).status,
  ).toBe("fail");
  expect(
    scan("rate-limit/core", "tokenBucket", "{capacity:3,refillPerSecond:0.25}")
      .status,
  ).toBe("ok");
  expect(
    scan("rate-limit/core", "fixedWindow", "{periodMs:0,requestsPerPeriod:1}")
      .status,
  ).toBe("fail");
  expect(
    scan("rate-limit", "gcra", "{periodMs:1,requestsPerPeriod:2000000}").status,
  ).toBe("fail");
});
