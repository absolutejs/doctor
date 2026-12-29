import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--onchain-base",
  {
    "@absolutejs/onchain-base": process.env.ONCHAIN_BASE_SPEC ?? "0.0.8",
    "@absolutejs/onchain": "0.2.1",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {createOnchain} from "@absolutejs/onchain";
import {baseAdapter} from "@absolutejs/onchain-base";
import {manifest} from "@absolutejs/onchain-base/manifest";
const impl=manifest.implements[0];
assert.deepEqual(impl.requires.env.map(e=>e.key),["GITHUB_TOKEN"]);
assert.equal(impl.requires.env[0].optional,true);
assert(!impl.wiring.code.includes("PRIVATE_KEY"));
let calls=0,status=200;
const base=baseAdapter({githubToken:"fixture",fetch:async(url,init)=>{
 calls++;
 assert.equal(url,"https://api.github.com/repos/org/demo.app/commits/abcdef1");
 assert.equal(init.headers.authorization,"Bearer fixture");
 assert(init.signal);
 return new Response(null,{status});
}});
const app=createOnchain(base);
const input={fact:"github:commit:org/demo.app@abcdef1",subject:"local",archetype:"badge",seed:"seed",issuedAt:1};
await assert.rejects(app.claim("fixture",input),{onchainFailure:"configuration"});
await assert.rejects(base.attester.attest({...input,fact:"github:commit:org/extra/app@abcdef1"}),{onchainFailure:"refused"});
assert.equal(calls,0);
for(const [code,kind] of [[200,"configuration"],[202,"protocol"],[204,"protocol"],[404,"refused"],[422,"refused"],[401,"credentials"],[403,"permission"],[429,"busy"],[503,"down"]]){
 status=code;
 await assert.rejects(base.attester.attest(input),{onchainFailure:kind});
}
assert.equal(calls,9);
`,
    );
    run(root, ["check.mjs"]);
  },
);
console.log(
  "Onchain Base manifest, local adapter composition and injected GitHub responses passed",
);
