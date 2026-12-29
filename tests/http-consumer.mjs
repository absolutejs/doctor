import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--http",
  { "@absolutejs/http": process.env.HTTP_SPEC ?? "0.2.3" },
  ({ root, run }) => {
    writeFileSync(
      join(root, "http.mjs"),
      `
import assert from "node:assert/strict";
import {createAbsoluteHttpClient,http,installAbsoluteHttpTransport} from "@absolutejs/http";
const {withAbsoluteHttpTransport}=process.versions.bun?await import("@absolutejs/http/bun"):{};
import {createSsrHttpTransport} from "@absolutejs/http/ssr";
import {createWebHttpTransport} from "@absolutejs/http/web";
import {createTestHttpTransport} from "@absolutejs/http/testing";
import {getAbsoluteHttpTransport} from "@absolutejs/http/runtime";
import {assertAbsoluteHttpConformance} from "@absolutejs/http/conformance";
class Fixture {
 #calls=0;
 get calls(){return this.#calls}
 get runtime(){return "test"}
 get origin(){return "https://attacker.invalid/"}
 async fetch(){this.#calls++;return Response.json({ok:true})}
}
const transport=new Fixture();
await assertAbsoluteHttpConformance({transport,inspect(){}});
assert.equal(transport.calls,0);
await assertAbsoluteHttpConformance({transport,inspect(){},exerciseProvider:true});
assert.equal(transport.calls,1);
const calls=[];
const test=createTestHttpTransport({handler:async({request})=>{
 assert.equal(request.redirect,"error");if(!process.versions.bun)assert.equal(request.credentials,"omit");
 calls.push([request.method,await request.text()]);
 return Response.json({ok:true});
}});
const remove=installAbsoluteHttpTransport(test);
try{
 assert.equal(getAbsoluteHttpTransport().runtime,"test");
 for(const method of ["post","put","patch"])await http[method]("/path",{n:1});
 await http.delete("/path",{body:{n:1}});
 assert.deepEqual(calls,["POST","PUT","PATCH","DELETE"].map(m=>[m,'{"n":1}']));
 await assert.rejects(http.get("https://elsewhere.invalid"),{code:"origin"});
 await assert.rejects(http.get("/",{headers:{Cookie:"private"}}),{code:"origin"});
 assert.equal(calls.length,4);
 await assert.rejects(createAbsoluteHttpClient({maxResponseBytes:1}).text("/"),{code:"response"});
 if(process.versions.bun)await Promise.all(["one","two"].map(id=>withAbsoluteHttpTransport(createSsrHttpTransport({origin:"https://"+id+".test",fetch:async()=>new Response(id)}),async()=>{
  await Promise.resolve();
  assert.equal(await http.text("/"),id);
 })));
 assert.equal(http.origin(),test.origin);
}finally{remove()}
const web=createAbsoluteHttpClient({transport:createWebHttpTransport({origin:"https://web.test",fetch:async r=>new Response(r.credentials)})});
const mode=await web.text("/");if(!process.versions.bun)assert.equal(mode,"same-origin");
await assert.rejects(createAbsoluteHttpClient({timeoutMs:10,transport:createTestHttpTransport({handler:()=>new Promise(()=>{})})}).get("/"),{code:"timeout"});
`,
    );
    run(root, ["http.mjs"]);
    execFileSync("node", ["http.mjs"], { cwd: root });
  },
);
console.log(
  "HTTP conformance, scope, origin, JSON methods, limits and deadlines passed",
);
