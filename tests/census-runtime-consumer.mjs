import { withConsumer } from "./consumer.mjs";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import coverage from "../docs/coverage.json" with { type: "json" };
const pins = Object.fromEntries(
  coverage
    .filter(
      (r) =>
        r.provider ||
        [
          "bvm",
          "angular-check",
          "vue-check",
          "auth-expo",
          "eden",
          "recovery",
        ].includes(r.name.slice(12)),
    )
    .map((r) => [r.name, r.version]),
);
withConsumer("--doctor", pins, ({ root, run }) => {
  copyFileSync(
    join(import.meta.dir, "census-runtime.mjs"),
    join(root, "exercise.mjs"),
  );
  copyFileSync(
    join(import.meta.dir, "census-provider-cases.json"),
    join(root, "census-provider-cases.json"),
  );
  console.log(run(root, ["exercise.mjs"]).trim());
});
