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
        production = false,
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
            const check = inspectAction(c, loc, pkg, production, version);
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
        expect(scan(good)).toBe(
          api === "createPostgresAuditSink" ? "skip" : "ok",
        );
        expect(scan(bad)).toBe("fail");
        expect(scan("dynamic,dynamic,dynamic")).toBe("skip");
        expect(scan(bad, "0.0.1")).toBeUndefined();
        if (api === "resolveStorefrontCart") {
          const storefront = good
            .slice(0, good.lastIndexOf(",["))
            .replace('"inventoryQuantity":3', '"inventoryQuantity":1000');
          const lines = (count: number, quantity = 1) =>
            storefront +
            "," +
            JSON.stringify(
              Array(count).fill({
                listingId: "listing",
                variantId: "small",
                quantity,
              }),
            );
          expect(scan(lines(100))).toBe("ok");
          expect(scan(lines(101))).toBe("fail");
          expect(scan(lines(0))).toBe("fail");
          expect(scan(lines(1, 1000))).toBe("ok");
          expect(scan(lines(1, 1001))).toBe("fail");
          expect(scan(lines(1).replace('"usd"', '"eur"'))).toBe("fail");
          expect(
            scan(
              lines(1)
                .replace('"usd"', '"eur"')
                .replace(
                  '"customizationMode"',
                  '"basePriceCents":1,"customizationMode"',
                ),
            ),
          ).toBe("ok");
          expect(scan(storefront + ",[...lines]")).toBe("skip");
        }
        if (api === "inventoryObservation")
          expect(
            scan(
              '"src",{sku:"s",available:true,updatedAt:"2026-01-01"},"2025-01-01"',
            ),
          ).toBe("warn");
        if (api === "evaluateSupplierStock")
          expect(
            scan('{saleEnabled:true,quantity:1,policy:{uncertain:"block"}}'),
          ).toBe("warn");
        if (api === "selectBarcodeSpec") {
          for (const [kind, value] of [
            ["ean", "4006381333931"],
            ["gtin", "00012345600012"],
            ["gs1-elements", "(01)00012345600012(10)LOT"],
          ])
            expect(scan(JSON.stringify({ identifierKind: kind, value }))).toBe(
              "ok",
            );
          expect(scan(good.replace("upc", "ean"))).toBe("fail");
        }
        if (api === "parseGs1HumanReadable") {
          for (const v of [
            "(10)" + "L".repeat(21),
            "(11)12A456",
            "(37)123456789",
            "(00)123456789012345678",
            "(99)1",
          ])
            expect(scan(JSON.stringify(v))).toBe("fail");
        }
        if (
          api === "createZplPrintAdapter.print" ||
          api === "createBrowserPrintAdapter.print"
        ) {
          const label = JSON.parse(good);
          label.document.fields = Array(4).fill({ value: "x" });
          const expected = api.startsWith("createZpl") ? "warn" : "ok";
          expect(scan(JSON.stringify(label))).toBe(expected);
          label.document.fields = [];
          label.document.barcode.value = "SKU_A";
          expect(scan(JSON.stringify(label))).toBe(expected);
          label.document.barcode.symbology = "upca";
          expect(scan(JSON.stringify(label))).toBe("fail");
        }
        if (api === "createBridgeHandlers.report") {
          expect(
            scan(
              '{token:"PRIVATE_MARKER",jobId:"j",result:{ok:false,error:"no"}}',
            ),
          ).toBe("ok");
          expect(scan('{token:token,jobId:"j",result:response}')).toBe("skip");
        }
        if (api === "createBridgeHandlers.telemetry")
          expect(scan(good.replace("idle", "invalid"))).toBe("fail");
        if (api === "createPlan") {
          expect(scan(good.replace("Calls", " Calls"))).toBe("fail");
          expect(scan(good.replace("team", "x".repeat(512)))).toBe("ok");
          expect(scan(good.replace("team", "x".repeat(513)))).toBe("fail");
        }
        if (api === "readProviderBalances") {
          expect(
            scan(
              "{pinecone:{tokensUsed:-1,monthlyTokenLimit:null,capturedAt:'now'}}",
            ),
          ).toBe("fail");
          expect(scan("{openai:{adminKey:'PRIVATE_MARKER'},brave:null}")).toBe(
            "ok",
          );
        }
        if (api === "validateKey") {
          for (const key of [
            "",
            "/file",
            "a/./b",
            "a//b",
            "a/",
            "a\\b",
            "a\0b",
          ])
            expect(scan(JSON.stringify(key))).toBe("fail");
        }
        if (api === "parseByteRange") {
          expect(scan('"bytes=-0",1')).toBe("warn");
          expect(scan('"bytes=0-3",2')).toBe("ok");
          expect(scan('"bytes=2-1",3')).toBe("warn");
        }
        if (api === "createCompliancePolicy") {
          expect(scan(good.replace("retentionMs:0", "id:'other'"))).toBe(
            "fail",
          );
          expect(
            scan(good.replace("retentionMs:Infinity", "retentionMs:-1")),
          ).toBe("fail");
          expect(
            scan(good.replace("retentionMs:Infinity", "retentionMs:ttl")),
          ).toBe("skip");
        }
        if (api === "createConsentStore") {
          for (const category of ["constructor", "__proto__", "ads", " stats"])
            expect(scan(good.replace("stats", category))).toBe("fail");
        }
        if (api === "createConsentStore.applyRemote") {
          expect(
            scan(
              '{choices:{ads:false},decidedAt:1,provenance:{source:"accept-all",gpc:false,region:{country:null,regime:"opt-in",source:"unknown"}}}',
            ),
          ).toBe("fail");
          expect(scan("{choices:{ads:false},decidedAt:9007199254740991}")).toBe(
            "fail",
          );
        }
        if (api === "createPool") {
          expect(scan("{sharedMemory:true}")).toBe("fail");
          expect(scan("{isolation:'process',binaryMiB:64,maxPending:0}")).toBe(
            "ok",
          );
          expect(scan("{isolation:'process',binaryMiB:65}")).toBe("fail");
          expect(scan("{maxReplyBytes:67108865}")).toBe("fail");
          expect(
            scan(
              "{isolation:'process',processLimits:{parent:'/group',maxTasks:1}}",
            ),
          ).toBe("ok");
          expect(
            scan("{isolation:'process',processLimits:{parent:'/group'}}"),
          ).toBe("fail");
        }
        if (api === "createPool.run") {
          expect(scan("task,input,{transfer:[buffer]}")).toBe("fail");
          expect(scan("task,input,{timeoutMs:0}")).toBe("fail");
        }
        if (api === "createMemoryArtifactStore")
          expect(scan(good, row.version, true)).toBe("fail");
        if (api === "managedArtifacts") {
          expect(scan(good.replace("durable:true", "durable:flag"))).toBe(
            "skip",
          );
          expect(scan(good.replace("pinExact(){}", "pinExact:0"))).toBe("fail");
        }
        if (api === "createAudit") {
          expect(scan("{sinks:[]}")).toBe("fail");
          expect(scan("{sinks:[provided]}")).toBe("skip");
          expect(scan("{sinks:[{append(){},bestEffort:1}]}")).toBe("fail");
        }
        if (api === "createS3AuditSink") {
          expect(scan("{put(){},flushIntervalMs:0}")).toBe("ok");
          expect(scan("{put(){},maxBatchBytes:0}")).toBe("fail");
          expect(scan("{put(){},onReview:1}")).toBe("fail");
        }
        if (api === "auditObjectKey") {
          const key = (n: number) =>
            JSON.stringify({
              tenant: "t",
              destination: "d",
              eventId: "a".repeat(n),
            });
          const max = 1024 - "audit/outbox/v1/id-t/id-d/id-.jsonl".length;
          expect(scan(key(max))).toBe("ok");
          expect(scan(key(max + 1))).toBe("fail");
          expect(
            scan(
              JSON.stringify({
                tenant: "t",
                destination: "d",
                eventId: "\ud800",
              }),
            ),
          ).toBe("fail");
        }
        if (api === "createSlsaProvenancePredicate") {
          expect(scan(good.replace("runs/1", "runs/0"))).toBe("fail");
          expect(scan(good.replace("runs/1", "runs/1?x"))).toBe("fail");
          expect(scan(good.replace("a".repeat(40), "A".repeat(40)))).toBe(
            "fail",
          );
        }
        if (api === "createA2aClient") {
          expect(scan(good.replace("2147483647", "2147483648"))).toBe("fail");
          expect(
            scan(
              good.replace(
                'callerId:"c"',
                'callerId:"' + "x".repeat(513) + '"',
              ),
            ),
          ).toBe("fail");
        }
        if (api === "createMcpClient") {
          const policy = (value: string) =>
            scan('{url:"https://a.test",authorizeTool:()=>(' + value + ")}");
          const side =
            '{execution:"side-effect",approval:{expiresAt:4102444800000},ledger:{durable:true,execute(){}}}';
          expect(policy(side)).toBe("ok");
          expect(policy(side.replace("true", "false"))).toBe("fail");
          expect(policy(side.replace("4102444800000", "1"))).toBe("fail");
          expect(policy("true")).toBe("fail");
          expect(policy("dynamic")).toBe("skip");
        }
        if (api === "createMcpClient.callToolAsTask")
          expect(scan('"read",{},{ttl:-1}')).toBe("fail");
        if (api === "validateAssessment")
          for (const patch of [
            { confidence: 1.1 },
            { issuerCount: 3 },
            { generatedAt: "2020" },
            { descriptorDigest: "PRIVATE_MARKER" },
          ])
            expect(
              scan(JSON.stringify({ ...JSON.parse(good), ...patch })),
            ).toBe("fail");
        if (api === "parseRegistryIndex") {
          const snapshot = JSON.parse(good);
          for (const patch of [
            { verified: true },
            { signatures: [] },
            {
              verification: {
                kind: "snapshot",
                checkedAt: "1990-01-01T00:00:00.000Z",
              },
            },
          ])
            expect(
              scan(
                JSON.stringify({
                  ...snapshot,
                  agents: [{ ...snapshot.agents[0], ...patch }],
                }),
              ),
            ).toBe("fail");
        }
        if (api === "validateCoazTool") {
          const tool = JSON.parse(good);
          const mapping = tool.inputSchema["x-coaz-mapping"];
          mapping.resource = [{}, {}];
          expect(scan(JSON.stringify(tool))).toBe("ok");
          mapping.context = [{}, {}, {}];
          expect(scan(JSON.stringify(tool))).toBe("fail");
        }
        if (api === "createWebMcpEffectCatalog.check")
          expect(scan('{name:"missing"}')).toBe("fail");
        if (api === "createAarpClient.submit")
          expect(scan(good.replace('"key"', '""'))).toBe("fail");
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

test("receiver policy, tenant override and method ownership", () => {
  const statuses: string[] = [];
  const factory = cases.createA2aClient![0];
  visitCalls(
    "app.ts",
    `
 import {createA2aClient} from "@absolutejs/a2a";
 import {createMcpClient,budgetedMcpTool} from "@absolutejs/mcp";
 const a=createA2aClient(${factory});
 a.getTask({id:"id",tenant:"other"});
 const client=createMcpClient({url:"https://a.test"});
 client.callTool("read",{});
 budgetedMcpTool(config).callTool("read",{});`,
    (c) => {
      if (!c.method) return;
      const check = inspectAction(
        c,
        loc,
        c.from,
        false,
        c.from.endsWith("/a2a") ? "0.6.0" : "0.38.0",
      );
      if (check) statuses.push(check.status);
    },
    { methods: new Set(["getTask", "callTool"]) },
  );
  expect(statuses).toEqual(["warn", "fail"]);
});
