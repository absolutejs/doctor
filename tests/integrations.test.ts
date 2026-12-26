import { expect, test } from "bun:test";
import { inspectIntegration, integrationApis } from "../src/integrations.js";
import { visitCalls } from "../src/source.js";
import cases from "./integrationCases.js";

function check(path: string, name: string, inputs: string, production = true) {
  const from = "@absolutejs/" + path;
  const results: ReturnType<typeof inspectIntegration>[] = [];
  visitCalls(
    "app.ts",
    `import {${name} as use} from "${from}";use(${inputs})`,
    (call) => {
      const result = inspectIntegration(
        call,
        { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "app" },
        from.split("/").slice(0, 2).join("/"),
        production,
      );
      if (result) results.push(result);
    },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!.status;
}

for (const [path, name, good, bad, status = "ok"] of cases) {
  test(
    path + " " + name + " validates visible inputs without disclosing values",
    () => {
      expect(check(path, name, good)).toBe(status);
      expect(check(path, name, bad)).toBe("fail");
      // Two-argument operations require a second argument even with a dynamic first argument.
      const dynamic = [
        "syncChatPage",
        "createCandidateLedger",
        "inferPsychographics",
        "profileAffinity",
      ].includes(name)
        ? "config,dependency"
        : "config";
      expect(["skip", "warn"]).toContain(check(path, name, dynamic));
    },
  );
}
test("registered imports have matching fixtures", () => {
  const packages = new Set(
    cases.map(([path]) => "@absolutejs/" + path.split("/")[0]),
  );
  const registered = [...packages].flatMap((pkg) =>
    integrationApis(pkg).flatMap(([path, names]) =>
      names.map((name) => path + " " + name),
    ),
  );
  expect(registered.sort()).toEqual(
    cases.map(([path, name]) => "@absolutejs/" + path + " " + name).sort(),
  );
  expect(integrationApis("@absolutejs/search-other")).toEqual([]);
});

test("cohort and schema errors do not echo sensitive dimensions", () => {
  const schema = (dimensions: string, size: number) =>
    check(
      "analytics",
      "defineAnalyticsSchema",
      `{name:"a",measures:["count"],dimensions:${dimensions},minimumCohortSize:${size}}`,
    );
  expect(schema('["group"]', 2)).toBe("ok");
  expect(schema('["group"]', 1)).toBe("fail");
  expect(schema('["PRIVATE_MARKER.email"]', 2)).toBe("fail");
  expect(schema('["group","group"]', 2)).toBe("fail");
  expect(schema("[...fields]", 2)).toBe("skip");
});
test("production-only warnings respect host mode", () => {
  const input = "{logId:'test',verifyUpdateAuthorization(){}}";
  expect(
    check(
      "key-transparency-memory",
      "createMemoryKeyTransparencyProvider",
      input,
      false,
    ),
  ).toBe("ok");
  expect(
    check(
      "e2ee-webcrypto",
      "createWebCryptoEnvelopeProvider",
      "{resolveRecipientPrivateKey(){},allowExtractablePrivateKeys:true}",
    ),
  ).toBe("warn");
  expect(
    check(
      "esign-dropbox-sign",
      "dropboxSign",
      "{apiKey:'PRIVATE_MARKER',clientId:'id',webhookApiKey:'PRIVATE_MARKER',testMode:true}",
    ),
  ).toBe("warn");
});
test("invalid origins, account credentials and dynamic fields stay private", () => {
  for (const v of [
    "http://example.org",
    "https://example.org/path",
    "https://example.org/?key=PRIVATE_MARKER",
    "PRIVATE_MARKER",
  ])
    expect(
      check(
        "chat-matrix",
        "createMatrixChatAdapter",
        `{accessToken:"x",connectionId:"id",homeserver:"${v}"}`,
      ),
    ).toBe("fail");
  expect(
    check("attribution/reddit", "createRedditPixel", "{id:'pixel',consent:{}}"),
  ).toBe("fail");
  expect(check("scoped-state", "scopedState", "{PRIVATE_MARKER:data}")).toBe(
    "skip",
  );
});
