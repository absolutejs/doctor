import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--linked-providers",
  {
    "@absolutejs/linked-providers":
      process.env.LINKED_PROVIDERS_SPEC ?? "0.1.3",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "linked.mjs"),
      `
import assert from "node:assert/strict";
import {createScopedLinkedResolver,reviewLinkedAccount,requireScopedResolver} from "@absolutejs/linked-providers";
const scope = {
  tenant: "t",
  ownerRef: "o",
  grantId: "g",
  bindingId: "b",
  externalAccountId: "e",
  purpose: "agent_action",
  requiredScopes: ["read"],
  connectorProvider: "gmail",
};
const grant = {
  id: "g",
  ownerRef: "o",
  authProviderKey: "google",
  providerFamily: "google",
  providerSubject: "s",
  status: "active",
  grantedScopes: ["read"],
  accessTokenCiphertext: "fixture",
  expiresAt: 1,
  createdAt: 1,
  updatedAt: 1,
};
const bindings = [
  {
    id: "b",
    grantId: "g",
    connectorProvider: "gmail",
    externalAccountId: "e",
    externalAccountType: "mailbox",
    status: "active",
    availableScopes: ["read"],
    createdAt: 1,
    updatedAt: 1,
  },
];
const review = {
  key: scope,
  expected: 0,
  actor: "admin",
  evidence: "ticket",
  grant,
  bindings,
  operation: "adopt",
};
const allow = async () => true;
async function fixture() {
  let state = null;
  const store = {
    durable: true,
    read: async () => structuredClone(state),
    commit: async (_, expected, next) => {
      if (expected !== (state?.revision ?? 0)) return false;
      state = structuredClone(next);
      return true;
    },
  };
  await reviewLinkedAccount(store, review, allow);
  return { scope, store, authorize: allow, now: () => 100, maxLeaseMs: 500 };
}

const f=await fixture();
const denied=createScopedLinkedResolver({...f, authorize:async({operation})=>operation!=="lease"});
const refused=await denied.resolveCredential(scope);
await assert.rejects(denied.getAccessToken(refused));
await assert.rejects(denied.reportFailure(refused,{code:"unauthorized"}));
assert.equal((await f.store.read(scope)).revision,1);
const started=Promise.withResolvers(),resume=Promise.withResolvers();
const r=createScopedLinkedResolver({...f,refresh:async g=>({...g,expiresAt:999}),authorize:async({operation})=>{
if(operation==="lease"){started.resolve();await resume.promise}return true}});
requireScopedResolver(r,"t");
assert.throws(()=>requireScopedResolver(r,"other"));
await assert.rejects(r.resolveCredential({...scope,ownerRef:"other"}));
const handle=await r.resolveCredential(scope);
const task=r.getAccessToken(handle);
await started.promise;
try {await assert.rejects(r.reportFailure(handle,{code:"unauthorized"}))}finally{resume.resolve()}
assert.equal((await task).expiresAt,600);
await assert.rejects(r.getAccessToken(handle));
await r.reportFailure(handle,{code:"unauthorized"});
const state=await f.store.read(scope);
assert.equal(state.revision,4);
assert.equal(state.grant.status,"revoked");
assert.equal(state.grant.accessTokenCiphertext,undefined);
assert.equal(state.bindings[0].status,"disconnected");
await assert.rejects(r.resolveCredential(scope));
`,
    );
    run(root, ["linked.mjs"]);
  },
);
console.log(
  "Linked Providers tenant boundaries, denied and pending leases, rotation and revocation passed",
);
