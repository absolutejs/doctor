import {
  inspectVoiceAdapter,
  pinnedVoiceAdapter,
  legacyVoiceAdapter,
} from "./voiceAdapters.js";
import { inspectPayments } from "./payments.js";
import { deploymentHost } from "./deploy.js";
import { notificationHost, dispatchHost, dispatchOptions } from "./dispatch.js";
import { voiceHost, streamOptions } from "./voice.js";
import { record, type Entry } from "./discover.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import { factoryKey, type SelfRule } from "./self.js";
import type { Check } from "./index.js";

const identifier = /^[A-Za-z_$][A-Za-z_$0-9]{0,79}$/;
export type Method = { slot: string; argument: number; fields: boolean };
export type Conflict = { path: string; equals: string };
type Binding = {
  optionsArgument: number;
  pipeline?: Pipeline;
  methods: Map<string, Method>;
  optional: Map<string, { key: string; conflict?: Conflict }>;
  productionFlags: string[];
  inputs: Map<string, string>;
  entry: Entry;
  environment: Map<string, string>;
};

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
      if (typeof name !== "string" || !identifier.test(name)) continue;
      const inputs = new Map<string, string>();
      const fields = record(rules.inputs) && rules.inputs[name];
      if (record(fields))
        for (const [slot, key] of Object.entries(fields).slice(0, 32)) {
          if (
            identifier.test(slot) &&
            typeof key === "string" &&
            identifier.test(key) &&
            entry.manifest.slots?.[slot]?.configPath === "$self"
          )
            inputs.set(slot, key);
        }
      const methods: Binding["methods"] = new Map(),
        optional: Binding["optional"] = new Map();
      const declared = record(rules.methods) && rules.methods[name];
      if (record(declared))
        for (const [method, spec] of Object.entries(declared).slice(0, 16)) {
          if (
            identifier.test(method) &&
            record(spec) &&
            typeof spec.slot === "string" &&
            identifier.test(spec.slot) &&
            entry.manifest.slots?.[spec.slot]?.configPath === "$self" &&
            typeof spec.argument === "number" &&
            Number.isInteger(spec.argument) &&
            spec.argument >= 0 &&
            spec.argument < 8
          )
            methods.set(method, {
              slot: spec.slot,
              argument: spec.argument,
              fields: spec.fields === true,
            });
        }
      const extras = record(rules.optionalInputs) && rules.optionalInputs[name];
      if (record(extras))
        for (const [slot, spec] of Object.entries(extras).slice(0, 16)) {
          if (
            !identifier.test(slot) ||
            entry.manifest.slots?.[slot]?.configPath !== "$self" ||
            !record(spec) ||
            typeof spec.key !== "string" ||
            !identifier.test(spec.key)
          )
            continue;
          const c = spec.unavailableWhen;
          const conflict =
            record(c) &&
            typeof c.path === "string" &&
            c.path.length <= 161 &&
            c.path.split(".").length <= 2 &&
            c.path.split(".").every((p) => identifier.test(p)) &&
            typeof c.equals === "string" &&
            identifier.test(c.equals)
              ? { path: c.path, equals: c.equals }
              : undefined;
          optional.set(slot, { key: spec.key, conflict });
        }
      const flags =
        record(rules.productionFlags) && rules.productionFlags[name];
      const productionFlags = Array.isArray(flags)
        ? [
            ...new Set(
              flags
                .slice(0, 16)
                .filter(
                  (k): k is string =>
                    typeof k === "string" && identifier.test(k),
                ),
            ),
          ]
        : [];
      result.set(JSON.stringify([entry.info.name + path.slice(1), name]), {
        entry,
        optionsArgument: argumentFor(rules.optionsArgument, name),
        pipeline: readPipeline(rules.pipeline, entry),
        methods,
        optional,
        productionFlags,
        environment,
        inputs,
      });
    }
  }
  return result;
}

function argumentFor(map: unknown, name: string) {
  const index = record(map) ? map[name] : undefined;
  return typeof index === "number" &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < 8
    ? index
    : 0;
}

type Pipeline = {
  key: string;
  capability: string;
  callbacks: string[];
  alternatives: string[][];
  unsupported: { name: string; from: string; version: string }[];
};
function identifiersOnly(xs: unknown): xs is string[] {
  return (
    Array.isArray(xs) &&
    xs.length > 0 &&
    xs.length <= 16 &&
    xs.every((x) => typeof x === "string" && identifier.test(x))
  );
}
function readPipeline(spec: unknown, entry: Entry): Pipeline | undefined {
  if (
    !record(spec) ||
    typeof spec.slot !== "string" ||
    !identifier.test(spec.slot)
  )
    return;
  const key = entry.manifest?.slots?.[spec.slot]?.configPath;
  const { callbacks, alternatives, capability } = spec;
  if (
    !key ||
    !identifier.test(key) ||
    typeof capability !== "string" ||
    !identifier.test(capability) ||
    !identifiersOnly(callbacks) ||
    !Array.isArray(alternatives) ||
    !alternatives.length ||
    alternatives.length > 8 ||
    !alternatives.every(
      (a) => identifiersOnly(a) && a.every((k) => callbacks.includes(k)),
    )
  )
    return;
  const unsupported: Pipeline["unsupported"] = [];
  if (Array.isArray(spec.unsupported))
    for (const s of spec.unsupported.slice(0, 16)) {
      if (
        record(s) &&
        typeof s.name === "string" &&
        identifier.test(s.name) &&
        typeof s.from === "string" &&
        s.from.length <= 128 &&
        typeof s.version === "string" &&
        s.version.length <= 64
      )
        unsupported.push({ from: s.from, name: s.name, version: s.version });
    }
  return { key, callbacks, alternatives, capability, unsupported };
}
function inspectPipeline(
  spec: Pipeline,
  pkg: string,
  call: ImportedCall,
  loc: SourceLocation,
  version: (file: string, pkg: string) => string | undefined,
): Check {
  const { key, alternatives, callbacks, capability } = spec;
  const check = (status: Check["status"], detail: string): Check => ({
    id: pkg + "/source/" + loc.id + "/pipeline",
    package: pkg,
    label: loc.label + " " + call.name + " inputs",
    status,
    detail,
  });
  if (call.invalidOptions || call.invalidList?.(key))
    return check(
      "fail",
      "Expected an options object with an optional " + key + " array.",
    );
  const states = new Map(callbacks.map((k) => [k, call.callback?.(k)]));
  const invalid = callbacks.filter((k) => states.get(k) === false);
  if (invalid.length)
    return check("fail", "Expected functions for " + invalid.join(", ") + ".");
  const paths = alternatives.filter((a) =>
    a.every((k) => states.get(k) !== absent),
  );
  const refs = call.factories(key);
  const knownUnsupported = refs.filter(
    (r) =>
      typeof r !== "symbol" &&
      spec.unsupported.some(
        (s) =>
          s.from === r.from &&
          s.name === r.name &&
          version(r.importFile ?? loc.file, s.from) === s.version,
      ),
  );
  if (call.isArray?.(key) && refs.some((r) => r === absent))
    return check("fail", "Invalid entry in " + key + ".");
  if (refs.some((r) => typeof r !== "symbol") && !call.isArray?.(key))
    return check("warn", "Verify that " + key + " is an array.");
  const possible = refs.some(
    (r) => r !== absent && !knownUnsupported.includes(r),
  );
  const note = knownUnsupported.length
    ? "A declared adapter lacks " + capability + ". "
    : "";
  if (paths.some((a) => a.every((k) => states.get(k) === true)))
    return check(
      "ok",
      note + "Callback path declared. Provider results unverified.",
    );
  if (possible || paths.length)
    return check(
      "skip",
      note +
        "Verify " +
        capability +
        " or the configured callbacks at runtime.",
    );
  return check(
    "warn",
    note +
      "No usable path found. Supply " +
      key +
      " with " +
      capability +
      " or " +
      alternatives.map((a) => a.join(" + ")).join(" or ") +
      ".",
  );
}
export function inspectBinding(
  binding: Binding,
  call: ImportedCall,
  loc: SourceLocation,
  same: (file: string, name: string) => boolean,
  active: Set<string>,
  production: boolean,
  version: (file: string, pkg: string) => string | undefined,
) {
  const { entry, environment } = binding,
    manifest = entry.manifest!,
    name = entry.info.name;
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
  const checks = inspectSettings(name, manifest.settings, call, loc);
  if (
    name === "@absolutejs/deploy" &&
    [
      "createDeployer",
      "createVerifiedDeployer",
      "localTarget",
      "sshTarget",
      "syncEnvToTarget",
      "createReleaseArtifact",
      "receiveReleaseArtifact",
      "extractReleaseArtifact",
    ].includes(call.name)
  )
    checks.push(deploymentHost(call, loc, production));
  if (
    name === "@absolutejs/dispatch" &&
    ["createDispatcher", "createPushLifecycle"].includes(call.name)
  )
    checks.push(
      dispatchHost(
        call,
        loc,
        production,
        Number(entry.info.version.split(".")[1]) >= 11 ||
          Number(entry.info.version.split(".")[0]) > 0,
        Number(entry.info.version.split(".")[1]) >= 12 ||
          Number(entry.info.version.split(".")[0]) > 0,
        Number(entry.info.version.split(".")[1]) >= 13 ||
          Number(entry.info.version.split(".")[0]) > 0,
        Number(entry.info.version.split(".")[1]) >= 14 ||
          Number(entry.info.version.split(".")[0]) > 0,
      ),
    );
  if (
    name === "@absolutejs/sync-pack-notifications" &&
    ["createNotificationsPack", "createPersistentNotificationsPack"].includes(
      call.name,
    )
  )
    checks.push(notificationHost(call, loc, production));
  if (name === "@absolutejs/voice" && call.name === "voice")
    if (call.literal("browser") === absent)
      checks.push(voiceHost(call, loc, production));
  if (binding.pipeline)
    checks.unshift(inspectPipeline(binding.pipeline, name, call, loc, version));
  if (production && binding.productionFlags.length && !call.outsideProduction)
    for (const key of binding.productionFlags) {
      if (call.literal(key) !== true) continue;
      checks.push({
        id: name + "/source/" + loc.id + "/production/" + key,
        package: name,
        status: "warn",
        label: loc.label + " " + call.name + "." + key,
        detail:
          "Development option enabled. Confirm it is disabled in production.",
      });
    }
  return checks;
}

// Only evaluate this fixed identifier grammar. Never compile a pattern from package metadata.
const identifiers = [/^[A-Za-z_][A-Za-z0-9_]*$/u, /^[a-z_][a-z0-9_]*$/u];
function inspectSettings(
  name: string,
  settings: unknown,
  call: ImportedCall,
  loc: SourceLocation,
  prefix = "",
  overrides?: ReadonlyMap<string, string[]>,
) {
  const checks: Check[] = [];

  if (!record(settings) || !record(settings.properties)) return checks;
  for (const [field, spec] of Object.entries(settings.properties).slice(
    0,
    64,
  )) {
    if (!identifier.test(field) || !record(spec)) continue;
    const key = prefix + field;
    if (overrides?.has(key)) continue;
    if (
      !prefix &&
      Array.isArray(spec.anyOf) &&
      spec.anyOf.length === 2 &&
      spec.anyOf.some((v) => record(v) && v.const === false) &&
      call.literal(key) === unknown
    ) {
      const nested = spec.anyOf.find((v) => record(v) && v.type === "object");
      if (nested)
        checks.push(...inspectSettings(name, nested, call, loc, key + "."));
      if (checks.length >= 96) return checks.slice(0, 96);
    }
    const numeric = spec.type === "number" || spec.type === "integer";
    const choices =
      Array.isArray(spec.anyOf) &&
      spec.anyOf.length > 0 &&
      spec.anyOf.length <= 32 &&
      spec.anyOf.every((v) => record(v) && typeof v.const === "string")
        ? spec.anyOf
        : undefined;
    const schema =
      spec.type === "string" &&
      identifiers.find((r) => r.source === spec.pattern);
    if (!numeric && spec.type !== "boolean" && !choices && !schema) continue;
    const value = call.literal(key);
    if (value === absent) continue;
    const valid = schema
      ? typeof value === "string" && schema.test(value)
      : choices
        ? choices.some((c) => c.const === value)
        : numeric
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
      status: value === unknown ? "skip" : schema ? "fail" : "warn",
      detail:
        value === unknown
          ? "Dynamic setting. Verify at runtime."
          : schema
            ? schema === identifiers[1]
              ? "Start with a lowercase letter or underscore. Use only lowercase letters, digits and underscores."
              : "Use letters, digits and underscores, starting with a letter or underscore."
            : choices
              ? "Choose a declared string option."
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

export function inspectSelf(
  pkg: string,
  rule: SelfRule,
  call: ImportedCall,
  loc: SourceLocation,
  active: Set<string>,
  production: boolean,
  owner = pkg,
  environment?: ReadonlySet<string>,
  ownerVersion?: string,
) {
  const empty = call.factory("$self") === absent;
  const value = (key: string) => (empty ? absent : call.literal(key));
  const impl = rule.implementation;
  for (const peer of impl?.requires?.peers ?? [])
    active.add(owner + "/peer/" + peer.name);
  function activateKey(key: string) {
    active.add(factoryKey(rule.from, rule.factory) + "/env/" + key);
    active.add(owner + "/observed/" + key);
  }
  for (const field of rule.strings) {
    const alt = rule.alternativeLists.get(field);
    if (alt && call.stringList?.(alt) === true) continue;
    const key = call.envKey?.(field);
    if (key && impl?.requires?.env?.some((e) => e.key === key && !e.when)) {
      activateKey(key);
    }
  }
  for (const [key, overrides] of rule.fallback) {
    if (
      overrides.every((k) => {
        const v = value(k);
        return v === absent || v === null || v === "";
      })
    ) {
      activateKey(key);
    }
  }
  const invalid: string[] = [],
    unresolved: string[] = [];
  if (
    owner === "@absolutejs/dispatch-resend" &&
    call.name === "createResendEffectAdapterDriver" &&
    impl?.wiring?.code?.includes("(protection,")
  ) {
    if (value("$self") !== unknown || call.callback?.("$self") === true)
      invalid.push("Supply Dispatch protection");
    const state = call.argumentCallback?.(1);
    if (state === absent || state === false)
      invalid.push("Supply a client factory callback");
    else unresolved.push("Dispatch protection and client factory");
  } else if (rule.argument === "callback") {
    const state = call.callback?.("$self");
    if (state === unknown) unresolved.push("callback");
    else if (state !== true) invalid.push("Supply a client factory callback");
  } else if (rule.argument === "client") {
    if (value("$self") !== unknown || call.invalidOptions)
      invalid.push("Supply the storage client");
    else unresolved.push("storage client");
  } else if (call.invalidOptions) invalid.push("Expected an options object");
  if (owner.startsWith("@absolutejs/dispatch-"))
    dispatchOptions(owner, call, invalid);
  for (const key of rule.optionalCallbacks) {
    const state = call.callback?.(key);
    if (state === false) invalid.push(key + " needs a function");
    else if (state === unknown) unresolved.push(key);
  }
  for (const key of rule.optionalStrings) {
    const v = value(key);
    if (v === unknown) unresolved.push(key);
    else if (v !== absent && (typeof v !== "string" || !v.trim()))
      invalid.push(key + " needs a nonblank string");
  }
  if (owner === "@absolutejs/blob") {
    if (rule.choices.has("access")) {
      if (value("access") === absent) invalid.push("Specify raw Blob access");
      if (production && value("access") === "fixture")
        invalid.push("Fixture storage cannot run in production");
    }
    if (call.name === "managedBlobStore")
      for (const key of ["identity", "authorize", "verify"]) {
        const state = call.callback?.(key);
        if (state === unknown) unresolved.push(key);
        else if (state !== true)
          invalid.push("Supply the " + key + " callback");
      }
  }
  const ignored = new Set<string>();
  const warnings: string[] = [];
  if (!empty) {
    streamOptions(rule, call, invalid, unresolved);
    for (const [key, choices] of rule.choices) {
      const v = value(key);
      if (v === unknown) unresolved.push(key);
      else if (v !== absent && (typeof v !== "string" || !choices.includes(v)))
        invalid.push("Choose a supported " + key + " for streaming");
    }
    for (const key of rule.positiveIntegers) {
      const v = value(key);
      if (v === unknown) unresolved.push(key);
      else if (
        v !== absent &&
        (typeof v !== "number" || !Number.isSafeInteger(v) || v <= 0)
      )
        invalid.push(key + " must be a positive integer");
    }
    for (const { field, values, fields } of rule.exclusions) {
      const selected = value(field);
      if (typeof selected !== "string" || !values.includes(selected)) continue;
      for (const key of fields)
        if (value(key) !== absent) {
          if (value(key) === unknown) unresolved.push(key);
          else invalid.push("Omit " + key + " for the selected " + field);
        }
    }
  }
  for (const field of [...rule.httpUrls, ...rule.socketUrls]) {
    const socket = rule.socketUrls.includes(field);
    const raw = value(field);
    if (typeof raw !== "string" || !raw.trim()) continue;
    const url = URL.parse(raw);
    if (
      !url ||
      !(socket ? /^wss?:\/\//i : /^https?:\/\//i).test(raw) ||
      url.username ||
      url.password ||
      raw.includes("#") ||
      /\s/u.test(raw)
    )
      invalid.push(
        field +
          " needs an absolute " +
          (socket ? "WS(S)" : "HTTP(S)") +
          " URL without embedded credentials or fragment",
      );
    else if (
      url.protocol === "http:" &&
      (([
        "@absolutejs/dispatch-twilio",
        "@absolutejs/dispatch-vonage",
        "@absolutejs/dispatch-telnyx",
      ].includes(owner) &&
        !["localhost", "127.0.0.1"].includes(url.hostname)) ||
        owner === "@absolutejs/dispatch-smsboosting")
    )
      invalid.push(field + " requires HTTPS");
    else if (
      production &&
      (url.protocol === "http:" || url.protocol === "ws:") &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
      warnings.push("Review plaintext " + field + " for production");
  }
  for (const key of rule.strings) {
    if (key === rule.voiceSelector && call.objectLiteral?.(key)) continue;
    const alternative = rule.alternativeStrings.get(key);
    const client = rule.alternativeClients.get(key);
    const callback = rule.alternativeCallbacks.get(key);
    if (callback) {
      const state = empty ? absent : call.callback?.(callback);
      if (state === true) {
        ignored.add(key);
        continue;
      }
      if (state === unknown) {
        ignored.add(key);
        unresolved.push(callback);
        continue;
      }
      if (state === false) invalid.push(callback + " needs a function");
      if (!alternative && value(key) === absent) {
        invalid.push("Supply " + key + " or " + callback);
        continue;
      }
    }
    if (client && value(client) !== absent) {
      if (value(client) === unknown && !call.isArray?.(client))
        unresolved.push(client);
      else invalid.push(client + " needs a client");
      continue;
    }
    if (alternative && value(alternative) !== absent) {
      const v = value(alternative);
      if (v === unknown) unresolved.push(alternative);
      else if (typeof v !== "string" || !v.trim())
        invalid.push(alternative + " needs a nonblank string");
      const env = call.envKey?.(alternative);
      if (rule.checkEnvironment && env && environment && !environment.has(env))
        warnings.push(
          "Environment key for " +
            alternative +
            " is absent here. Check the deployment environment",
        );
      continue;
    }
    if ((alternative || client) && value(key) === absent) {
      invalid.push(
        "Supply " +
          [key, alternative, client, callback].filter(Boolean).join(" or "),
      );
      continue;
    }
    if (rule.checkEnvironment) {
      const env = call.envKey?.(key);
      if (env && environment && !environment.has(env))
        warnings.push(
          "Environment key for " +
            key +
            " is absent here. Check the deployment environment",
        );
    }
    const alt = rule.alternativeLists.get(key);
    if (alt) {
      const state = call.stringList?.(alt);
      if (state === true) continue;
      if (state === unknown && value(key) === absent) {
        unresolved.push(alt);
        continue;
      }
      if (state === false && call.isArray?.(alt) === false)
        invalid.push(alt + " needs an array");
    }
    const v = value(key);
    if (v === unknown) unresolved.push(key);
    else if (typeof v !== "string" || !v.trim())
      invalid.push(
        alt
          ? "Supply " + key + " or a nonblank entry in " + alt
          : key + " needs a nonblank string",
      );
  }
  for (const key of rule.noWhitespace) {
    if (ignored.has(key)) continue;
    const v = value(key);
    if (typeof v === "string" && v.trim() && /\s/u.test(v))
      invalid.push(key + " must not contain whitespace");
  }
  for (const key of rule.clients) {
    const v = value(key);
    if (v === unknown && !call.isArray?.(key)) unresolved.push(key);
    else invalid.push(key + " needs a client");
  }
  if (
    rule.distinctClients &&
    rule.clients.some((a, i) =>
      rule.clients.slice(i + 1).some((b) => call.sameBinding?.(a, b)),
    )
  )
    invalid.push("Use distinct clients for " + rule.clients.join(" and "));

  const voiceAdapter =
    owner.startsWith("@absolutejs/voice-") &&
    rule.contract.startsWith("voice/");
  const legacy = voiceAdapter && legacyVoiceAdapter(call, ownerVersion);
  const pinned =
    legacy || (voiceAdapter && pinnedVoiceAdapter(call, ownerVersion));
  if (legacy && !empty)
    inspectVoiceAdapter(call, invalid, unresolved, warnings);
  if (
    production &&
    !call.outsideProduction &&
    voiceAdapter &&
    (pkg === "@absolutejs/voice" || pinned)
  ) {
    if (["lmnt", "gladia", "openaiWhisper"].includes(call.name))
      invalid.push("Fixture-only Voice provider route");
    for (const k of [
      "fetch",
      "webSocket",
      "baseUrl",
      "path",
      "authority",
      "endpointPath",
      "sessionPath",
      "getAccessToken",
      "flushOnClose",
    ]) {
      if (
        value(k) !== absent &&
        (value(k) !== unknown ||
          call.objectLiteral?.(k) ||
          call.isArray?.(k) ||
          call.callback?.(k) === true)
      )
        invalid.push("Remove live override " + k);
      else if (value(k) === unknown) unresolved.push(k);
    }
    if (call.name === "googleSpeechStream" && value("transport") !== absent) {
      if (
        value("transport") === unknown &&
        call.callback?.("transport") === unknown
      )
        unresolved.push("transport");
      else invalid.push("Use the built-in gRPC transport");
    }
    unresolved.push(
      "verify managedVoiceProviders.bind and Voice peer compatibility",
    );
  }
  if (
    pkg === "@absolutejs/voice" &&
    owner === "@absolutejs/voice-openai-whisper"
  ) {
    const turn = inspectPayments(call, loc, owner, production);
    if (turn?.status === "fail") invalid.push(turn.detail);
    else if (turn?.status === "skip") unresolved.push(turn.detail);
    else if (turn?.status === "warn") warnings.push(turn.detail);
  }
  const review =
    production &&
    (rule.ephemeral ||
      rule.processLocal ||
      (pkg === "@absolutejs/voice" &&
        rule.factory === "createVoiceSQLiteSessionStore" &&
        value("path") === ":memory:")) &&
    !call.outsideProduction;
  const check: Check = {
    id: pkg + "/source/" + loc.id + (pkg !== owner ? "/" + rule.slot : ""),
    package: pkg,
    label: loc.label + " " + call.name + (rule.slot ? "." + rule.slot : ""),
    status: invalid.length
      ? "fail"
      : review || warnings.length
        ? "warn"
        : unresolved.length
          ? "skip"
          : "ok",
    detail: [
      ...invalid,
      ...warnings,
      ...(review
        ? [
            rule.processLocal
              ? "This bus reaches only this process. Across replicas use a shared bus and a unique stable instanceId per engine"
              : "In-memory data is process-local and lost on restart. Check whether this call runs in production and select a persistent store if needed",
          ]
        : []),
      ...(rule.migrationExport
        ? [
            "Review migrations using " +
              rule.migrationExport +
              " from " +
              rule.from +
              ". Schema and connection unverified",
          ]
        : []),
      ...(unresolved.length
        ? ["Verify at runtime: " + unresolved.join(", ")]
        : []),
      "Direct " +
        rule.contract +
        " factory. Host selection and runtime availability unverified.",
    ].join(". "),
    source: {
      file: loc.path,
      line: loc.line,
      kind: rule.slot ? "slot" : "factory",
      slot: rule.slot,
      contract: rule.contract,
      api: call.name,
      factory: call.name,
      from: call.from,
    },
  };
  return [
    check,
    ...(empty
      ? []
      : inspectSettings(pkg, impl?.settings, call, loc, "", rule.choices)),
  ];
}
