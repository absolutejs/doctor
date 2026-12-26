// Exercise only the pinned packages' local validators in a disposable consumer.
// No application source is loaded and the clients never perform a request.
import { withConsumer } from "./consumer.mjs";
import coverage from "../docs/coverage.json" with { type: "json" };
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const clients = [
  "browser-session",
  "job-sources",
  "hcss",
  "procore",
  "quickbooks",
  "vulnerabilities-ubuntu",
];
const pins = Object.fromEntries(
  [...clients, "vulnerabilities", "vulnerabilities-osv"].map((pkg) => {
    const name = "@absolutejs/" + pkg;
    return [name, coverage.find((r) => r.name === name).version];
  }),
);
withConsumer("--browser-session", pins, ({ root, run }) => {
  writeFileSync(
    join(root, "contracts.mjs"),
    `
import assert from "node:assert/strict";
import {createBrowserSessionPool} from "@absolutejs/browser-session";
import {createHcssClient} from "@absolutejs/hcss";
import {createJobSource,validateJobBoard} from "@absolutejs/job-sources";
import {deliveryLogPayload} from "@absolutejs/procore";
import {createQuickBooksClient,billPayload} from "@absolutejs/quickbooks";
import {createUbuntuAdapter, normalizeUbuntuOsvAdvisory, canonicalUbuntuOsvUrl} from "@absolutejs/vulnerabilities-ubuntu";
import {normalizeOsvAdvisory} from "@absolutejs/vulnerabilities-osv";
let called=false;
function blocked(){called=true;throw Error("Unexpected callback")}
const pool={launch:blocked,authorize:blocked};
for(const limits of [{maximumSessions:1,lifetimeMs:1000},{maximumSessions:20,lifetimeMs:3600000}]){
 const instance=createBrowserSessionPool({...pool,...limits});
 assert.equal(instance.metrics().capacity,limits.maximumSessions);
 await instance.stop();
}
for(const limits of [{maximumSessions:21},{lifetimeMs:999},{lifetimeMs:3600001}])assert.throws(()=>createBrowserSessionPool({...pool,...limits}));
const hcss={clientSecret:"test",clientId:"a".repeat(4096),fetch:blocked};
createHcssClient(hcss);
assert.throws(()=>createHcssClient({...hcss,clientId:hcss.clientId+"b"}));
const limits={maxPages:100,maxJobs:10000,maxResponseBytes:33554432,timeoutMs:120000};
createJobSource({...limits,fetch:blocked});
for(const [key,value] of Object.entries(limits))assert.throws(()=>createJobSource({fetch:blocked,[key]:value+1}));
validateJobBoard({provider:"lever",board:"demo",region:"eu"});
assert.throws(()=>validateJobBoard({provider:"ashby",board:"demo",region:"eu"}));
const client={environment:"production",accessToken:blocked,fetch:blocked};
createQuickBooksClient({...client,realmId:"123"});
assert.throws(()=>createQuickBooksClient({...client,realmId:"tenant"}));
const bill={vendorId:"12",documentNumber:"A4",date:"2024-02-29",currency:"USD",note:"",lines:[{accountId:"1",amount:"1.00",description:""}]};
billPayload(bill);
assert.throws(()=>billPayload({...bill,date:"2025-02-29"}));
assert.throws(()=>billPayload({...bill,lines:[]}));
const log={contents:"box",trackingNumber:"1",comments:"",deliveryFrom:"",date:"2025-02-28",timeHour:23,timeMinute:59};
deliveryLogPayload(log);
assert.throws(()=>deliveryLogPayload({...log,timeHour:24}));
assert.throws(()=>deliveryLogPayload({...log,timeMinute:60}));
const component={ecosystem:"Ubuntu:24.04",name:"demo",version:"1"};
assert.equal(createUbuntuAdapter({components:[component],fetch:blocked}).descriptor.id,"ubuntu");
assert.throws(()=>createUbuntuAdapter({components:[],fetch:blocked}));
for(const invalid of [{ecosystem:"Other"},{version:""},{name:" "}]){
  assert.throws(()=>createUbuntuAdapter({components:[{...component,...invalid}],fetch:blocked}));
}
const modified="2025-01-01T00:00:00Z";
const advisory={id:"USN-0000-0",modified,aliases:["demo","demo"]};
const raw=normalizeOsvAdvisory(advisory,{fetchedAt:modified});
const ubuntu=normalizeUbuntuOsvAdvisory(advisory,modified);
assert.deepEqual(ubuntu.aliases,raw.aliases);
assert.equal(ubuntu.contract,raw.contract);
assert.equal(ubuntu.source.name,"ubuntu");
assert.equal(ubuntu.source.url,canonicalUbuntuOsvUrl(advisory.id));
assert(ubuntu.source.url.endsWith("/usn/USN-0000-0.json"));
assert.throws(()=>normalizeUbuntuOsvAdvisory({...advisory,modified:"bad"},modified));
assert.equal(called,false);
`,
  );
  run(root, ["contracts.mjs"]);
  console.log(
    "Verified offline contracts for",
    clients.length,
    "pinned clients",
  );
});
