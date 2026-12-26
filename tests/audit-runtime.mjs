import assert from "node:assert/strict";
import * as artifacts from "@absolutejs/artifacts";
import * as attest from "@absolutejs/attest";
import * as audit from "@absolutejs/audit";
import * as postgres from "@absolutejs/audit-postgres";
import { auditObjectKey, createS3AuditSink } from "@absolutejs/audit-s3";

for (const create of [
  artifacts.createArtifactGeneratorRegistry,
  artifacts.createMemoryArtifactStore,
  artifacts.createMemoryArtifactAssetStore,
  artifacts.createArtifactService,
  artifacts.createArtifactTools,
]) {
  assert.throws(() => create({ synthetic: false }), /synthetic/);
}
const fixture = { synthetic: true };
const store = artifacts.createMemoryArtifactStore(fixture);
const registry = artifacts.defineArtifactRegistry({});
const service = artifacts.createArtifactService(fixture, { store, registry });
assert(
  artifacts.createArtifactTools(fixture, {
    service,
    ownerId: "local",
    createdBy: "worker",
  }).artifact_create,
);
const options = {
  authority: {
    durable: true,
    agency: { execute() {} },
    executor: "worker",
    agentId: "a",
    scopes: [],
  },
  store: { protected: true, transaction() {} },
  registry,
  blob: { pinExact() {}, inspectExactPin() {}, read() {}, release() {} },
  maintenance() {},
  identity() {},
  authorize() {},
  share() {},
  asset() {},
  grant() {},
  review() {},
};
assert(artifacts.managedArtifacts(options));
assert.throws(() =>
  artifacts.managedArtifacts({ ...options, store: { protected: false } }),
);
const identity = {
  issuer: "https://token.actions.githubusercontent.com",
  repository: "org/app",
  sha: "a".repeat(40),
  ref: "refs/heads/main",
  workflowPath: ".github/workflows/build.yml",
};
const plan = attest.createBlobSigningCommands({
  identity,
  artifactPath: "app",
});
assert.deepEqual(
  plan[1],
  attest.createBlobVerificationCommand({ identity, artifactPath: "app" }),
);
assert.throws(() =>
  attest.createBlobSigningCommands({ identity, artifactPath: " -flag" }),
);
assert.throws(() =>
  attest.defineGithubWorkflowIdentity({ ...identity, sha: "a".repeat(39) }),
);
const imageReference = "ghcr.io/org/app@sha256:" + "a".repeat(64);
assert.equal(
  attest.createImageVerificationCommands({ identity, imageReference }).length,
  3,
);
assert.throws(() =>
  attest.createImageVerificationCommands({
    identity,
    imageReference: "ghcr.io/org/app:latest",
  }),
);
const invocationUrl = "https://github.com/org/app/actions/runs/1";
assert.equal(
  attest.createSlsaProvenancePredicate({ identity, invocationUrl }).runDetails
    .metadata.invocationId,
  invocationUrl,
);
assert.throws(() =>
  attest.createSlsaProvenancePredicate({
    identity,
    invocationUrl: invocationUrl.replace("org", "another"),
  }),
);
const sink = audit.memorySink({ max: 1 });
const log = audit.createAudit({ sinks: [sink], clock: () => 0 });
assert.throws(() => audit.createAudit({ sinks: [] }));
assert.throws(() => audit.auditSinkDelivery(audit.bestEffort(sink)));
await log.append({ kind: "created" });
await log.close();
assert.equal(sink.list({ limit: 1 })[0].at, 0);
assert.throws(() => sink.append({ kind: "missing-time" }));
assert.throws(() => sink.list({ until: -1 }));
assert.throws(() => audit.consoleSink({ stream: "warn" }));
assert(postgres.getAuditPostgresSchemaSql({ table: "a".repeat(53) }));
assert.throws(() =>
  postgres.auditPostgresMigrationPlan({ table: "a".repeat(54) }),
);
assert.throws(() => postgres.createPostgresAuditSink({ sql() {} }));
const sql = Object.assign(() => [], { unsafe: (s) => s });
const native = postgres.createPostgresAuditSink({ sql, ensureSchema: false });
assert.deepEqual(await native.list({ limit: 10000 }), []);
await assert.rejects(native.list({ limit: 10001 }));
const db = {
  select() {
    return this;
  },
  from() {
    return this;
  },
  where() {
    return this;
  },
  orderBy() {
    return this;
  },
  limit() {
    return [];
  },
};
for (const make of [
  postgres.createDrizzleAuditSink,
  postgres.createBunSqlDrizzleAuditSink,
]) {
  const client = make({ db });
  assert.deepEqual(await client.list({ limit: 1000 }), []);
  await assert.rejects(client.list({ limit: 1001 }));
}
const delivery = { tenant: "t", destination: "d", eventId: "e" };
const n = 1025 - auditObjectKey(delivery).length;
assert.equal(
  auditObjectKey({ ...delivery, eventId: "a".repeat(n) }).length,
  1024,
);
assert.throws(() =>
  auditObjectKey({ ...delivery, eventId: "a".repeat(n + 1) }),
);
assert.throws(() =>
  createS3AuditSink({ put() {}, flushIntervalMs: 2147483648 }),
);
const sent = [];
const s3 = createS3AuditSink({
  flushIntervalMs: 0,
  maxBatchSize: 1,
  put(key, body) {
    sent.push([key, body]);
    if (sent.length === 1) throw Error("offline");
  },
  onPutError() {},
});
assert.throws(() => s3.append({ at: 8640000000000001, kind: "x" }));
await assert.rejects(s3.append({ at: 0, kind: "x" }));
const input = {
  actor: "tester",
  reason: "local",
  decision: "retry",
  reviewId: s3.pendingReview().reviewId,
};
await assert.rejects(s3.resolve({ ...input, reviewId: "stale" }));
await s3.resolve(input);
assert.deepEqual(sent[0], sent[1]);
await s3.close();
console.log("Five audit and artifact package runtime fixtures passed");
