import { withConsumer } from "./consumer.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const name = "@absolutejs/artifacts";
withConsumer(
  "--artifacts",
  {
    [name]: process.env.ARTIFACT_SPEC ?? "0.8.0",
    "@absolutejs/blob": "0.10.1",
  },
  ({ root, check }) => {
    for (const [extra, exit] of [
      [{}, 0],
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
          contract: 1,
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
