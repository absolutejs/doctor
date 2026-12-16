import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const pack = (name, v) =>
  process.env.LIVE_PACKS
    ? "file:" + process.env.LIVE_PACKS + "/" + name + ".tgz"
    : v;
withConsumer(
  "--sync",
  {
    "@absolutejs/sync": pack("sync", "4.1.0"),
    elysia: "2.0.0-rc.1",
    "@absolutejs/engagement": pack("core", "0.0.14"),
    "@absolutejs/engagement-apollo": pack("apollo", "0.0.20"),
    "@absolutejs/engagement-moltsets": pack("moltsets", "0.0.3"),
    "@absolutejs/discover": pack("discover", "0.3.4"),
    "@absolutejs/dataset-gleif": "0.0.4",
    "@absolutejs/dataset-github": "0.0.3",
  },
  ({ root, check }) => {
    const flags = ["--sync", "--evidence", "report.json"];
    const report = {
      kind: "replica-roundtrip",
      contract: 1,
      package: "@absolutejs/sync",
      outcome: "complete",
      received: 2,
      expected: 2,
      duplicates: 0,
      unexpected: 0,
      remoteRuntimes: 2,
    };
    function snapshot(change, status) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({ ...report, observedAt: Date.now(), ...change }),
      );
      const checks = check("", flags, status === "fail" ? 1 : 0);
      assert.equal(
        checks.find((c) => c.id.endsWith("/evidence/roundtrip"))?.status,
        status,
      );
    }
    snapshot({}, "ok");
    snapshot({ remoteRuntimes: 1 }, "warn");
    for (const change of [
      { observedAt: Date.now() - 70000 },
      { observedAt: Date.now() + 60000 },
      { received: 1, remoteRuntimes: 1 },
      { duplicates: 1 },
      { unexpected: 1 },
      { outcome: "disconnected" },
      { outcome: "PRIVATE_MARKER" },
      { package: "wrong" },
      { expected: -1 },
      { received: 3 },
      { extra: "PRIVATE_MARKER".repeat(500) },
    ])
      snapshot(change, "fail");
    const discover =
      "import {discoverContacts as find,discoverContactsWithEvidence as run} from '@absolutejs/discover'; import {gleifSource} from '@absolutejs/dataset-gleif'; import {githubSource} from '@absolutejs/dataset-github';";
    const diagnose = (code, exit = 0) =>
      check(discover + code, ["--discover"], exit);
    const pipeline = (code, status) =>
      assert.equal(
        diagnose(code, status === "fail" ? 1 : 0).find((c) =>
          c.id.endsWith("/pipeline"),
        )?.status,
        status,
      );
    pipeline("find({company:'PRIVATE_MARKER'})", "warn");
    pipeline("run({},{sources:[gleifSource()]})", "warn");
    pipeline("find({},{sources:[],search:async()=>[]})", "warn");
    pipeline("find({}, {search:async()=>[],extract:async()=>''})", "ok");
    pipeline("find({}, {research:async()=>[],extract:async()=>''})", "ok");
    pipeline("find(...args)", "skip");
    pipeline("run({},{...deps})", "skip");
    pipeline("run({},{onDiagnostic:5})", "fail");
    pipeline("find({},{sources:[null]})", "fail");
    pipeline("find({},{sources:'PRIVATE_MARKER'})", "fail");
    const results = diagnose(
      "const deps={maxQueries:6,sources:[githubSource()]};run({company:'PRIVATE_MARKER'},deps)",
    );
    assert(
      results.some(
        (c) => c.source?.factory === "githubSource" && c.status === "ok",
      ),
    );
    assert(
      results.some(
        (c) => c.label.includes("maxQueries") && c.status === "warn",
      ),
    );
    const sources =
      "import {apolloSource as a} from '@absolutejs/engagement-apollo';import {moltsetsSource as m} from '@absolutejs/engagement-moltsets';";
    diagnose(sources + "find({},{sources:[a({apiKey:'PRIVATE_MARKER'})]})", 1);
    const engagement = (code, exit = 0, env = {}) =>
      check(sources + code, ["--engagement"], exit, env);
    for (const expr of [
      "a({})",
      "m({apiKey:'a b'})",
      "a({apiKey:'PRIVATE_MARKER',fetchImpl:1})",
      "m({apiKey:'PRIVATE_MARKER',fetch:null})",
    ])
      engagement(expr, 1);
    const key = "a({apiKey:process.env.APOLLO_API_KEY})";
    const has = (cs) => cs.find((c) => c.label === "APOLLO_API_KEY")?.status;
    assert.equal(
      has(engagement(key, 0, { APOLLO_API_KEY: "PRIVATE_MARKER" })),
      "ok",
    );
    assert.equal(has(engagement(key)), "warn");
    assert(
      engagement("m({apiKey:'PRIVATE_MARKER',timeoutMs:0})").some(
        (c) => c.label.includes("timeoutMs") && c.status === "warn",
      ),
    );
    assert(
      !check(sources + "a({})", ["--engagement", "--metadata-only"]).some(
        (c) => c.source,
      ),
    );
    console.log("Replica, discovery and engagement consumer passed");
  },
);
