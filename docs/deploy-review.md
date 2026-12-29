# Deployment and rollback review

Install `@absolutejs/deploy` 0.40.3 as a direct dependency. Run `absolute-doctor --deploy --production` with Doctor 0.147.0 or later. With an AbsoluteJS CLI using that engine, run `absolute doctor --deploy --production`. The source review contacts no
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

## Package-owned checks

The package provider inspects both release artifact entry points, ordinary deployments and the verified deployer. Use `absolute-doctor --deploy --production` for the host's additional readiness checks. An accepted configuration cannot authorize activation.

### Before uploading

- Choose a staged source with a package manifest. Use relative paths in `exclude` and bare names such as `.env` and `.env.*` in `excludeNames` for nested files. Compression levels range from 1 to 9.
- Bind the transfer to a positive byte count and a lowercase SHA-256 digest from the trusted build. The default receive limit is 2 GiB. Extract into a dedicated directory. A matching digest alone does not identify the builder or satisfy receipt verification.
- Use release IDs of up to 64 ASCII characters beginning with a letter or digit. Subsequent characters can also include a period, underscore or hyphen. The same constraint applies to resume, rollback and recovery IDs.

### Before activation

An ordinary deployment needs a directory source, target and application name. Configure an HTTP, TCP or custom readiness check. A TCP listener cannot establish application health. A dry run skips pipeline steps. Retention accepts a nonnegative integer, including zero.

The verified deployer needs an absolute dedicated root, target identity, resolver, health readback and process manager with reload and stop. Check the operator and reason on first deployment approvals, migrations and recovery retries. Live evidence must still establish the source, runtime, environment, diagnostics, artifact, migration and recovery state.

### Verification

Run `bun tests/deep-audits.mjs deploy` after building Doctor. The [consumer](../tests/deploy-consumer.mjs) checks configuration, readiness evidence and receipt handling, then creates an archive, independently hashes it, rejects a bad digest without replacing an existing file and extracts the verified transfer. It checks nested environment exclusion, cleanup, dry-run behavior, disposal, retention, release IDs and approval rejection with zero target calls. It performs no production operation. Cloud provisioning, DNS and mobile publishing are outside this review.
