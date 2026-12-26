import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
import { actionMethods } from "../src/agentExecution.ts";
import { platformContracts } from "../src/platformContracts.ts";
import { platformCases, platformReceivers } from "./platformCases.ts";
import { writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
const pins = {},
  scans = [];
for (const [name, row] of Object.entries(platformContracts)) {
  const pkg = "@absolutejs/" + name;
  pins[pkg] = row.version;
  for (const api of [...row.names, ...actionMethods(pkg)])
    scans.push({
      pkg,
      path: pkg,
      api,
      args: [...platformCases[api], "dynamic,dynamic,dynamic"],
    });
}
withConsumer("--billing", pins, ({ root, run, check }) => {
  for (const [name, api] of [
    ["billing", "createPlan"],
    ["blob", "validateKey"],
    ["compliance", "createCompliancePolicy"],
    ["consent", "createConsentStore"],
    ["compute", "createPool"],
  ]) {
    const code =
      "import {" +
      api +
      ' as use} from "@absolutejs/' +
      name +
      '";use(' +
      platformCases[api][1] +
      ")";
    const rows = check(code, ["--" + name, "--production"], 1);
    assert(
      rows.some((row) => row.source?.api === api && row.status === "fail"),
      name + " production source",
    );
    if (["consent", "compute", "compliance"].includes(name))
      assert(
        rows.some((row) => row.id.includes("/provider/")),
        name + " provider",
      );
  }
  // The CLI writes index.ts. Keep the following app.ts scan independent.
  writeFileSync(join(root, "index.ts"), "");
  writeFileSync(
    join(root, "cases.json"),
    JSON.stringify({ scans, receivers: platformReceivers }),
  );
  for (const file of ["packed-actions.mjs", "platform-runtime.mjs"]) {
    copyFileSync(join(import.meta.dir, file), join(root, file));
    const output = run(root, [file]).trim();
    if (output) console.log(output);
  }
  console.log(scans.length + " packed platform API cases passed");
});
