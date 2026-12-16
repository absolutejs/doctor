import { manifestSchema } from "@absolutejs/manifest";
import { Value } from "typebox/value";
import type { Static } from "typebox";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

type Data = Record<string, unknown>;
type Manifest = Static<typeof manifestSchema>;
export type PackageInfo = {
  name: string;
  version: string;
  contract: number;
  state: "ready" | "unsupported" | "invalid";
};
export type Entry = {
  info: PackageInfo;
  directory: string;
  metadata: Data;
  manifest?: Manifest;
};

export class DoctorError extends Error {}
export const record = (x: unknown): x is Data =>
  !!x && typeof x === "object" && !Array.isArray(x);
const safeName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i;
export const packageName = (name: string) =>
  name.length <= 214 && safeName.test(name);
function read(file: string): Data | undefined {
  try {
    const stat = statSync(file);
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024) return;
    const json: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (record(json)) return json;
  } catch {}
}

// Read metadata even if a package hides package.json in its exports map.
export function locate(root: string, name: string) {
  if (!packageName(name)) return;
  for (let cursor = resolve(root); ; cursor = dirname(cursor)) {
    const path = join(cursor, "node_modules", name);
    if (statSync(path, { throwIfNoEntry: false })) {
      const directory = realpathSync(path);
      const metadata = read(join(directory, "package.json"));
      return { directory, metadata };
    }
    if (dirname(cursor) === cursor) return;
  }
}

function manifestPath(directory: string, exports: unknown) {
  if (!record(exports)) return;
  let target = exports["./manifest.json"];
  if (record(target)) target = target.bun ?? target.import ?? target.default;
  if (typeof target !== "string" || !target.startsWith("./")) return;
  try {
    const file = realpathSync(resolve(directory, target));
    if (file.startsWith(directory + sep) && file.endsWith(".json")) return file;
  } catch {}
}

export function discover(root: string): Entry[] {
  const project = read(join(resolve(root), "package.json"));
  if (!project)
    throw new DoctorError(
      "Expected a readable package.json in the project directory.",
    );
  const names = new Set<string>();
  for (const section of [
    project.dependencies,
    project.devDependencies,
    project.optionalDependencies,
  ]) {
    if (record(section))
      for (const name of Object.keys(section))
        if (packageName(name)) names.add(name);
  }
  const entries: Entry[] = [];
  for (const name of [...names].sort()) {
    const installed = locate(root, name);
    const metadata = installed?.metadata;
    if (!installed || !metadata || !record(metadata.absolutejs)) continue;
    const contract = metadata.absolutejs.manifestContract;
    if (contract === undefined) continue;
    const version =
      typeof metadata.version === "string" &&
      /^[0-9][a-z0-9.+-]{0,80}$/i.test(metadata.version)
        ? metadata.version
        : "unknown";
    const info: PackageInfo = {
      name,
      version,
      contract:
        typeof contract === "number" && Number.isSafeInteger(contract)
          ? contract
          : 0,
      state: "invalid",
    };
    const entry: Entry = { info, directory: installed.directory, metadata };
    entries.push(entry);
    if (metadata.name !== name || info.contract < 1 || version === "unknown")
      continue;
    if (contract !== 1 && contract !== 2) {
      info.state = "unsupported";
      continue;
    }
    const path = manifestPath(installed.directory, metadata.exports);
    const json = path && read(path);
    if (!json) continue;
    try {
      if (
        Value.Check(manifestSchema, json) &&
        json.identity.name === name &&
        json.contract === contract
      ) {
        entry.manifest = json;
        info.state = "ready";
      }
    } catch {
      /* Malformed input stays an invalid finding. */
    }
  }
  return entries;
}
