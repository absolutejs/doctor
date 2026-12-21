import { expect, test } from "bun:test";
import { observations } from "../src/observability.js";
import { visitCalls } from "../src/source.js";
function scan(name: string, api: string, args: string, version: string) {
  const from = "@absolutejs/" + name;
  const { inspect } = observations(true, new Set());
  const results: ReturnType<typeof inspect>[] = [];
  visitCalls(
    "test.ts",
    "import {" + api + ' as use} from "' + from + '";use(' + args + ")",
    (call) => {
      const res = inspect(
        call,
        { file: "test.ts", path: "test.ts", id: "1", line: 1, label: "test" },
        from.split("/").slice(0, 2).join("/"),
        version,
      );
      if (res) results.push(res);
    },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!;
}

test("access rules account for earlier releases and dynamic config", () => {
  const check = (arg: string, version = "0.8.0") =>
    scan("metrics", "metricsPlugin", arg, version).status;
  expect(check("{registry:{}}")).toBe("fail");
  expect(check("{registry:{}}", "0.7.0")).toBe("warn");
  expect(check("{registry:{},publicScrape:true}")).toBe("warn");
  expect(check("{registry:{},authorize:()=>true,publicScrape:true}")).toBe(
    "fail",
  );
  expect(check("{registry:{},authorize:()=>true,authorizeTimeoutMs:0}")).toBe(
    "fail",
  );
  expect(check("opts")).toBe("skip");
  expect(
    scan("metrics", "createMetricsRegistry", "{maxSources:2.5}", "0.8.0")
      .status,
  ).toBe("fail");
});
test("strict exporter settings respect installed version", () => {
  const check = (arg: string, version = "0.5.0") =>
    scan("telemetry/otlp-http", "createOtlpTracerProvider", arg, version)
      .status;
  const plain = '{serviceName:"demo",endpoint:"http://PRIVATE_MARKER.example"}';
  expect(check(plain)).toBe("fail");
  expect(check(plain, "0.4.2")).toBe("warn");
  expect(check('{serviceName:"demo",endpoint:"http://localhost:4318"}')).toBe(
    "ok",
  );
  expect(
    check(
      '{serviceName:"app",endpoint:"https://example.test",timeoutMs:2147483648}',
    ),
  ).toBe("fail");
  expect(
    check(
      '{serviceName:"app",endpoint:"https://example.test",headers:{host:"PRIVATE_MARKER"}}',
    ),
  ).toBe("fail");
  expect(check("options")).toBe("skip");
});
