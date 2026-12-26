import { withConsumer } from "./consumer.mjs";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import coverage from "../docs/coverage.json" with { type: "json" };
import audits from "../docs/completeness.json" with { type: "json" };

const names = audits
  .filter((a) => a.exercise === "integration-runtime.mjs")
  .map((a) => a.pin.split("@")[0]);
const pins = Object.fromEntries(
  [...names, "commerce", "agency", "esign", "commerce-barcodes"].map((p) => {
    const name = "@absolutejs/" + p;
    return [name, coverage.find((row) => row.name === name).version];
  }),
);
withConsumer(
  "--admin",
  { ...pins, elysia: "2.0.0-rc.1", three: "0.186.0", vue: "3.5.38" },
  ({ root, run }) => {
    copyFileSync(
      join(import.meta.dir, "integration-runtime.mjs"),
      join(root, "fixture.mjs"),
    );
    console.log(run(root, ["fixture.mjs"]).trim());
  },
);
