import { test, expect } from "bun:test";
import { visitCalls, type ImportedCall } from "../src/source.js";
import { contracts, type Field } from "../src/censusContracts.js";
import { inspectDeclared } from "../src/declaredOptions.js";
import { inspectCensus, censusApis } from "../src/censusChecks.js";
import { examples } from "./censusCases.js";
import inventory from "../docs/census-exports.json";
import coverage from "../docs/coverage.json";
const loc = {
  file: "test.ts",
  path: "test.ts",
  line: 1,
  id: "1",
  label: "test",
};
function calls(
  path: string,
  name: string,
  args: string[],
  check: (call: ImportedCall, pkg: string) => string | undefined,
) {
  const statuses: (string | undefined)[] = [];
  const pkg = "@absolutejs/" + path.split("/")[0];
  visitCalls(
    "test.ts",
    `import {${name} as use} from "@absolutejs/${path}";` +
      args.map((a) => "use(" + a + ");").join(""),
    (c) => {
      if (c.name === name) statuses.push(check(c, pkg));
    },
  );
  return statuses;
}
function inspect(path: string, api: string, args: string[], production = true) {
  return calls(path, api, args, (c, pkg) => {
    const row = inspectCensus(c, loc, pkg, production);
    expect(JSON.stringify(row)).not.toContain("PRIVATE_MARKER");
    return row?.status;
  });
}
function value(kind: Field) {
  if (typeof kind !== "string") return JSON.stringify(kind[0]);
  return {
    string: "'PRIVATE_MARKER'",
    number: "0",
    boolean: "false",
    function: "()=>{}",
  }[kind];
}
function option(key: string, v: string) {
  return key
    .split(".")
    .reduceRight((inner, k) => "{" + k + ":" + inner + "}", v);
}
test("each selected import has valid, invalid, dynamic and version-drift cases for every declared field", () => {
  const unique = new Set();
  for (const [path, api, version, fields] of contracts) {
    const name = path.split("/")[0]!;
    const index = inventory.find((i) => i.pkg === name)!;
    expect(index.version).toBe(version);
    expect(
      (index.apis as Record<string, string[]>)["." + path.slice(name.length)],
    ).toContain(api);
    expect(unique.has(path + "#" + api)).toBe(false);
    unique.add(path + "#" + api);
    const args = Object.entries(fields).flatMap(([key, kind]) =>
      [value(kind), "null", "runtime"].map((v) => option(key, v)),
    );
    expect(args.length).toBeGreaterThan(0);
    const found = calls(path, api, args, (call, pkg) => {
      expect(inspectDeclared(call, loc, pkg, true, "other")).toBeUndefined();
      const result = inspectDeclared(call, loc, pkg, true, version);
      expect(JSON.stringify(result)).not.toContain("PRIVATE_MARKER");
      return result?.status;
    });
    expect(found).toEqual(
      Object.keys(fields).flatMap(() => ["ok", "fail", "skip"]),
    );
  }
}, 30000);
test("all census imports have fixtures at the pinned public path", () => {
  const seen: string[] = [];
  for (const { pkg, version, apis } of inventory) {
    const name = "@absolutejs/" + pkg;
    expect(coverage.find((row) => row.name === name)?.version).toBe(version);
    for (const [path, names] of censusApis(name))
      for (const api of names) {
        expect(
          (apis as Record<string, string[]>)["." + path.slice(name.length)],
        ).toContain(api);
        seen.push(path.slice(12) + "#" + api);
      }
  }
  expect(seen.sort()).toEqual(
    examples.map(([path, api]) => path + "#" + api).sort(),
  );
});
for (const [path, api, good, bad, dynamic] of examples)
  test(
    path + " " + api + " checks literal inputs and defers unresolved values",
    () => {
      expect(inspect(path, api, [good, bad, dynamic])).toEqual([
        "ok",
        "fail",
        "skip",
      ]);
    },
  );
test("Expo prefix boundaries and issuer policy", () => {
  const path = "auth-expo",
    api = "createAbsoluteExpoAuthAdapters";
  for (const n of [0, 1, 80, 81])
    expect(
      inspect(path, api, [
        "{redirectUri:'app://done',storagePrefix:'" + "a".repeat(n) + "'}",
      ]),
    ).toEqual([n === 0 || n > 80 ? "fail" : "ok"]);
  const client =
    "{redirectUri:'app://done',clientId:'PRIVATE_MARKER',issuer:'http://localhost:1234'}";
  for (const prod of [true, false])
    expect(
      inspect(path, "createAbsoluteExpoAuthClient", [client], prod),
    ).toEqual([prod ? "warn" : "ok"]);
  expect(
    inspect(path, api, [
      "{redirectUri:'app://login',launchUrlTimeoutMs:-1}",
      "{redirectUri:'app://login'},{}",
    ]),
  ).toEqual(["fail", "fail"]);
});
test("Eden distinguishes clamped requests from invalid bounds and production write deadlines", () => {
  expect(
    inspect("eden", "normalizeOffsetPage", [
      "{limit:-1},{defaultLimit:1,maxLimit:1}",
      "{},{defaultLimit:10,maxLimit:1}",
    ]),
  ).toEqual(["ok", "warn"]);
  for (const prod of [true, false])
    expect(
      inspect(
        "eden",
        "withResponseDeadline",
        ["undefined,{methods:['POST']}"],
        prod,
      ),
    ).toEqual([prod ? "warn" : "ok"]);
});

import { censusEvidence } from "../scripts/censusAudits.js";
test("offline evidence matches every pinned inventory entry and reopens on drift", () => {
  for (const item of inventory) {
    const row = coverage.find((r) => r.name === "@absolutejs/" + item.pkg)!;
    expect(censusEvidence(row)?.verified).toBe(true);
    for (const change of [
      { version: "other" },
      { source: [...row.source, "new()"] },
      { integrity: "other" },
      { command: "other" },
    ]) {
      expect(censusEvidence({ ...row, ...change })?.verified).toBe(false);
    }
  }
});
