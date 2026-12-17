import { record, type Entry } from "./discover.js";

const identifier = /^[A-Za-z_$][A-Za-z_$0-9]{0,79}$/;
const fields = (v: unknown): v is string[] =>
  Array.isArray(v) &&
  v.length <= 16 &&
  v.every((k) => typeof k === "string" && identifier.test(k));
export type SelfRule = {
  from: string;
  factory: string;
  slot?: string;
  ephemeral: boolean;
  processLocal: boolean;
  distinctClients: boolean;
  migrationExport?: string;
  optionalStrings: string[];
  optionalCallbacks: string[];
  alternativeCallbacks: Map<string, string>;
  httpUrls: string[];
  checkEnvironment: boolean;
  alternativeLists: Map<string, string>;
  contract: string;
  strings: string[];
  noWhitespace: string[];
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
      noWhitespace = [],
      clients = [],
      peerHelpers = [],
      httpUrls = [],
      optionalStrings = [],
      optionalCallbacks = [],
    } = spec;
    if (
      typeof path !== "string" ||
      path.length > 128 ||
      !/^\.(?:\/[a-z0-9_-]+)*$/i.test(path) ||
      !Object.hasOwn(exports, path) ||
      typeof name !== "string" ||
      !identifier.test(name) ||
      (slot !== undefined &&
        (typeof slot !== "string" || !identifier.test(slot))) ||
      !fields(noWhitespace) ||
      !fields(optionalStrings) ||
      !fields(optionalCallbacks) ||
      !fields(httpUrls) ||
      !fields(strings) ||
      !fields(clients) ||
      !fields(peerHelpers)
    )
      continue;
    const declared = slot ? entry.manifest?.slots?.[slot] : undefined;
    if (slot && declared?.configPath !== "$self") continue;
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
      (!declared && !implementation) ||
      (declared &&
        implementation &&
        implementation.contract !== declared.contract)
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
    const alternativeCallbacks = new Map<string, string>();
    if (record(spec.alternativeCallbacks))
      for (const field of strings) {
        const key = spec.alternativeCallbacks[field];
        if (typeof key === "string" && identifier.test(key))
          alternativeCallbacks.set(field, key);
      }
    const alternativeLists = new Map<string, string>();
    if (record(spec.alternativeLists))
      for (const field of strings) {
        const key = spec.alternativeLists[field];
        if (typeof key === "string" && identifier.test(key))
          alternativeLists.set(field, key);
      }
    rules.set(key, {
      from,
      factory: name,
      contract: declared?.contract ?? implementation!.contract,
      processLocal: spec.processLocal === true,
      distinctClients: spec.distinctClients === true,
      ephemeral: spec.ephemeral === true,
      ...(typeof spec.migrationExport === "string" &&
      identifier.test(spec.migrationExport)
        ? { migrationExport: spec.migrationExport }
        : {}),
      noWhitespace,
      optionalStrings,
      optionalCallbacks,
      alternativeLists,
      alternativeCallbacks,
      httpUrls,
      checkEnvironment: wiring.checkEnvironment === true,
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

// Hosts opt in to reporting compatible standalone factories. A match
// describes construction only, never assignment to a particular host.
export function standaloneSlots(entry: Entry) {
  const meta = entry.metadata.absolutejs,
    wiring = record(meta) && meta.doctorWiring;
  if (
    !record(wiring) ||
    wiring.contract !== 1 ||
    !fields(wiring.standaloneSlots)
  )
    return [];
  return [...new Set(wiring.standaloneSlots)].flatMap((slot) => {
    const spec = entry.manifest?.slots?.[slot];
    return spec &&
      (spec.configPath === "$self" ||
        entry.manifest?.wiring.some((recipe) =>
          recipe.server?.code.includes("${slot." + slot + "}"),
        ))
      ? [{ slot, contract: spec.contract }]
      : [];
  });
}
