import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--egress",
  { "@absolutejs/egress": process.env.EGRESS_SPEC ?? "0.4.0" },
  ({ check }) => {
    const imports = `import {createEgressPolicy as policy,createPinnedHttpsTransport as pin,createEgressFetch as send} from "@absolutejs/egress"
import {pinnedPublicRequest as raw} from "@absolutejs/egress/transport"
`;
    const bad =
      imports +
      `
policy({allowedHosts:["*.com","PRIVATE_MARKER/path"],allowedMethods:["get"],allowedPorts:[443,70000]})
pin({maxResponseHeaderBytes:1048577})
const network=globalThis.fetch
send({transport:network,maxRedirects:-1,maxRequestBytes:0,timeoutMs:0,allowedRedirectOrigins:["https://example.org/PRIVATE_MARKER"]})
raw(request,{hostname:"PRIVATE_MARKER",address:"",maxResponseBytes:0})
`;
    const flags = ["--egress", "--production"];
    const rows = check(bad, flags, 1);
    for (const key of [
      "allowedHosts",
      "allowedMethods",
      "allowedPorts",
      "resolver",
      "maxResponseHeaderBytes",
      "global fetch",
      "maxRedirects",
      "maxRequestBytes",
      "timeoutMs",
      "allowedRedirectOrigins",
      "maxResponseBytes",
      "address",
    ])
      assert(
        rows.some((r) => r.status === "fail" && r.detail.includes(key)),
        key + JSON.stringify(rows),
      );
    assert(
      !check(bad, ["--egress", "--metadata-only"]).some(
        (r) => r.source?.api === "createEgressFetch",
      ),
    );
    const good = check(
      imports +
        `
const safe=policy({allowedHosts:["api.example.org"],allowedMethods:["GET"],allowedPorts:[443],resolver:async()=>[]})
send({policy:safe,transport:pin({maxResponseBytes:2048}),allowedRedirectOrigins:["https://cdn.example.org"],maxRedirects:1})
policy({allowedHosts:[],resolver:async()=>[]})
`,
      flags,
    );
    for (const name of [
      "createEgressPolicy",
      "createPinnedHttpsTransport",
      "createEgressFetch",
    ])
      assert(
        good.some((r) => r.source?.api === name && r.status === "ok"),
        JSON.stringify(good),
      );
    const dynamic = check(
      imports +
        `
function make(fetch){return send({policy:configured,transport:fetch})}
`,
      flags,
    );
    assert(
      dynamic.some(
        (r) => r.status === "warn" && r.detail.includes("custom transport"),
      ),
    );
    console.log("Egress diagnostics passed");
  },
);
