import { satisfies, valid, validRange } from "semver";
import {
  discover,
  locate,
  record,
  packageName,
  DoctorError,
  type Entry,
  type PackageInfo,
} from "./discover.js";
export { DoctorError, type PackageInfo } from "./discover.js";

export type Check = {
  id: string;
  package: string;
  label: string;
  detail: string;
  status: "ok" | "warn" | "fail" | "skip";
};
export type Report = {
  schemaVersion: 1;
  packages: PackageInfo[];
  checks: Check[];
  exitCode: 0 | 1;
};
export type Options = {
  root?: string;
  packages?: readonly string[];
  /** Pass key names only. Values never enter a report. */
  envKeys?: Iterable<string>;
};

function selected({ root = process.cwd(), packages = [] }: Options) {
  const all = discover(root);
  const names = new Set(packages);
  for (const name of names)
    if (!packageName(name) || !all.some((e) => e.info.name === name))
      throw new DoctorError(
        "Unknown package selection. Run --list for installed packages with manifests.",
      );
  return names.size ? all.filter((e) => names.has(e.info.name)) : all;
}
export function listPackages(options: Options = {}): PackageInfo[] {
  return selected(options).map((e) => e.info);
}

function inspect(entry: Entry, keys: Set<string>): Check[] {
  const checks: Check[] = [];
  const { info, metadata, manifest, directory } = entry;
  const add = (
    id: string,
    status: Check["status"],
    label: string,
    detail: string,
  ) => {
    checks.push({
      id: info.name + "/" + id,
      package: info.name,
      status,
      label,
      detail,
    });
  };
  if (!manifest) {
    if (info.state === "unsupported")
      add(
        "manifest",
        "warn",
        "Manifest",
        "Unsupported contract. Update Doctor to inspect this package.",
      );
    else
      add(
        "manifest",
        "fail",
        "Manifest",
        "Check package identity, contract and the exported ./manifest.json file.",
      );
    return checks;
  }
  add(
    "manifest",
    "ok",
    "Manifest",
    "Contract " + info.contract + " validated.",
  );
  const peers = new Map<string, string>();
  for (const peer of manifest.requires?.peers ?? []) {
    if (packageName(peer.name)) peers.set(peer.name, peer.range);
  }
  if (record(metadata.peerDependencies)) {
    for (const [name, range] of Object.entries(metadata.peerDependencies)) {
      if (packageName(name) && typeof range === "string")
        peers.set(name, range);
    }
  }
  for (const [name, range] of [...peers].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )) {
    const meta = record(metadata.peerDependenciesMeta)
      ? metadata.peerDependenciesMeta[name]
      : undefined;
    const optional = record(meta) && meta.optional === true;
    const peer = locate(directory, name);
    const version = peer?.metadata?.version;
    const id = "peer/" + name;
    if (!peer) {
      add(
        id,
        optional ? "skip" : "fail",
        name,
        optional
          ? "Optional peer absent."
          : "Install the required peer in the host project.",
      );
      continue;
    }
    if (
      typeof version !== "string" ||
      !valid(version) ||
      peer.metadata?.name !== name
    ) {
      add(id, "warn", name, "Could not verify installed peer metadata.");
      continue;
    }
    if (range.length > 160 || !validRange(range)) {
      add(id, "warn", name, "Inspect the declared peer range manually.");
      continue;
    }
    const accepted = satisfies(version, range);
    add(
      id,
      accepted ? "ok" : optional ? "warn" : "fail",
      name,
      "Installed " +
        valid(version) +
        ", expected " +
        validRange(range) +
        "." +
        (accepted
          ? ""
          : optional
            ? " Check whether this optional integration is in use."
            : " Align the host dependency."),
    );
  }
  for (const env of manifest.requires?.env ?? []) {
    const id = "env/" + env.key;
    if (env.when)
      add(
        id,
        "skip",
        env.key,
        "Conditional requirement. Active settings are unknown.",
      );
    else if (keys.has(env.key))
      add(id, "ok", env.key, "Environment key present.");
    else
      add(
        id,
        env.optional ? "skip" : "warn",
        env.key,
        env.optional
          ? "Optional key absent."
          : "Check the environment for this deployment.",
      );
  }
  for (const service of manifest.requires?.services ?? []) {
    if (packageName(service.id))
      add(
        "service/" + service.id,
        "skip",
        service.id,
        "Service declared. Connectivity was not tested.",
      );
  }
  return checks;
}
export function diagnose(options: Options = {}): Report {
  const entries = selected(options);
  const keys = new Set(options.envKeys ?? Object.keys(process.env));
  const checks = entries.flatMap((entry) => inspect(entry, keys));
  return {
    schemaVersion: 1,
    packages: entries.map((e) => e.info),
    checks,
    exitCode: checks.some((c) => c.status === "fail") ? 1 : 0,
  };
}

export { format, formatList, parseDoctorArgs } from "./command.js";
