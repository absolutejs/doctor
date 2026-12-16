import { record, type Entry } from "./discover.js";

const identifier = /^[A-Za-z_$][A-Za-z_$0-9]{0,79}$/;
const fields = (v: unknown): v is string[] =>
  Array.isArray(v) &&
  v.length <= 16 &&
  v.every((k) => typeof k === "string" && identifier.test(k));
export type SelfRule = {
  from: string;
  factory: string;
  slot: string;
  contract: string;
  strings: string[];
  clients: string[];
  peerHelpers: string[];
  fallback: Map<string, string[]>;
  implementation?: NonNullable<
    NonNullable<Entry["manifest"]>["implements"]
  >[number];
};
export const factoryKey = (from: string, name: string) =>
  JSON.stringify([from, name]);

// A self factory returns the slot instance directly. Never infer its
// runtime input shape from a template that may construct a client.
export function selfRules(entry: Entry) {
  const rules = new Map<string, SelfRule>();
  const meta = entry.metadata.absolutejs,
    exports = entry.metadata.exports;
  const wiring = record(meta) && meta.doctorWiring;
  if (
    !record(wiring) ||
    wiring.contract !== 1 ||
    !Array.isArray(wiring.self) ||
    !record(exports)
  )
    return rules;
  const ambiguous = new Set<string>();
  for (const spec of wiring.self.slice(0, 64)) {
    if (!record(spec)) continue;
    const {
      path,
      name,
      slot,
      strings = [],
      clients = [],
      peerHelpers = [],
    } = spec;
    if (
      typeof path !== "string" ||
      path.length > 128 ||
      !/^\.(?:\/[a-z0-9_-]+)*$/i.test(path) ||
      !Object.hasOwn(exports, path) ||
      typeof name !== "string" ||
      !identifier.test(name) ||
      typeof slot !== "string" ||
      !identifier.test(slot) ||
      !fields(strings) ||
      !fields(clients) ||
      !fields(peerHelpers)
    )
      continue;
    const declared = entry.manifest?.slots?.[slot];
    if (!declared || declared.configPath !== "$self") continue;
    const from = entry.info.name + path.slice(1),
      key = factoryKey(from, name);
    if (ambiguous.has(key)) continue;
    if (rules.has(key)) {
      rules.delete(key);
      ambiguous.add(key);
      continue;
    }
    const impls = (entry.manifest?.implements ?? []).filter(
      (i) => i.from === from && i.factory === name,
    );
    const implementation = impls[0];
    if (
      impls.length > 1 ||
      (implementation && implementation.contract !== declared.contract)
    )
      continue;
    const fallback = new Map<string, string[]>();
    if (record(spec.envFallback)) {
      for (const env of implementation?.requires?.env ?? []) {
        const list = spec.envFallback[env.key];
        if (!env.when && fields(list) && list.length)
          fallback.set(env.key, list);
      }
    }
    rules.set(key, {
      from,
      factory: name,
      contract: declared.contract,
      slot,
      strings,
      clients,
      peerHelpers,
      fallback,
      implementation,
    });
  }
  return rules;
}
