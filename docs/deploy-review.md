# Deployment and rollback review

Install `@absolutejs/deploy` 0.37.0 as a direct dependency. With Doctor 0.45
or an AbsoluteJS CLI using that engine, use `absolute-doctor --deploy --production` or
`absolute doctor --deploy --production`. The source review contacts no
servers, loads no project modules and changes no deployment state.

```ts
import { createDeployer, sshTarget } from "@absolutejs/deploy";

const deployer = createDeployer({
  appName: "catalog",
  source: { kind: "directory", root: "./app" },
  target: sshTarget({ host: "example.invalid", port: 22 }),
  verify: { kind: "http", url: "http://localhost:3000/ready" },
});
```

Removing the probe from this default pipeline fails a production check.
A TCP listener alone warrants review. Doctor checks literal ports, retries,
response codes and custom callbacks. Custom pipelines must run their own
verification after activation. Dynamic values remain unresolved. Metadata-only
mode skips this source review.

Doctor also checks local and SSH targets, file modes in `syncEnvToTarget`,
and archive creation, receipt and extraction options. Custom source exclusions
replace the defaults. Preserve the exclusions for credentials and deployment
metadata. Use `excludeNames` to exclude nested environment files in archives.
The scp fallback refuses filtered uploads. Use rsync for directory releases.

## Inspect an existing release candidate

Use the trusted build job's Ed25519 key to sign the UTF-8 bytes of
`JSON.stringify(signed)` with no whitespace or key reordering. The receipt
envelope contains `algorithm: "Ed25519"`, `signed`, and the base64 signature
in `signatureOfCompactJson`. Only sign after the required checks pass.
The signed body contains the following fields.

```ts
const signed = {
  commit, // full Git object ID
  tree, // exact source tree
  target: "production/catalog",
  environment: { mode: "production", configSha256 },
  platform: "linux",
  architecture: "x64",
  bun: Bun.version,
  artifact: { bytes, sha256 },
  logsSha256,
};
```

Include all build-affecting configuration in the binding. Use nonsecret
settings and opaque secret version IDs. Retain the private diagnostics file.
Obtain the expected binding and trusted public key independently of the
candidate. Never accept a public key supplied by the artifact. A command
receipt on its own cannot authenticate an artifact.

```ts
import { inspectDeploymentReadiness } from "@absolutejs/deploy";

const report = await inspectDeploymentReadiness({
  receipt,
  trustedPublicKey,
  expected: { commit, tree, target, environment, platform, architecture, bun },
  artifactPath,
  diagnosticsPath,
  observedAt, // oldest observation in Unix milliseconds
  migrations: { pending, failed, rollbackCompatible },
  rollback: {
    releaseId: previousId,
    record: await deployer.readReleaseMeta(previousId),
  },
});
await Bun.write("deploy.json", JSON.stringify(report));
```

Run `absolute doctor --deploy --evidence deploy.json` within one minute.
Only store the redacted summary in that file. Collect migration counts from
the target database's migration tooling. Confirm that the previous release
can run against the resulting schema. Use `migrations: "not-required"` only
for a deployment with no applicable migrations.

Deploy checks the signature, hashes the local artifact and diagnostics,
compares the expected binding and inspects the supplied rollback record.
Doctor validates and explains this summary. The summary itself is unsigned.
Keep verification in the trusted deployment job, verify the exact bytes
being activated and retain existing health, migration and recovery gates.
If a local build is unusable, CI can rebuild and check a fresh candidate.

A completed record does not prove that the old release still boots. Test
recovery and serialize deployments, rollbacks and pruning per target.
Deploy 0.35 refuses rollback to missing, malformed or incomplete records.
Its default prepare step also refuses an existing release directory.
Pruning retains the active release even when rollback made it older than
the retention window. A dry run skips target mutations by the built-in
pipeline. Resume can read metadata and user-provided hooks still execute.

The packed consumer test in `tests/deploy-consumer.mjs` covers both entry
points, invalid and dynamic options, a signed fixture, malformed evidence
and expired observations. Deploy's tests cover corruption, local rollback,
pruning, key substitution, migration incompatibility and diagnostic drift.

## Verified deployments

Use the [verified prebuilt API](https://github.com/absolutejs/deploy#verified-prebuilt-deployments)
for archive activation. Doctor checks the dedicated root, repository, target,
manager operations, trusted evidence resolver and health callback. Pin the SSH
host using knownHosts. A dynamic value needs review at runtime. Keep the
signed readiness and Attest checks in the controller.

Test recovery with a failing restart, an old process answering a health probe
and a modified standby directory. Require reviewed migration for legacy roots.
Check failure evidence and retry only after reconciling an interrupted attempt.

Run `bun tests/deploy-consumer.mjs` with the standalone engine. Run with
`ABSOLUTE_SPEC=0.20.0-beta.567 DOCTOR_OVERRIDE=1` to simulate updating the engine
pin in an isolated CLI fixture. Omit the override when testing the real update.
