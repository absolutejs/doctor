import { record, type Entry } from "./discover.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import type { Check } from "./index.js";

const identifier = /^[A-Za-z_$][A-Za-z_$0-9]{0,79}$/;
type Binding = { entry: Entry; environment: Map<string, string> };

// Explicit host opt-in. Recipe fragments alone cannot prove which other
// calls or optional slots share the same first-argument configuration.
export function bindings(entry: Entry) {
  const result = new Map<string, Binding>();
  const metadata = entry.metadata.absolutejs;
  const rules = record(metadata) && metadata.doctorWiring;
  if (
    !entry.manifest ||
    !record(rules) ||
    rules.contract !== 1 ||
    !record(rules.calls)
  )
    return result;
  const environment = new Map<string, string>();
  if (record(rules.environment))
    for (const [field, helper] of Object.entries(rules.environment).slice(
      0,
      32,
    )) {
      if (
        identifier.test(field) &&
        typeof helper === "string" &&
        identifier.test(helper)
      )
        environment.set(field, helper);
    }
  for (const [path, names] of Object.entries(rules.calls).slice(0, 32)) {
    if (
      path !== "." &&
      (!/^\.\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(path) ||
        path.length > 128 ||
        !record(entry.metadata.exports) ||
        !Object.hasOwn(entry.metadata.exports, path))
    )
      continue;
    if (!Array.isArray(names)) continue;
    for (const name of names.slice(0, 32)) {
      if (typeof name === "string" && identifier.test(name))
        result.set(JSON.stringify([entry.info.name + path.slice(1), name]), {
          entry,
          environment,
        });
    }
  }
  return result;
}

export function inspectBinding(
  binding: Binding,
  call: ImportedCall,
  loc: SourceLocation,
  same: (file: string, name: string) => boolean,
  active: Set<string>,
) {
  const { entry, environment } = binding,
    manifest = entry.manifest!,
    name = entry.info.name;
  const checks: Check[] = [];
  for (const env of (manifest.requires?.env ?? []).slice(0, 128)) {
    const parts = env.when?.split(".");
    if (!parts || parts.length !== 2 || !parts.every((k) => identifier.test(k)))
      continue;
    const [field, member] = parts,
      helper = environment.get(field!);
    if (!helper) continue;
    const ref = call.selection?.(field!, member!);
    if (
      ref?.name === helper &&
      ref.from === name &&
      same(ref.importFile ?? loc.file, name)
    )
      active.add(name + "/env/" + env.key);
  }
  const settings = manifest.settings;
  if (!record(settings) || !record(settings.properties)) return checks;
  for (const [key, spec] of Object.entries(settings.properties).slice(0, 64)) {
    if (!identifier.test(key) || !record(spec)) continue;
    const numeric = spec.type === "number" || spec.type === "integer";
    if (!numeric && spec.type !== "boolean") continue;
    const value = call.literal(key);
    if (value === absent) continue;
    const valid = numeric
      ? typeof value === "number" &&
        Number.isFinite(value) &&
        (spec.type !== "integer" || Number.isInteger(value)) &&
        (typeof spec.minimum !== "number" || value >= spec.minimum) &&
        (typeof spec.maximum !== "number" || value <= spec.maximum)
      : typeof value === "boolean";
    if (valid) continue;
    const range =
      (numeric && typeof spec.minimum === "number"
        ? " >= " + spec.minimum
        : "") +
      (numeric && typeof spec.maximum === "number"
        ? " <= " + spec.maximum
        : "");
    checks.push({
      id: name + "/source/" + loc.id + "/setting/" + key,
      package: name,
      label: loc.label + " " + call.name + "." + key,
      status: value === unknown ? "skip" : "warn",
      detail:
        value === unknown
          ? "Dynamic setting. Verify at runtime."
          : "Manifest expects " + String(spec.type) + range + ".",
    });
  }
  return checks;
}

// Project-owned clients can be diagnosed even when a package cannot
// generate a standalone construction snippet. Only opted-in self references
// denote factory exports. Ordinary "known" values remain display hints.
export function builtIns(entry: Entry) {
  const m = entry.metadata.absolutejs;
  const rules = record(m) && m.doctorWiring;
  const result: { from: string; factory: string; contract: string }[] = [];
  if (
    !record(rules) ||
    rules.contract !== 1 ||
    rules.builtInFactories !== true ||
    !record(rules.calls)
  )
    return result;
  const from = entry.info.name;
  for (const spec of Object.values(entry.manifest?.slots ?? {}).slice(0, 64)) {
    for (const hint of (spec.known ?? []).slice(0, 64)) {
      const factory = hint.slice(from.length + 1);
      if (hint.startsWith(from + "#") && identifier.test(factory))
        result.push({ from, factory, contract: spec.contract });
    }
  }
  return result;
}
