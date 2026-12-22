import { protocolRules, reviewProtocol, webRegistries } from "./protocol.js";
import { factoryReview } from "./factoryReview.js";
import type { Check } from "./index.js";
import {
  unknown,
  absent,
  type ImportedCall,
  type SourceLocation,
  type SourceMember,
} from "./source.js";

const agent = "@absolutejs/agent";
const capabilities = new Set([
  "identity",
  "authorization",
  "durability",
  "sandbox",
  "trust",
  "memory",
  "triggers",
  "discovery",
  "interoperability",
  "spend",
  "operations",
  "conformance",
]);
export function agentReport(
  data: Record<string, unknown>,
): Pick<Check, "status" | "detail"> | undefined {
  const { missing, unchecked } = data;
  if (
    Object.keys(data).length !== 6 ||
    !Array.isArray(missing) ||
    !Array.isArray(unchecked)
  )
    return;
  const items: unknown[] = [...missing, ...unchecked];
  if (
    items.some((x) => typeof x !== "string" || !capabilities.has(x)) ||
    new Set(items).size !== items.length
  )
    return;
  const detail = [
    missing.length ? "Missing or not ready: " + missing.join(", ") + "." : "",
    unchecked.length
      ? "No passing productionReady hook: " + unchecked.join(", ") + "."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    status: missing.length ? "fail" : unchecked.length ? "warn" : "ok",
    detail:
      detail ||
      "A readiness hook passed for every production capability in this snapshot.",
  };
}
const rules = new Map<string, string[]>([[agent, ["defineAgentStack"]]]);
function register(path: string, ...names: string[]) {
  rules.set(agent + "/" + path, names);
  rules.set(agent + "-" + path, names);
}
register("runtime", "createAgentRuntime", "createAgentRuntimeWorker");
register("memory", "createAgentMemory");
register("sandbox", "createAgentSandbox");
register("inbox", "createAgentInbox");
register(
  "control",
  "createAgentControlHandler",
  "createAgentControlConsoleHandler",
  "createAgentPlaygroundHandler",
);
for (const [from, names] of protocolRules) rules.set(from, names);
export function agentApis(pkg: string) {
  return [...rules].filter(
    ([from]) => from === pkg || from.startsWith(pkg + "/"),
  );
}

export function inspectAgent(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
): Check | undefined {
  if (!rules.get(call.from)?.includes(call.name)) return;
  if (
    call.method &&
    !(
      webRegistries.includes(call.name) &&
      ["register", "registerAll"].includes(call.method)
    ) &&
    !(call.name === "createAgentRuntime" && call.method === "start")
  )
    return;
  const review = factoryReview(call, loc, pkg, production, "agent");
  if (protocolRules.has(call.from)) {
    reviewProtocol(call, review, version);
    if (
      !["createA2aHandler", "mcpServer", "createMcpHandler"].includes(call.name)
    )
      return review.finish();
  }
  const {
    api,
    prod,
    errors,
    warnings,
    pending,
    get,
    required,
    object,
    text,
    callback: checkCallback,
    limit,
    finish,
  } = review;
  function callback(key: string, optional = false) {
    checkCallback(key, optional);
    if (
      prod &&
      ((key === "authorize" && api === "createAgentMemory") ||
        key === "verifyGrant") &&
      call.returnLiteral?.(key) === true
    )
      warnings.add(
        "Replace unconditional approval in " + key + " with a scoped decision",
      );
  }
  function store(key: string, memory: string) {
    const factory = call.factory(key);
    if (
      typeof factory === "object" &&
      rules.get(factory.from)?.includes(call.name)
    ) {
      if (factory.name === memory && prod)
        warnings.add(
          "Replace the in-memory " +
            key +
            " with durable storage across restarts and replicas",
        );
      else if (
        factory.name !== memory.replace("createMemory", "createPostgres") &&
        factory.name !== memory.replace("createMemory", "createDrizzle") &&
        factory.name !== memory
      )
        pending.add(key);
      return;
    }
    if (object(key)) {
      const fields = call.members?.(key, "registry");
      if (fields?.length === 0)
        errors.add("Provide a working " + key + " implementation");
      else pending.add(key);
    }
  }
  function method(
    row: SourceMember,
    key: string,
    label: string,
    optional = false,
  ) {
    if (row.literal("$self") !== unknown) {
      errors.add("Use an object for " + label);
      return;
    }
    const v = row.callback(key);
    if (v === unknown) pending.add(label);
    else if (v !== true && !(optional && v === absent))
      errors.add("Provide a function for " + label);
  }
  function registry(key: string, fn: string) {
    if (!object(key)) return;
    const rows = call.members?.(key, "registry");
    if (!rows) {
      pending.add(key);
      return;
    }
    if (!rows.length) warnings.add("No entries registered for " + key);
    for (const row of rows) {
      if (
        !row.name?.trim() ||
        (key === "adapters" &&
          !["http", "filesystem", "process"].includes(row.name))
      )
        errors.add("Check registration keys in " + key);
      method(row, fn, key + "." + fn);
    }
  }
  if (api === "defineAgentStack") {
    const rows = call.members?.("$self", "list");
    if (!rows) {
      if (get("$self") !== unknown || call.objectLiteral?.("$self"))
        errors.add("Supply an array of stack components");
      else pending.add("stack components");
    } else {
      const names = new Set<string>(),
        seen = new Set<string>();
      for (const row of rows) {
        const name = row.literal("name"),
          cap = row.literal("capability");
        if (name === unknown) pending.add("component name");
        else if (typeof name !== "string" || !name.trim() || names.has(name))
          errors.add("Use unique nonblank component names");
        else names.add(name);
        if (cap === unknown) pending.add("capability");
        else if (typeof cap !== "string" || !capabilities.has(cap))
          errors.add("Choose a supported production capability");
        else seen.add(cap);
        if (
          row.literal("instance") === absent ||
          row.literal("instance") === null
        )
          errors.add("Supply each component instance");
        method(row, "productionReady", "productionReady", true);
      }
      const missing = [...capabilities].filter((c) => !seen.has(c));
      if (prod && missing.length && !pending.has("capability"))
        warnings.add("Missing production capabilities: " + missing.join(", "));
    }
  } else if (call.invalidOptions || get("$self") === absent)
    errors.add("Supply a configuration object");
  else
    switch (api) {
      case "createAgentRuntime":
        store("store", "createMemoryAgentRuntimeStore");
        if (object("driver")) callback("driver.next");
        if (
          version &&
          Bun.semver.satisfies(version, pkg === agent ? "<0.45.0" : "<0.4.0")
        ) {
          warnings.add(
            "Upgrade Runtime for scoped recovery and driver spend gates",
          );
          if (object("effects")) callback("effects.execute");
        } else {
          callback("driverSpend");
          callback("recoverDriver", true);
          const executor = call.factory("effects");
          if (
            !(
              typeof executor === "object" &&
              !executor.asValue &&
              executor.name === "createAgentRuntimeEffectExecutor" &&
              ["@absolutejs/execution", "@absolutejs/agent/execution"].includes(
                executor.from,
              )
            ) &&
            object("effects")
          ) {
            if (get("effects.durable") === unknown)
              pending.add("effects.durable");
            else if (get("effects.durable") !== true)
              errors.add("Require effects.durable to be true");
            for (const method of ["submit", "lookup", "cancel"])
              callback("effects." + method);
          }
        }
        limit("leaseMs");
        limit("maxStepsPerClaim");
        callback("onEvent", true);
        break;
      case "createAgentRuntime.start": {
        text("goal");
        if (object("actor"))
          for (const field of ["tenantId", "agentId", "userId"])
            text("actor." + field);
        if (object("agent"))
          for (const field of [
            "descriptorId",
            "descriptorVersion",
            "descriptorDigest",
          ])
            text("agent." + field);
        const fields = [
          "actions",
          "costMicros",
          "inputTokens",
          "outputTokens",
          "spendMinor",
          "wallTimeMs",
        ];
        if (get("budget") !== absent && object("budget"))
          for (const key of fields) limit("budget." + key, 0);
        if (
          prod &&
          (get("budget") === absent ||
            fields.every((k) => get("budget." + k) === absent))
        )
          warnings.add(
            "Set a run budget. maxStepsPerClaim only limits one worker claim",
          );
        break;
      }
      case "createAgentRuntimeWorker":
        if (object("runtime")) callback("runtime.workOne");
        limit("pollIntervalMs");
        callback("onError", true);
        if (get("workerId") !== absent) text("workerId");
        break;
      case "createAgentMemory":
        store("store", "createMemoryAgentMemoryStore");
        callback("authorize");
        callback("validateWrite", true);
        limit("maxTtlMs");
        if (get("requireExpiration") === unknown)
          pending.add("requireExpiration");
        else if (
          get("requireExpiration") !== absent &&
          typeof get("requireExpiration") !== "boolean"
        )
          errors.add("Use a boolean for requireExpiration");
        else if (prod && get("requireExpiration") !== true)
          warnings.add(
            "Review retention. maxTtlMs alone allows writes without expiration",
          );
        break;
      case "createAgentControlHandler":
      case "createAgentControlConsoleHandler":
      case "createAgentPlaygroundHandler":
        if (
          version &&
          Bun.semver.satisfies(version, pkg === agent ? "<0.45.0" : "<0.8.0")
        ) {
          warnings.add(
            "Upgrade Agent Control for scoped durable mutation grants",
          );
          if (api === "createAgentControlHandler")
            store("operations", "createMemoryOperationStore");
        } else {
          callback("authorizeMutation");
          if (get("operations") !== absent && get("operations") !== unknown)
            warnings.add(
              "Replace legacy operations with reviewed mutation grants",
            );
        }
        callback("authorize");
        if (api === "createAgentPlaygroundHandler") {
          object("adapter");
          object("plans");
        } else if (api === "createAgentControlConsoleHandler") {
          if (object("data")) callback("data.decideRun", true);
        } else object("control");
        break;
      case "createAgentInbox":
        store("store", "createMemoryAgentInboxStore");
        registry("verifiers", "verify");
        limit("maxBodyBytes");
        break;
      case "createAgentSandbox":
        store("store", "createMemoryAgentSandboxOperationStore");
        callback("verifyGrant");
        callback("resolveCredential");
        registry("adapters", "execute");
        break;
      case "createA2aHandler": {
        store("taskStore", "createMemoryA2aTaskStore");
        callback("authorize");
        callback("sendMessage");
        limit("maxRequestBytes");
        if (get("pushNotifications") !== absent && object("pushNotifications"))
          store(
            "pushNotifications.store",
            "createMemoryA2aPushNotificationConfigStore",
          );
        break;
      }
      case "mcpServer":
      case "createMcpHandler": {
        callback("authorize");
        callback("tools");
        text("issuer");
        limit("listPageSize");
        if (object("serverInfo")) {
          text("serverInfo.name");
          text("serverInfo.version");
        }
        const issuer = get("issuer");
        if (typeof issuer === "string") {
          try {
            const url = new URL(issuer);
            if (
              !["https:", "http:"].includes(url.protocol) ||
              url.username ||
              url.password ||
              url.hash ||
              url.search
            )
              throw Error();
            if (
              prod &&
              url.protocol !== "https:" &&
              !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
            )
              warnings.add("Use HTTPS for the MCP issuer");
          } catch {
            errors.add(
              "Use an HTTP(S) issuer without credentials, query or fragment",
            );
          }
        }
        if (get("tasks") !== absent && object("tasks")) {
          store("tasks.store", "createMemoryMcpTaskStore");
          callback("tasks.authorizationKey");
          const identity = call.returnLiteral?.("tasks.authorizationKey");
          if (typeof identity === "string" && prod)
            warnings.add(
              "Derive the task authorization key from the caller instead of sharing a constant",
            );
          else if (
            identity !== unknown &&
            identity !== undefined &&
            typeof identity !== "string"
          )
            errors.add(
              "Return a caller key string from tasks.authorizationKey",
            );
          callback("tasks.shouldCreate");
          callback("tasks.onUpdate", true);
          const pageSize = get("tasks.listPageSize");
          if (typeof pageSize === "number" && pageSize > 100)
            warnings.add("Keep tasks.listPageSize within the 100 task maximum");
          for (const key of ["pollIntervalMs", "listPageSize", "ttlMs"])
            if (key !== "ttlMs" || get("tasks.ttlMs") !== null)
              limit("tasks." + key);
        }
        if (get("agency") !== absent && object("agency")) {
          required("agency.enforcement");
          callback("agency.resolveActor");
        }
        callback("commerce", true);
        const tools = call.members?.("tools", "returned");
        if (!tools) {
          if (call.returnLiteral?.("tools") !== unknown)
            errors.add("Return a registry object from tools");
          pending.add("tool registry");
          break;
        }
        const names = new Set<string>();
        for (const tool of tools) {
          if (!tool.name?.trim() || names.has(tool.name))
            errors.add("Use unique nonblank tool names");
          else names.add(tool.name);
          method(tool, "handler", "tool handler");
          const description = tool.literal("description");
          if (description === unknown) pending.add("tool description");
          else if (typeof description !== "string" || !description.trim())
            errors.add("Supply a nonblank tool description");
          if (!tool.object("inputSchema")) {
            if (tool.literal("inputSchema") === unknown)
              pending.add("tool schema");
            else errors.add("Provide an inputSchema object for each tool");
          }
          for (const [field, option] of [
            ["authorization", "agency"],
            ["commerce", "commerce"],
          ] as const) {
            const value = tool.literal(field);
            if (value === absent) continue;
            if (!tool.object(field) && value === unknown) pending.add(field);
            else if (get(option) === absent || get(option) === null)
              errors.add(
                "Configure " + option + " for tools declaring " + field,
              );
            else if (!tool.object(field))
              errors.add("Provide an object for tool " + field);
          }
        }
        break;
      }
    }
  return finish();
}
