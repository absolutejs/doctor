import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import type { DiagnosticsProvider, ProviderContext } from "./provider.js";

// The host ignores both output streams. Only the bounded result file is read.
async function main() {
  const [path, root, scope, timeout, capability, name, environment] =
    process.argv.slice(2);
  if (
    !path ||
    !root ||
    !timeout ||
    !name ||
    (scope !== "quick" && scope !== "focused" && scope !== "all")
  )
    throw Error();
  const provider: DiagnosticsProvider = (await import(pathToFileURL(path).href))
    .default;
  if (provider?.contract !== 1 || typeof provider.check !== "function")
    throw Error();
  const context: ProviderContext = {
    repairOperations: ["mkdir", "env-example"],
    root,
    scope,
    capabilities:
      capability === "build" && scope === "focused"
        ? ["local", "build"]
        : ["local"],
    signal: AbortSignal.timeout(Math.max(1, Number(timeout) - 100)),
  };
  context.reviewSource = async (targets, inspect) => {
    const { reviewSource } = await import("./providerSource.js");
    return reviewSource(
      context,
      name,
      path,
      environment === "production",
      targets,
      inspect,
    );
  };
  const findings = await provider.check(context);
  if (!Array.isArray(findings) || findings.length > 100) throw Error();
  const data = JSON.stringify(findings);
  if (Buffer.byteLength(data) > 65536) throw Error();
  writeFileSync("result.json", data, { flag: "wx" });
}
try {
  await main();
} catch {
  process.exitCode = 1;
}
