import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import cases from "./commerceProviderCases.json" with { type: "json" };
for (const [name, entries] of Object.entries(cases)) {
  const pkg = "@absolutejs/" + name;
  const { default: provider } = await import(pkg + "/diagnostics");
  assert.equal(provider.contract, 1);
  for (const [key, [valid, broken, field]] of Object.entries(entries)) {
    const [api, method] = key.split(".");
    for (const suffix of [valid, broken, "(dynamic,options)"]) {
      writeFileSync(
        "index.ts",
        "import {" +
          api +
          " as make} from '" +
          pkg +
          "';throw Error('NEVER_EXECUTE');make" +
          suffix.replaceAll("'x'", "'PRIVATE_MARKER'"),
      );
      const results = await provider.check({
        root: process.cwd(),
        scope: "focused",
        signal: new AbortController().signal,
        capabilities: ["local"],
      });
      const info = JSON.stringify(results);
      assert(!info.includes("PRIVATE_MARKER"));
      const label = suffix === "(dynamic,options)" ? api : key;
      const match = results.find((r) => r.label.endsWith(" " + label));
      assert(match, key + info);
      if (suffix === broken) {
        assert.equal(match.status, "fail", info);
        assert(match.detail.includes(field), info);
      } else {
        assert.equal(match.status, suffix === valid ? "ok" : "skip", info);
        if (method && suffix === valid)
          assert(
            results.some(
              (r) => r.label.endsWith(" " + api) && r.status === "ok",
            ),
            info,
          );
      }
    }
  }
}
console.log("Installed provider fixtures passed");
