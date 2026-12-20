import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--secrets",
  {
    "@absolutejs/secrets": process.env.SECRETS_SPEC ?? "0.11.0",
    "@absolutejs/agency": "0.8.0",
    "drizzle-orm": "1.0.0-rc.6",
  },
  ({ check, run, root }) => {
    const imports = `import {createSecretBroker,envAdapter,encryptedFileAdapter,defineSecretOverlapRotation} from "@absolutejs/secrets"
import {createCredentialOperationBroker as operations, createPostgresCredentialGrantStore as postgres,credentialSecretPath} from "@absolutejs/secrets/agent"
`;
    const bad =
      imports +
      `
createSecretBroker({adapter:envAdapter({prefix:""}),cacheTtlMs:-1})
encryptedFileAdapter({path:"file",key:{type:"passphrase",passphrase:"PRIVATE_MARKER"}})
defineSecretOverlapRotation({currentVersion:2,previousVersion:1,overlapExpiresAt:10,verifiedAt:10})
credentialSecretPath({tenantId:"../PRIVATE_MARKER",secretName:"mail"})
const store=postgres({namespace:"PRIVATE_MARKER!",client:db})
store.put({tenantId:"tenant",maximumUses:0,allowedOrigins:["http://PRIVATE_MARKER"]})
const op=operations({secrets,store,providers:[{provider:"demo",operations:{send}}]})
op.request({actor:{agentId:"agent",userId:"user"},destination:"http://PRIVATE_MARKER",operation:"send"})
`;
    const rows = check(bad, ["--secrets", "--production"], 1);
    for (const text of [
      "cacheTtlMs",
      "passphrases",
      "precede expiry",
      "tenantId",
      "namespace",
      "maximumUses",
      "allowedOrigins",
      "project",
      "destination",
      "idempotencyKey",
      "prefix",
    ])
      assert(
        rows.some((row) => row.detail.includes(text)),
        text + JSON.stringify(rows),
      );
    assert(
      !check(bad, ["--secrets", "--metadata-only"]).some((c) =>
        c.detail.includes("passphrases"),
      ),
    );
    const ok = check(
      imports +
        `
const store=postgres({namespace:"grants",client:db})
const op=operations({secrets,store,providers:[{provider:"demo",operations:{send},project:r=>r.ok}]})
op.request({actor:{organizationId:"org",agentId:"agent",userId:"user"},tenantId:"tenant",grantId:"g",idempotencyKey:"key",destination:"https://example.org/send",operation:"send"})
defineSecretOverlapRotation({currentVersion:2,previousVersion:1,overlapExpiresAt:20,verifiedAt:10})
credentialSecretPath({tenantId:"tenant",organizationId:"org",secretName:"mail"})
`,
    );
    assert(
      ok.some(
        (c) =>
          c.source?.api === "createCredentialOperationBroker.request" &&
          c.status === "ok",
      ),
      JSON.stringify(ok),
    );
    run(root, [
      "-e",
      'import {credentialSecretPath} from "@absolutejs/secrets/agent";if(credentialSecretPath({tenantId:"t",organizationId:"o",secretName:"k"})!=="tenants/t/organizations/o/k")throw Error()',
    ]);
    console.log("Secrets checks passed");
  },
);
