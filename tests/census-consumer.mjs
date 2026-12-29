import coverage from "../docs/coverage.json" with { type: "json" };
// Run against metadata staged by scripts/archives.py. Never import the staged
// packages. Install only the Doctor under test in a separate consumer.
import { withConsumer } from "./consumer.mjs";
import { contracts } from "../src/censusContracts.ts";
import { examples } from "./censusCases.ts";
import inventory from "../docs/census-exports.json" with { type: "json" };
import { writeFileSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
if (!process.argv[2]) throw Error("Pass a verified metadata directory");
const staged = resolve(process.argv[2]);
withConsumer("--doctor", {}, ({ root, run }) => {
  writeFileSync(
    join(root, "data.json"),
    JSON.stringify({
      contracts,
      examples,
      inventory,
      staged,
      providers: coverage
        .filter((r) => r.provider)
        .map((r) => r.name)
        .sort(),
    }),
  );
  copyFileSync(
    join(import.meta.dir, "census-fixture.mjs"),
    join(root, "exercise.mjs"),
  );
  console.log(run(root, ["exercise.mjs"]).trim());
});
