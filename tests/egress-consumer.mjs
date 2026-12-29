import { writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--egress",
  { "@absolutejs/egress": process.env.EGRESS_SPEC ?? "0.4.4" },
  ({ check, root, run }) => {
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
    writeFileSync(
      join(root, "runtime.mjs"),
      `
import assert from "node:assert/strict";
import {createEgressPolicy,createEgressFetch,createPinnedHttpsTransport} from "@absolutejs/egress";
import {createRedirectPolicy} from "@absolutejs/egress/transport";
import {createEgressHealthChecks} from "@absolutejs/egress/health";
const origins=["https://api.example.test","https://cdn.example.test"];
const resolved=[],sent=[],audit=[];
const resolver=async host=>{resolved.push(host);return ["93.184.216.34"]};
const policy=createEgressPolicy({allowedHosts:["api.example.test","cdn.example.test"],resolver});
const start=origins[0]+"/private?fixture=1";
await assert.rejects(createEgressPolicy({allowedHosts:[],resolver}).authorize(start));
await assert.rejects(policy.authorize(origins[0]+":8443"));
await assert.rejects(policy.authorize(start,"PUT"));
assert.equal(resolved.length,0);
const send=createEgressFetch({policy,allowedRedirectOrigins:[origins[1]],audit:event=>audit.push(event),credentials:()=>({authorization:"offline"}),transport:async(req,decision)=>{
 assert.equal(req.redirect,"manual");
 assert.equal(decision.resolution.hostname,new URL(req.url).hostname);
 sent.push(req.headers.get("authorization"));
 return sent.length===1?new Response(null,{status:302,headers:{location:origins[1]+"/fixture"}}):new Response("ok");
}});
assert.equal(await (await send(start)).text(),"ok");
assert.deepEqual(sent,["offline",null]);
assert.deepEqual(resolved,["api.example.test","cdn.example.test"]);
assert(audit.length>0&&audit.every(e=>origins.includes(e.url)));
const redirect=createRedirectPolicy([origins[1]]);
assert.equal(redirect(new URL(start),new URL(origins[1]),"POST",307),null);
assert.throws(()=>createPinnedHttpsTransport({maxResponseHeaderBytes:1048577}));
let attempts=0;
const bounded=createEgressFetch({policy,maxResponseBytes:2,transport:async()=>{attempts++;return new Response("abc")}});
await assert.rejects(bounded(start));
assert.equal(attempts,1);
const abort=new AbortController();abort.abort();
await assert.rejects(bounded(start,{signal:abort.signal}));
assert.equal(attempts,1);
assert.equal(createEgressHealthChecks({denials:true}).length,5);
`,
    );
    run(root, ["runtime.mjs"]);
    console.log(
      "Egress host and provider diagnostics, authorization, redirects and bounded offline transport passed",
    );
  },
);
