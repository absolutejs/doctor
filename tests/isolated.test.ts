import { expect, test } from "bun:test";
import { observations } from "../src/observability.js";
import { visitCalls } from "../src/source.js";

function inspect(options: string, version = "0.8.1") {
  const scanner = observations(true, new Set());
  const results: { status: string }[] = [];
  visitCalls(
    "test.ts",
    'import {createIsolatedCollector as use} from "@absolutejs/metrics/isolated";use(' +
      options +
      ")",
    (call) => {
      const finding = scanner.inspect(
        call,
        { file: "test.ts", path: "test.ts", line: 1, id: "1", label: "test" },
        "@absolutejs/metrics",
        version,
      );
      if (finding) results.push(finding);
    },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!.status;
}
test("isolated collector import, host controls and version", () => {
  const valid = '{module:"file:///PRIVATE_MARKER",parent:"/service"}';
  expect(inspect(valid)).toBe("ok");
  expect(inspect(valid, "0.8.0")).toBe("fail");
  expect(inspect("{module:task.url,parent:host.group}")).toBe("skip");
  expect(inspect('{module:"file:///task",isolation:"trusted-thread"}')).toBe(
    "warn",
  );
  for (const options of [
    "{}",
    '{module:"file:///task"}',
    '{module:"https://PRIVATE_MARKER",parent:"/host"}',
    '{module:"file:///task",parent:"/host",maxTasks:0}',
    '{module:"file:///task",parent:"/host",isolation:"trusted-process"}',
  ])
    expect(inspect(options)).toBe("fail");
});
