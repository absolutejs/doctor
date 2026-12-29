import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--onchain",
  {
    "@absolutejs/onchain": process.env.ONCHAIN_SPEC ?? "0.2.3",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {createOnchain,localAdapter,edition} from "@absolutejs/onchain";
import {createOnchainHealthChecks} from "@absolutejs/onchain/health";
const open=()=>createOnchain(localAdapter({file:"state/ledger.json"}));
let oc=open();
const claim={seed:"__proto__",fact:"award",archetype:"constructor",maxSupply:2,soulbound:false};
assert.equal(await oc.owns(claim.seed),false);
const minted=await oc.claim("alice",claim);
assert.equal(edition(minted),"#1 of 2");
const owner=minted.owner;
minted.owner="edited";
(await oc.inventory("alice"))[0].soulbound=true;
const input={tokenId:minted.tokenId,reason:"gift",settlementRef:"__proto__"};
const first=await oc.transfer("alice","bob",input);
const saved={...first};
first.to="edited";
(await oc.provenance(input.tokenId))[0].sequence=9;
assert.deepEqual(await oc.transfer("alice","bob",input),saved);
assert.equal((await oc.provenance(input.tokenId))[0].sequence,1);
oc=open();
assert.equal(await oc.owns(claim.seed),true);
await assert.rejects(oc.claim("alice",claim),/already claimed/);
assert.deepEqual(await oc.transfer("alice","bob",input),saved);
await assert.rejects(oc.transfer("alice","carol",input),/settlement/);
assert.equal((await oc.inventory("bob"))[0].originOwner,owner);
assert.equal((await oc.provenance(input.tokenId)).length,2);
const second=await oc.claim("alice",{...claim,seed:"toString",soulbound:true});
assert.equal(second.serial,2);
await assert.rejects(oc.transfer("alice","bob",{...input,tokenId:second.tokenId,settlementRef:"2"}),/soulbound/);
await assert.rejects(oc.claim("alice",{...claim,seed:"third"}),/sold out/);
assert(createOnchainHealthChecks().length>0);
`,
    );
    run(root, ["check.mjs"]);
  },
);
console.log(
  "Onchain local ledger restart, edition, inventory, settlement retries and provenance passed",
);
