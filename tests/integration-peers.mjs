// Use each pinned manifest with disposable peer metadata. No provider imports.
import assert from "node:assert/strict";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { minVersion, satisfies } from "semver";
import { withConsumer } from "./consumer.mjs";
import coverage from "../docs/coverage.json" with { type: "json" };
import inventory from "../docs/integration-exports.json" with { type: "json" };

const pins = Object.fromEntries(
  inventory.map(({ pkg }) => {
    const name = "@absolutejs/" + pkg;
    return [name, coverage.find((row) => row.name === name).version];
  }),
);
withConsumer("--browser-session", pins, ({ root, run }) => {
  const suite = mkdtempSync(join(tmpdir(), "doctor-integration-peers-"));
  try {
    const fixtures = [];
    for (const name of Object.keys(pins)) {
      const installed = join(root, "node_modules", name);
      const metadata = JSON.parse(
        readFileSync(join(installed, "package.json"), "utf8"),
      );
      const peers = Object.entries(metadata.peerDependencies ?? {});
      assert.equal(
        peers.length,
        coverage.find((row) => row.name === name).peers,
        name,
      );
      if (!peers.length) continue;
      for (const mode of ["missing", "supported", "incompatible"]) {
        const project = join(suite, name, mode);
        const target = join(project, "node_modules", name);
        mkdirSync(target, { recursive: true });
        writeFileSync(
          join(project, "package.json"),
          JSON.stringify({
            private: true,
            dependencies: { [name]: pins[name] },
          }),
        );
        const manifest = metadata.exports["./manifest.json"];
        assert(["./manifest.json", "./dist/manifest.json"].includes(manifest));
        mkdirSync(join(target, "dist"), { recursive: true });
        for (const file of ["package.json", manifest])
          copyFileSync(join(installed, file), join(target, file));
        const expected = {};
        for (const [peer, range] of peers) {
          const optional =
            metadata.peerDependenciesMeta?.[peer]?.optional === true;
          if (mode === "missing") {
            expected[peer] = optional ? "skip" : "fail";
            continue;
          }
          const version =
            mode === "supported"
              ? minVersion(range)?.version
              : ["0.0.0", "9999.0.0", "0.0.0-beta.0"].find(
                  (v) => !satisfies(v, range),
                );
          assert(version, name + " " + peer + " " + range);
          const dir = join(project, "node_modules", peer);
          mkdirSync(dir, { recursive: true });
          writeFileSync(
            join(dir, "package.json"),
            JSON.stringify({ name: peer, version }),
          );
          expected[peer] =
            mode === "supported" ? "ok" : optional ? "warn" : "fail";
        }
        fixtures.push({ project, name, expected });
      }
    }
    writeFileSync(
      join(root, "peer-test.mjs"),
      `
   import {diagnose} from "@absolutejs/doctor";
   import assert from "node:assert/strict";
   for(const {project,name,expected} of ${JSON.stringify(fixtures)}){
    const result=diagnose({root:project,packages:[name],metadataOnly:true,envKeys:[]});
    for(const [peer,status] of Object.entries(expected)){
     const check=result.checks.find(c=>c.id===name+"/peer/"+peer);
     assert.equal(check?.status,status,project+" "+peer+" "+JSON.stringify(check));
    }
   }`,
    );
    run(root, ["peer-test.mjs"]);
    console.log(
      "Verified",
      fixtures.reduce((n, row) => n + Object.keys(row.expected).length, 0),
      "peer outcomes across",
      fixtures.length / 3,
      "packages",
    );
  } finally {
    rmSync(suite, { recursive: true, force: true });
  }
});
