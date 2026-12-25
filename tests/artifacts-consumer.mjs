import { withConsumer } from "./consumer.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const name = "@absolutejs/artifacts";
withConsumer(
  "--artifacts",
  {
    [name]: process.env.ARTIFACT_SPEC ?? "0.9.0",
    "@absolutejs/blob": "0.10.2",
    "@absolutejs/agency": "0.9.2",
    "@absolutejs/billing": "0.27.1",
    "@absolutejs/queue": "0.16.2",
  },
  ({ root, check }) => {
    for (const [extra, exit] of [
      [{}, 0],
      [{ agency: false }, 1],
      [{ contract: 1 }, 1],
      [{ pending: 1 }, 1],
      [{ cleanup: 1 }, 1],
      [{ protected: false }, 1],
      [{ scope: "bad" }, 1],
      [{ extra: "PRIVATE_MARKER" }, 1],
      [{ observedAt: 0 }, 1],
    ]) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({
          package: name,
          contract: 2,
          agency: true,
          kind: "artifact-readiness",
          protected: true,
          pending: 0,
          cleanup: 0,
          scope: "a".repeat(64),
          observedAt: Date.now(),
          ...extra,
        }),
      );
      const report = check(
        "",
        ["--artifacts", "--evidence", "report.json"],
        exit,
      ).find((c) => c.id.endsWith("/evidence/artifact-readiness"));
      assert.equal(report?.status, exit ? "fail" : "ok");
    }
    const base =
      'import {managedArtifacts} from "@absolutejs/artifacts";managedArtifacts({store:db,registry:r,blob:m,identity:f,authorize:f,share:f,asset:f,grant:f,review:f,maintenance:()=>true,authority:{agentId:"a",executor:"worker",scopes:[],agency:server,durable:false}})';
    assert(
      check(base, ["--artifacts"], 1).some(
        (c) => c.status === "fail" && c.detail?.includes("Agency"),
      ),
    );
    for (const [api, path] of [
      ["createArtifactService", ""],
      ["managedArtifacts", ""],
      ["createDrizzleArtifactStore", "/drizzle"],
      ["createArtifactRAGIndexCoordinator", "/rag"],
    ]) {
      const checks = check(
        "import {" +
          api +
          '} from "' +
          name +
          path +
          '";' +
          api +
          "({synthetic:true})",
        ["--artifacts"],
        1,
        { NODE_ENV: "production" },
      );
      assert(
        checks.some((x) => x.status === "fail" && x.id.includes("artifacts")),
      );
    }
  },
);
