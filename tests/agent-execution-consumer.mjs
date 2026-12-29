import { commerceContracts } from "../src/commerceContracts.ts";
import { platformContracts } from "../src/platformContracts.ts";
import { withConsumer } from "./consumer.mjs";
import { actionApis, actionMethods } from "../src/agentExecution.ts";
import {
  cases,
  protocolSamples,
  receivers,
  exchange,
  options,
  request,
  report,
} from "./agentExecutionCases.ts";
import { writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import inventory from "../docs/census-exports.json";
const pins = {
    "@absolutejs/billing": "0.27.1",
    "@absolutejs/sync": "4.11.0",
    "drizzle-orm": "1.0.0-rc.6",
    elysia: "2.0.0-rc.1",
  },
  scans = [];
for (const row of inventory) {
  const pkg = "@absolutejs/" + row.pkg;
  if (
    Object.hasOwn(platformContracts, row.pkg) ||
    Object.hasOwn(commerceContracts, row.pkg)
  )
    continue;
  if (pkg.startsWith("@absolutejs/agent-exchange-")) continue;
  for (const [path, names] of actionApis(pkg)) {
    pins[pkg] = row.version;
    for (const api of [...names, ...actionMethods(pkg)])
      scans.push({
        pkg,
        path,
        api,
        args: [...cases[api], "dynamic,dynamic,dynamic"],
      });
  }
}
withConsumer("--agent", pins, ({ root, run }) => {
  writeFileSync(
    join(root, "contracts.json"),
    JSON.stringify({
      input: exchange,
      options,
      request,
      report,
      protocolSamples,
    }),
  );
  const prelude =
    'import {createMemoryAgentMemoryStore} from "@absolutejs/agent-memory";import {createMemoryAgentRuntimeStore} from "@absolutejs/agent-runtime";';
  writeFileSync(
    join(root, "cases.json"),
    JSON.stringify({ scans, receivers, prelude }),
  );
  copyFileSync(
    join(import.meta.dir, "packed-actions.mjs"),
    join(root, "packed-actions.mjs"),
  );
  copyFileSync(
    join(import.meta.dir, "agent-execution-runtime.mjs"),
    join(root, "exercise.mjs"),
  );
  copyFileSync(
    join(import.meta.dir, "audit-runtime.mjs"),
    join(root, "audit-runtime.mjs"),
  );
  console.log(run(root, ["audit-runtime.mjs"]).trim());
  console.log(run(root, ["exercise.mjs"]).trim());
});
