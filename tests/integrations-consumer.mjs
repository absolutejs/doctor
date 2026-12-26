import assert from "node:assert/strict";
import { join } from "node:path";
import { writeFileSync, readFileSync } from "node:fs";
import { withConsumer } from "./consumer.mjs";
import coverage from "../docs/coverage.json" with { type: "json" };
import { clientCases } from "./clientCases.ts";
import cases from "./integrationCases.ts";
import reviews from "../docs/reviews.json" with { type: "json" };

const pkg = (path) => "@absolutejs/" + path.split("/")[0];
const names = [...new Set(cases.map(([path]) => pkg(path)))];
const metadata = reviews
  .filter((g) => g.test === "integrations-consumer.mjs")
  .flatMap((g) => g.packages.map((p) => pkg(p.split("@")[0])));
const pins = Object.fromEntries(
  [...new Set([...names, ...metadata])].map((name) => [
    name,
    coverage.find((r) => r.name === name).version,
  ]),
);
withConsumer("--browser-session", pins, ({ root, run }) => {
  for (const [path] of cases) {
    const name = pkg(path);
    const { exports } = JSON.parse(
      readFileSync(join(root, "node_modules", name, "package.json"), "utf8"),
    );
    const sub = "." + ("@absolutejs/" + path).slice(name.length);
    assert(exports[sub], name + " missing " + sub);
  }
  const script = `
 import {runDiagnostics} from "@absolutejs/doctor";
 import {writeFileSync} from "node:fs";
 const cases=${JSON.stringify(cases)};
 const checks=[];
 // Keep each scan below the shared source finding cap.
 for(let i=0;i<cases.length;i+=8){
  const batch=cases.slice(i,i+8);
  const packages=[...new Set(batch.map(([path])=>"@absolutejs/"+path.split("/")[0]))];
  const code=batch.map(([path,api,good,bad],j)=>
   'import {'+api+' as f'+j+'} from "@absolutejs/'+path+'"; f'+j+'('+good+'); f'+j+'('+bad+');'
  ).join("\\n");
  writeFileSync("app.ts",code+'\\nthrow Error("NEVER_EXECUTE")');
  const report=await runDiagnostics({packages,production:true,envKeys:[]});
  if(JSON.stringify(report).includes("PRIVATE_MARKER"))throw Error("Input disclosed");
  checks.push(...report.checks.filter(c=>c.id.includes("/inputs/")));
 }
 const methods=[...${JSON.stringify(clientCases)},
  ["calendar/google","createGoogleCalendarReader","listEvents","{pageToken:'next',syncToken:'cursor'}","{syncToken:'cursor',timeMax:'2025-01-01T00:00:00Z'}"],
  ["calendar/google","createGoogleCalendarWatchClient","watchEvents","{address:'https://host.example/hook',id:'watch',token:'abc',ttlSeconds:60}","{address:'http://host.example/hook',id:'watch',token:'abc'}"],
  ["calendar/providers","createCalendarPublisher","publish","{title:'Event',key:'11111111-1111-1111-1111-111111111111',date:'2026-01-02'}","{title:'Event',key:'bad',date:'2026-01-02'}"],
  ["commerce-wishes","createWishesPayment","verifySale","{orderId:'ord1',amountCents:5}","{orderId:'ord1',amountCents:-1}"],
  ["audience-audiense","audienseSource","affinities","{id:'r',meta:{baselineId:'b'}}","{id:'r',meta:{baselineId:''}}"],
  ["tour","useTourActions","register","'welcome',()=>{}","'welcome',false"],
  ["tour","useTourConditions","registerAll","{ready:()=>true}","{ready:true}"],
  ["insights/browser","createBrowserTracker","track","'active',{ok:true}","'active',{data:{}}"],
  ["vulnerabilities-witness","createEvidenceWitnessService","maintain","{maxKeyAgeMs:10}","{maxKeyAgeMs:0}"],
  ["browser-session","createBrowserSessionPool","create","'a',{ownerId:'a',resourceRef:'r',accountRef:'b',serviceOrigin:'https://app.example'}","'PRIVATE_MARKER',{ownerId:'a',resourceRef:'r',accountRef:'b',serviceOrigin:'https://app.example'}"],
  ["job-sources","createJobSource","list","{provider:'lever',region:'eu',board:'a'}","{provider:'ashby',region:'eu',board:'a'}"],
  ["hcss","createHcssClient","jobs","'00000000-0000-0000-0000-000000000000'","'PRIVATE_MARKER'"],
  ["quickbooks","createQuickBooksClient","createBill",cases.find(c=>c[1]==="billPayload")[2]+",'request-1'","bill,'invalid id'"],
  ["procore","createProcoreClient","createDeliveryLog","'1','2',"+cases.find(c=>c[1]==="deliveryLogPayload")[2],"'1','2',{}"]
 ];
 for(let offset=0;offset<methods.length;offset+=8){
 const batch=methods.slice(offset,offset+8);
 const methodCode=batch.map(([pkg,factory,method,good,bad],i)=>
   'import {'+factory+' as make'+i+'} from "@absolutejs/'+pkg+'";const c'+i+'=make'+i+'(config);c'+i+'.'+method+'('+good+');c'+i+'.'+method+'('+bad+');'
 ).join("\\n");
 writeFileSync("app.ts",methodCode);
 const clientReport=await runDiagnostics({packages:[...new Set(batch.map(([pkg])=>"@absolutejs/"+pkg.split("/")[0]))],production:true,envKeys:[]});
 if(JSON.stringify(clientReport).includes("PRIVATE_MARKER"))throw Error("Method input disclosed");
 for(const [pkg,factory,method] of batch){
   const matches=clientReport.checks.filter(c=>c.source?.from==="@absolutejs/"+pkg&&c.source?.api===factory+"."+method);
   if(matches.map(c=>c.status).join(",")!=="ok,fail")throw Error("Client method "+factory+"."+method+" "+JSON.stringify(matches));
 }
 }
 const metadata=await runDiagnostics({packages:${JSON.stringify(Object.keys(pins))},metadataOnly:true,envKeys:[]});
 if(!metadata.checks.some(c=>c.id==="@absolutejs/renown/cli/renown"&&c.status==="ok"))throw Error("Missing Renown CLI");
 // Renown has an installed command and no source handlers. Doctor scans this fixture itself.
 const unrelated=await runDiagnostics({packages:["@absolutejs/renown"]});
 console.log(JSON.stringify({checks,methodCount:methods.length,manifests:metadata.checks.filter(c=>c.id.endsWith("/manifest")&&c.status==="ok").map(c=>c.package),leaked:[...metadata.checks,...unrelated.checks].some(c=>c.source)}));
 `;
  writeFileSync(join(root, "check.mjs"), script);
  const { checks, methodCount, manifests, leaked } = JSON.parse(
    run(root, ["check.mjs"]),
  );
  assert(!leaked);
  assert.deepEqual(manifests.sort(), Object.keys(pins).sort());
  for (const [path, name, , , expected = "ok"] of cases) {
    const found = checks.filter(
      (c) => c.source.from === "@absolutejs/" + path && c.source.api === name,
    );
    assert.deepEqual(
      found.map((c) => c.status),
      [expected, "fail"],
      name + " " + JSON.stringify(found.map((c) => c.detail)),
    );
  }
  console.log(
    "Verified",
    cases.length,
    "import pairs,",
    methodCount,
    "method pairs and",
    manifests.length,
    "package manifests",
  );
});
