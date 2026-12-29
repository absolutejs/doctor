import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";

withConsumer(
  "--deploy",
  {
    "@absolutejs/deploy": process.env.DEPLOY_SPEC ?? "0.40.3",
    "@absolutejs/health": "0.7.0",
    "@absolutejs/attest": "0.3.0",
    "@absolutejs/compliance": "0.13.0",
  },
  ({ root, check, run }) => {
    const prefix = `
 import {createDeployer as deploy,sshTarget,localTarget} from "@absolutejs/deploy";
 import {syncEnvToTarget} from "@absolutejs/deploy/env";
 import {createReleaseArtifact,receiveReleaseArtifact,extractReleaseArtifact} from "@absolutejs/deploy/release-artifact";
 `;
    const scan = (body, exit = 0, flags = ["--deploy", "--production"]) =>
      check(prefix + body, flags, exit).filter((c) => c.source);
    const base =
      "appName:'demo',target:sshTarget({host:'example.invalid'}),source:{kind:'directory',root:'app'}";
    const ok = scan(
      "deploy({" +
        base +
        ",verify:{kind:'http',url:'https://example.invalid/health'}})",
    );
    assert(
      ok.some((c) => c.source.api === "createDeployer" && c.status === "ok"),
      JSON.stringify(ok),
    );
    assert(
      scan("deploy({" + base + "})", 1).some((c) =>
        c.detail.includes("readiness probe"),
      ),
    );
    assert(scan("deploy(options)").some((c) => c.status === "skip"));
    assert(
      scan(
        "deploy({" + base + ",verify:{kind:'custom',check:async()=>true}})",
      ).some((c) => c.source.api === "createDeployer" && c.status === "ok"),
    );
    const bad = scan(
      `
 deploy({${base},env:{NODE_ENV:'development'},verify:{kind:'http',url:'https://PRIVATE_MARKER@example.invalid',retries:-1}});
 deploy({${base},verify:{kind:'tcp',host:'localhost',port:65536}});
 deploy({${base},verify:{kind:'custom',check:false}});
 localTarget({root:''});
 sshTarget({host:'',port:0});
 receiveReleaseArtifact({destination:'file',expectedSha256:'PRIVATE_MARKER',expectedBytes:10,maxBytes:2,stream:body});
 createReleaseArtifact({sourceRoot:'.',releaseId:'../bad',compressionLevel:10});
 extractReleaseArtifact({archivePath:'file',destination:'/'});
 syncEnvToTarget({remotePath:'',mode:'wrong',target},values);
 `,
      1,
    );
    for (const field of [
      "NODE_ENV",
      "verify.url",
      "retries",
      "verify.port",
      "verify.check",
      "root",
      "host",
      "SHA-256",
      "upload limit",
      "releaseId",
      "compressionLevel",
      "dedicated",
      "remotePath",
      "octal",
    ])
      assert(
        bad.some((c) => c.status === "fail" && c.detail.includes(field)),
        field + JSON.stringify(bad),
      );
    assert.equal(
      scan("deploy({})", 0, ["--deploy", "--metadata-only"]).length,
      0,
    );
    assert(
      scan("sshTarget({host:'example.invalid',rsync:false})").some(
        (c) => c.status === "warn",
      ),
    );
    const verified =
      'import {createVerifiedDeployer as secure} from "@absolutejs/deploy/verified";\n';
    const cfg =
      "appName:'web',target,organization:'org',repository:'org/web',targetId:'box',environment:'test',rootPath:'/srv/web',processManager,resolve,healthyRelease";
    const checks = check(verified + "secure({" + cfg + "})", ["--deploy"]);
    assert(
      checks.some((c) => c.detail.includes("both receipts")),
      JSON.stringify(checks),
    );
    const badPolicy =
      verified +
      "secure({appName:'bad',rootPath:'../PRIVATE_MARKER',processManager:{stop:false}})";
    const denied = check(badPolicy, ["--deploy"], 1);
    assert(
      denied.some(
        (c) =>
          c.status === "fail" &&
          c.detail.includes("rootPath") &&
          c.detail.includes("healthyRelease") &&
          c.detail.includes("processManager.stop"),
      ),
      JSON.stringify(denied),
    );
    assert(
      !check(badPolicy, ["--deploy", "--metadata-only"]).some((c) =>
        c.detail.includes("healthyRelease"),
      ),
    );
    assert(
      check(prefix + "sshTarget({host:'example.invalid'})", [
        "--deploy",
        "--production",
      ]).some((c) => c.detail.includes("Pin the SSH")),
    );
    run(root, [
      "-e",
      'import {createVerifiedDeployer} from "@absolutejs/deploy/verified";if(typeof createVerifiedDeployer!=="function")throw Error()',
    ]);
    const report = JSON.parse(
      run(root, [
        "-e",
        `
 import {inspectDeploymentReadiness} from "@absolutejs/deploy";
 import {generateKeyPairSync,sign,createHash} from "node:crypto";
 const {privateKey,publicKey}=generateKeyPairSync("ed25519");
 const hash=v=>createHash("sha256").update(v).digest("hex");
 await Bun.write("artifact","app");await Bun.write("private","PRIVATE_MARKER");
 const expected={commit:"a".repeat(40),tree:"b".repeat(40),target:"prod",environment:{flag:"PRIVATE_MARKER"},bun:Bun.version,platform:process.platform,architecture:process.arch};
 const signed={...expected,artifact:{bytes:3,sha256:hash("app")},logsSha256:hash("PRIVATE_MARKER")};
 const data=await inspectDeploymentReadiness({observedAt:Date.now(),expected,receipt:{algorithm:"Ed25519",signed,signatureOfCompactJson:sign(null,Buffer.from(JSON.stringify(signed)),privateKey).toString("base64")},trustedPublicKey:publicKey.export({type:"spki",format:"pem"}),artifactPath:"artifact",diagnosticsPath:"private",migrations:{pending:0,failed:0,rollbackCompatible:true},rollback:{releaseId:"old",record:{releaseId:"old",status:"completed",startedAt:1,endedAt:2,completedSteps:["verify"]}}});
 console.log(JSON.stringify(data));
 `,
      ]),
    );
    assert(!JSON.stringify(report).includes("PRIVATE_MARKER"));
    function evidence(changes, exit, detail) {
      writeFileSync(
        join(root, "deploy.json"),
        JSON.stringify({ ...report, ...changes, extra: "PRIVATE_MARKER" }),
      );
      const c = check("", ["--deploy", "--evidence", "deploy.json"], exit).find(
        (c) => c.id.endsWith("/evidence/deployment-readiness"),
      );
      assert(c?.detail.includes(detail), JSON.stringify(c));
    }
    evidence({}, 1, "migrations");
    evidence({ migration: "ready" }, 1, "canary");
    evidence(
      {
        migration: "ready",
        migrationSafety: {
          backup: true,
          restored: true,
          reconciled: true,
          read: true,
          write: true,
          revision: true,
          checkedAt: Date.now(),
          expiresAt: Date.now() + 60000,
          attempt: "fixture",
        },
      },
      0,
      "signed build",
    );
    for (const [key, msg] of Object.entries({
      signature: "signature",
      artifact: "artifact",
      environment: "target",
      source: "source tree",
      runtime: "Bun",
      diagnostics: "private",
      recovery: "retained",
    }))
      evidence({ [key]: false }, 1, msg);
    evidence({ migration: "blocked" }, 1, "migrations");
    evidence({ migration: "not-required" }, 0, "no migrations");
    evidence({ signature: "true" }, 1, "valid local report");
    evidence({ observedAt: 1 }, 1, "expired");
    run(root, [
      "-e",
      `
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createReleaseArtifact, createDeployer} from "@absolutejs/deploy";
import {receiveReleaseArtifact, extractReleaseArtifact} from "@absolutejs/deploy/release-artifact";
import {createVerifiedDeployer} from "@absolutejs/deploy/verified";
await Bun.write("src/package.json","{}");
await Bun.write("src/app/file.txt","fixture");
await Bun.write("src/app/.env","excluded");
const artifact=await createReleaseArtifact({sourceRoot:"src",releaseId:"test-1",excludeNames:[".env"],compressionLevel:1});
try{
 const {bytes,sha256}=artifact.metadata;
 assert.equal(createHash("sha256").update(await artifact.file.bytes()).digest("hex"),sha256);
 const receive=(expectedSha256)=>receiveReleaseArtifact({destination:"incoming/app.tgz",stream:artifact.file.stream(),expectedBytes:bytes,expectedSha256});
 await Bun.write("incoming/app.tgz","prior");
 await assert.rejects(receive("0".repeat(64)),/integrity/);
 assert.equal(await Bun.file("incoming/app.tgz").text(),"prior");
 assert.deepEqual(await receive(sha256),{bytes,sha256});
 await extractReleaseArtifact({archivePath:"incoming/app.tgz",destination:"staged"});
 assert.equal(await Bun.file("staged/app/file.txt").text(),"fixture");
 assert.equal(await Bun.file("staged/app/.env").exists(),false);
}finally{await artifact.dispose()}
assert.equal(await Bun.file(artifact.path).exists(),false);
let calls=0;
const blocked=async()=>{calls++;throw new Error("Target must remain offline")};
const target={description:"local fixture",exec:blocked,upload:blocked};
const client=createDeployer({appName:"demo",source:{kind:"directory",root:"src"},target});
const plan=await client.deploy({dryRun:true});
assert(plan.steps.length>0&&plan.steps.every(step=>step.skipped));
await assert.rejects(client.prune({keep:-1}),/retention/);
await assert.rejects(client.rollback("../bad"),/Release id/);
await client.dispose();
await assert.rejects(client.deploy({dryRun:true}),/disposed/);
const verified=createVerifiedDeployer({appName:"demo",rootPath:"/srv/demo",organization:"org",repository:"org/repo",environment:"production",targetId:"test",target,processManager:{reload:blocked,stop:blocked},resolve:blocked,healthyRelease:blocked});
await assert.rejects(verified.migrateCurrent("v1",{operator:"fixture",reason:" "}),/operator and reason/);
await assert.rejects(verified.retryRecovery("../bad",{operator:"fixture",reason:"test"}),/Release id/);
assert.equal(calls,0);
`,
    ]);
    console.log(
      "Deployment archive, configuration, receipts and rollback checks passed",
    );
  },
);
