// Exercise real exports with local doubles only. No identity, SMS or database traffic.
import { withConsumer } from "./consumer.mjs";
import { authApis, authMethods } from "../src/auth.ts";
import { cases } from "./authCases.ts";
import { writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
const auth = "@absolutejs/auth";
for (const [version, twilio] of [
  ["0.113.3", "0.4.2"],
  ["0.119.0", "0.4.2"],
  ["0.122.1", "0.4.3"],
]) {
  const compatible = version === "0.113.3";
  const pins = {
    [auth]: version,
    [auth + "-twilio"]: twilio,
    twilio: "6.0.2",
    elysia: "2.0.0-rc.1",
    ...(!compatible ? { [auth + "-expo"]: "0.0.10" } : {}),
  };
  withConsumer("--auth", pins, ({ root, run }) => {
    const scans = [];
    for (const pkg of compatible
      ? [auth + "-twilio"]
      : [auth, auth + "-expo", auth + "-twilio"]) {
      for (const [path, apis] of authApis(pkg))
        for (const name of apis) {
          for (const api of [
            name,
            ...authMethods(pkg).filter((m) => m.startsWith(name + ".")),
          ]) {
            if (!cases[api]) continue;
            scans.push({ pkg, path, api, args: cases[api] });
          }
        }
    }
    writeFileSync(
      join(root, "cases.json"),
      JSON.stringify({ scans, compatible }),
    );
    copyFileSync(
      join(import.meta.dir, "auth-runtime.mjs"),
      join(root, "exercise.mjs"),
    );
    console.log(version, twilio, run(root, ["exercise.mjs"]).trim());
  });
}
