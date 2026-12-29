import assert from "node:assert/strict";
import { copyFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { commerceContracts } from "../src/commerceContracts.ts";
import { actionMethods } from "../src/agentExecution.ts";
import { commerceCases, commerceReceivers, shop } from "./commerceCases.ts";
import { withConsumer } from "./consumer.mjs";
const pins = { "@absolutejs/commerce-barcodes-bwip": "0.1.0" },
  scans = [];
for (const [name, row] of Object.entries(commerceContracts)) {
  const pkg = "@absolutejs/" + name;
  pins[pkg] = row.version;
  for (const api of [...row.names, ...actionMethods(pkg)])
    scans.push({
      pkg,
      path: pkg,
      api,
      args: [...commerceCases[api], "dynamic,dynamic,dynamic"],
    });
}
withConsumer("--commerce", pins, ({ root, run, check }) => {
  writeFileSync(
    join(root, "cases.json"),
    JSON.stringify({ scans, receivers: commerceReceivers, shop }),
  );
  for (const file of ["packed-actions.mjs", "commerce-contracts-runtime.mjs"]) {
    copyFileSync(join(import.meta.dir, file), join(root, file));
    const output = run(root, [file]).trim();
    if (output) console.log(output);
  }
  console.log(scans.length + " packed Commerce API cases passed");
  writeFileSync(join(root, "app.ts"), "");
  for (const [name, row] of Object.entries(commerceContracts)) {
    const api = row.names[0];
    const code =
      "import {" +
      api +
      ' as use} from "@absolutejs/' +
      name +
      '";use(' +
      commerceCases[api][1] +
      ")";
    const results = check(code, ["--" + name, "--production"], 1);
    assert(
      results.some((x) => x.source?.api === api && x.status === "fail"),
      name + " production check",
    );
  }
});
