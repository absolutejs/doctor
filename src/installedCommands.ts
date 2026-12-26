import { realpathSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { record, locate, type Entry } from "./discover.js";
import type { Check } from "./index.js";

function installed(directory: string, target: unknown) {
  if (
    typeof target !== "string" ||
    !/^(?:\.\/)?[\w.-]+(?:\/[\w.-]+)*$/.test(target) ||
    target.split("/").includes("..")
  )
    return false;
  try {
    const root = realpathSync(directory),
      file = realpathSync(join(root, target));
    if (!file.startsWith(root + sep)) return false;
    const stat = statSync(file);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}
export function renown(directory: string, bin: unknown) {
  return installed(directory, record(bin) ? bin.renown : bin);
}
function command(entry: Entry, name: string, files: string[] = []): Check {
  const bin = entry.metadata.bin;
  const target = record(bin) ? bin[name] : bin;
  const missing = files.filter((file) => !installed(entry.directory, file));
  const ready =
    (name === "renown"
      ? renown(entry.directory, bin)
      : installed(entry.directory, target)) && !missing.length;
  return {
    id: entry.info.name + "/cli/" + name,
    package: entry.info.name,
    label: name + " CLI",
    status: ready ? "ok" : "fail",
    detail: ready
      ? "Found the packaged " + name + " command."
      : "Reinstall " +
        name +
        " with its packaged " +
        (missing.length ? missing.join(", ") : "bin target") +
        ".",
  };
}
function angularCheck(e: Entry) {
  return [
    command(
      e,
      "angular-check",
      e.info.version === "0.1.3" ? ["src/cache.ts", "src/worker.mjs"] : [],
    ),
  ];
}
function vueCheck(e: Entry) {
  return [
    command(
      e,
      "vue-check",
      e.info.version === "0.4.1"
        ? [
            "src/codegen.ts",
            "src/generate.ts",
            "src/cache.ts",
            "src/serialize.ts",
            "src/native.ts",
          ]
        : [],
    ),
  ];
}
function doctorCommand(e: Entry) {
  return [
    command(e, "absolute-doctor", [
      "dist/index.js",
      "dist/workers.js",
      "dist/source.js",
    ]),
  ];
}
function bvm(e: Entry): Check[] {
  const checks = [command(e, "bvm")];
  const platform = process.platform === "win32" ? "windows" : process.platform;
  const name = "@absolutejs/bvm-" + platform + "-" + process.arch;
  const optional = e.metadata.optionalDependencies;
  const declared = record(optional) ? optional[name] : undefined;
  const native = locate(e.directory, name);
  const ok =
    !!native &&
    native.metadata?.name === name &&
    native.metadata.version === e.info.version &&
    installed(
      native.directory,
      platform === "windows" ? "bin/bvm.exe" : "bin/bvm",
    );
  checks.push({
    package: e.info.name,
    id: e.info.name + "/launcher/native",
    label: "BVM native binary",
    status: ok ? "ok" : "warn",
    detail: ok
      ? "Found the matching platform binary."
      : declared
        ? "Install " +
          name +
          " at the launcher version with optional dependencies enabled."
        : "Check BVM support for this platform and architecture.",
  });
  return checks;
}
export function installedCommands(entry: Entry): Check[] {
  switch (entry.info.name) {
    case "@absolutejs/renown":
      return [command(entry, "renown")];
    case "@absolutejs/angular-check":
      return angularCheck(entry);
    case "@absolutejs/vue-check":
      return vueCheck(entry);
    case "@absolutejs/doctor":
      return doctorCommand(entry);
    case "@absolutejs/bvm":
      return bvm(entry);
    default:
      return [];
  }
}
