import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--pwa",
  { "@absolutejs/pwa": process.env.PWA_SPEC ?? "0.21.5" },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {createWebAppManifest,createWebPush,pushServiceWorker} from "@absolutejs/pwa";
import {canInstall,configurePwaPush,configurePwaSync,initInstallPrompt,onInstallable,promptInstall} from "@absolutejs/pwa/client";
import {createWebPushDispatchAdapter} from "@absolutejs/pwa/dispatch";
assert.equal(createWebAppManifest({name:"Fixture",shortName:"Demo",icons:[]}).short_name,"Demo");
assert.equal((await configurePwaSync()).configured,false);
assert.equal((await configurePwaPush({applicationServerKey:"fixture"})).configured,false);
const sender=createWebPush();
assert.equal(sender.isConfigured(),false);
assert.throws(()=>createWebPushDispatchAdapter(sender,{platform:"webpush"}));
assert.throws(()=>createWebPush({origins:["http://push.invalid"]}));
assert.throws(()=>pushServiceWorker({actionRoutes:{save:"//external.invalid"}}));
const handlers=new Map();
const worker=pushServiceWorker({sync:true,offline:{fallback:"/offline"},actionRoutes:{save:"/save"}});
let skipped=0;
new Function("self","const globalThis=self;"+worker)({addEventListener:(name,fn)=>handlers.set(name,[...(handlers.get(name)??[]),fn]),skipWaiting(){skipped++}});
for(const name of ["push","fetch","sync","message"])assert(handlers.has(name));
for(const handler of handlers.get("message"))handler({data:"SKIP_WAITING"});
assert.equal(skipped,1);
globalThis.window=new EventTarget();
const states=[];
const stop=onInstallable(value=>states.push(value));
initInstallPrompt({suppressBrowserPrompt:true});
let calls=0;
function signal(outcome,fail=false){
 const event=Object.assign(new Event("beforeinstallprompt",{cancelable:true}),{prompt:async()=>{calls++;if(fail)throw Error("cancelled")},userChoice:Promise.resolve({outcome})});
 window.dispatchEvent(event);
 assert(event.defaultPrevented);
}
signal("accepted");
const first=promptInstall();
assert.equal(await promptInstall(),false);
assert.equal(calls,1);
signal("dismissed");
assert(await first);
assert(canInstall());
assert.equal(await promptInstall(),false);
signal("accepted");
const installing=promptInstall();
window.dispatchEvent(new Event("appinstalled"));
assert(await installing);
signal("dismissed",true);
await assert.rejects(promptInstall(),/cancelled/);
assert.equal(canInstall(),false);
stop();
assert.deepEqual(states,[true,false,true,false,true,false,true,false]);
`,
    );
    run(root, ["check.mjs"]);
  },
);
console.log(
  "PWA installed worker handlers, dispatch refusal, SSR and one-shot install lifecycle passed",
);
