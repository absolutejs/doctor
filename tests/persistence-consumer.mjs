import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
const stores = [
  ["policy", "Policy", "policyDrizzleSchema", "createPolicyEngine", "0.5.1"],
  ["outcomes", "Outcome", "outcomesDrizzleSchema", null, "0.4.1"],
  [
    "agent-reputation",
    "AgentReputation",
    "agentReputationDrizzleSchema",
    "createAgentReputation",
    "0.4.1",
  ],
];
const deps = Object.fromEntries(
  stores.map(([name, , , , version]) => [
    "@absolutejs/" + name,
    process.env.STORE_PACKS
      ? "file:" +
        process.env.STORE_PACKS +
        "/" +
        name.replace("agent-", "") +
        ".tgz"
      : version,
  ]),
);
withConsumer(
  "--policy",
  deps,
  ({ check, install, dependencies, run, root }) => {
    const peer = (r) =>
      r.find((c) => c.id?.endsWith("/peer/drizzle-orm"))?.status;
    const factory = (r, name) =>
      r.find((c) => c.source?.factory === name && c.source.api === name);
    const drizzle = (name, stem) =>
      "import {createDrizzle" +
      stem +
      "Store as build} from '@absolutejs/" +
      name +
      "/drizzle';";
    for (const [name, stem, , call] of stores) {
      const flag = "--" + name;
      const store = "createMemory" + stem + "Store";
      const use =
        "import {" +
        store +
        " as memory} from '@absolutejs/" +
        name +
        "';memory()";
      const dev = check(use, [flag]);
      assert.equal(peer(dev), "skip");
      assert.equal(factory(dev, store).status, "ok");
      for (const r of [
        check(use, [flag, "--production"]),
        check(use, [flag], 0, { NODE_ENV: "production" }),
        check(use, ["--all", "--production"]),
      ]) {
        assert.equal(factory(r, store).status, "warn");
        assert.match(factory(r, store).detail, /restart/);
      }
      assert(!check(use, [flag, "--metadata-only"]).some((c) => c.source));
      const code = drizzle(name, stem) + "build({db})";
      assert.equal(peer(check(code, [flag], 1)), "fail");
      if (call) {
        const init =
          "import {" + call + " as setup} from '@absolutejs/" + name + "';";
        check(init + "setup({})", [flag], 1);
        check(
          init +
            "import {createMemoryOutcomeStore} from '@absolutejs/outcomes';setup({store:createMemoryOutcomeStore()})",
          [flag],
          1,
        );
        assert.equal(
          check(init + "setup({store:custom})", [flag]).find(
            (c) => c.source?.api === call && c.source.kind === "slot" && c.source.slot === "store",
          )?.status,
          "skip",
        );
      }
    }
    const sql =
      "import {createPostgresPolicyStore as pg} from '@absolutejs/policy';";
    const policy = check(sql + "pg({client,namespace:'review_1'})");
    assert.equal(peer(policy), "skip");
    assert.match(
      factory(policy, "createPostgresPolicyStore").detail,
      /policyPostgresSchemaSql/,
    );
    check(sql + "pg({client,namespace:'Mixed'})", undefined, 1);
    check(sql + "pg({namespace:'ok'})", undefined, 1);
    const flags = ["--agent-reputation", "--production"];
    const raw =
      "import {createPostgresAgentReputationStore as pg,createAgentReputation as service} from '@absolutejs/agent-reputation';";
    const valid = check(
      raw +
        "service({store:pg({client,schema:'evidence_1'}),allowUnverified:true})",
      flags,
    );
    assert.equal(peer(valid), "skip");
    assert.equal(
      valid.find((c) => c.id?.endsWith("/production/allowUnverified"))?.status,
      "warn",
    );
    assert.match(
      factory(valid, "createPostgresAgentReputationStore").detail,
      /agentReputationPostgresSchemaSql/,
    );
    check(raw + "pg({})", flags, 1);
    const bad = check(
      raw + "pg({client,schema:'PRIVATE_MARKER-invalid'})",
      flags,
      1,
    );
    assert.equal(
      bad.find((c) => c.id?.endsWith("/setting/schema"))?.status,
      "fail",
    );
    run(root, ["-e", raw + "if(!pg({client:{}}).list)throw Error()"]);
    dependencies["drizzle-orm"] = "1.0.0-rc.6";
    install();
    for (const [name, stem, schema] of stores) {
      const base = drizzle(name, stem);
      const flag = ["--" + name, "--production"];
      const report = check(base + "build({db})", flag);
      assert.equal(peer(report), "ok");
      const found = factory(report, "createDrizzle" + stem + "Store");
      assert.equal(found.status, "skip");
      assert(found.detail.includes(schema));
      for (const bad of [
        "{}",
        "{db:null}",
        "{db:undefined}",
        "{db:'PRIVATE_MARKER'}",
      ])
        check(base + "build(" + bad + ")", flag, 1);
      run(root, [
        "-e",
        "import * as lib from '@absolutejs/" +
          name +
          "/drizzle';if(!lib." +
          schema +
          ")throw Error()",
      ]);
    }
    console.log(
      "Persistence consumer passed",
      process.env.ABSOLUTE_SPEC ?? "standalone",
    );
  },
);
