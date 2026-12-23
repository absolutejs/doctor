import assert from "node:assert/strict";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const packages = {
  elysia: "2.0.0-rc.1",
  "@absolutejs/health": "0.7.0",
  "@absolutejs/queue": "0.16.2",
};
for (const [name, v] of [
  ["sync", "4.6.0"],
  ["sync-pack-counters", "0.3.0"],
]) {
  packages["@absolutejs/" + name] = process.env.SYNC_PACKS
    ? "file:" + join(process.env.SYNC_PACKS, name + ".tgz")
    : v;
}
withConsumer("--sync-pack-counters", packages, ({ check, run, root }) => {
  for (const [api, args, detail] of [
    [
      "createSyncEngine",
      "{reactiveRecheckMs:60001,reactiveCache:{max:-1}}",
      "60000",
    ],
    [
      "defineReactiveQuery",
      "{run:()=>[],key:r=>r.id,authorize:false}",
      "authorize",
    ],
    ["createCountersPack", "{synthetic:true}", "offline"],
    ["createCountersPack", "{counters:{}}", "allowRow"],
    [
      "createCountersPack",
      "{identify:()=>s,allowRow:()=>true,counters:{one:{compute:()=>1}}}",
      "visibility",
    ],
    [
      "createCountersPack",
      "{identify:()=>s,allowRow:()=>true,counters:{one:{visibility:'private',compute:()=>1,authorize:()=>true}}}",
      "",
    ],
  ]) {
    const counter = api === "createCountersPack",
      pkg = counter ? "@absolutejs/sync-pack-counters" : "@absolutejs/sync";
    const checks = check(
      "import {" +
        api +
        "} from '" +
        pkg +
        (counter ? "" : "/engine") +
        "';" +
        api +
        "(" +
        args +
        ")",
      ["--package", pkg, "--production"],
      detail ? 1 : 0,
    );
    assert(
      checks.some(
        (c) =>
          c.label === api &&
          c.status === (detail ? "fail" : "ok") &&
          c.detail.includes(detail),
      ),
      JSON.stringify(checks).slice(-1200),
    );
  }
  run(root, [
    "-e",
    `import {createSyncEngine} from "@absolutejs/sync/engine"
import {createCountersPack} from "@absolutejs/sync-pack-counters"
const engine=createSyncEngine(),a={},b={},ids=new WeakMap([[a,'a'],[b,'b']])
let active=true
engine.registerReader('r',{all:()=>['a','b','b']})
engine.registerPack(createCountersPack({identify:ctx=>({tenant:ids.get(ctx),workspace:'w',actor:'x',permissionRevision:'1'}),allowRow:(s,_,row)=>row===s.tenant,counters:{n:{visibility:'private',authorize:()=>active,compute:async({db})=>(await db.all('r')).length}}}))
let cleared=0
for(const [ctx,count] of [[a,1],[b,2]]){
const sub=await engine.subscribe({collection:'counter:n',ctx,onDiff:d=>cleared+=d.removed.length})
if(sub.initial[0].value!==count)throw Error('wrong tenant')
}
active=false;await engine.applyChange('r',{op:'insert',row:'b'})
if(cleared!==2||engine.metrics().subscriptions.total)throw Error('revoked')
`,
  ]);
});
console.log("Installed reactive Sync and Counters checks passed");
