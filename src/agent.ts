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
  rules.set(
    ["a2a", "mcp"].includes(path) ? "@absolutejs/" + path : agent + "-" + path,
    names,
  );
}
register("runtime", "createAgentRuntime", "createAgentRuntimeWorker");
register("memory", "createAgentMemory");
register("sandbox", "createAgentSandbox");
register("inbox", "createAgentInbox");
register("control", "createAgentControlHandler");
register("mcp", "createMcpHandler", "mcpServer");
register("a2a", "createA2aHandler");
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
): Check | undefined {
  if (!rules.get(call.from)?.includes(call.name)) return;
  if (
    call.method &&
    !(call.name === "createAgentRuntime" && call.method === "start")
  )
    return;
  const api = call.method ? call.name + "." + call.method : call.name;
  const prod = production && !call.outsideProduction;
  const errors = new Set<string>(),
    warnings = new Set<string>(),
    pending = new Set<string>();
  const get = (key: string) => call.literal(key);
  function required(key: string) {
    const value = get(key);
    if (value === absent || value === null) {
      errors.add("Provide " + key);
      return false;
    }
    return true;
  }
  function object(key: string) {
    if (!required(key)) return false;
    if (
      get(key) !== unknown ||
      call.isArray?.(key) ||
      call.callback?.(key) === true
    ) {
      errors.add("Use an object for " + key);
      return false;
    }
    if (!call.objectLiteral?.(key)) {
      pending.add(key);
      return false;
    }
    return true;
  }
  function text(key: string) {
    const v = get(key);
    if (v === unknown && !call.objectLiteral?.(key) && !call.isArray?.(key))
      pending.add(key);
    else if (typeof v !== "string" || !v.trim())
      errors.add("Provide nonblank " + key);
  }
  function callback(key: string, optional = false) {
    const v = call.callback?.(key);
    if (
      prod &&
      ((key === "authorize" && api === "createAgentMemory") ||
        key === "verifyGrant") &&
      call.returnLiteral?.(key) === true
    )
      warnings.add(
        "Replace unconditional approval in " + key + " with a scoped decision",
      );
    if (v === unknown) pending.add(key);
    else if (v !== true && !(optional && v === absent))
      errors.add("Provide a function for " + key);
  }
  function limit(key: string, minimum = 1) {
    const value = get(key);
    if (value === absent) return;
    if (value === unknown && !call.objectLiteral?.(key) && !call.isArray?.(key))
      pending.add(key);
    else if (
      typeof value !== "number" ||
      !Number.isSafeInteger(value) ||
      value < minimum
    )
      errors.add("Use a safe integer of at least " + minimum + " for " + key);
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
        if (object("effects")) callback("effects.execute");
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
        store("operations", "createMemoryOperationStore");
        callback("authorize");
        object("control");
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
        if (object("agentCard")) {
          const key = "agentCard.supportedInterfaces";
          const rows = call.members?.(key, "list");
          if (get(key) === absent || call.invalidList?.(key))
            errors.add("Supply agentCard.supportedInterfaces");
          else if (
            !rows ||
            !rows.some(
              (r) =>
                r.literal("protocolBinding") === "JSONRPC" &&
                r.literal("protocolVersion") === "1.0",
            )
          ) {
            if (
              !rows ||
              rows.some(
                (r) =>
                  r.literal("protocolBinding") === unknown ||
                  r.literal("protocolVersion") === unknown,
              )
            )
              pending.add(key);
            else errors.add("Advertise an A2A 1.0 JSONRPC interface");
          }
          if (object("agentCard.capabilities")) {
            for (const k of ["pushNotifications", "extendedAgentCard"]) {
              const flag = get("agentCard.capabilities." + k);
              if (flag === true) required(k);
              if (flag === unknown) pending.add(k);
            }
          }
        }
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
        text("path");
        limit("listPageSize");
        if (object("serverInfo")) {
          text("serverInfo.name");
          text("serverInfo.version");
        }
        const path = get("path");
        if (typeof path === "string" && !/^\/(?!\/)/.test(path))
          errors.add("Use a root-relative MCP path");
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
  const detail = [
    ...errors,
    ...warnings,
    ...(pending.size
      ? ["Review dynamic configuration: " + [...pending].join(", ")]
      : []),
  ].join(". ");
  return {
    id: pkg + "/agent/" + api + "/" + loc.id,
    label: api,
    package: pkg,
    status: errors.size
      ? "fail"
      : warnings.size
        ? "warn"
        : pending.size
          ? "skip"
          : "ok",
    detail:
      detail || "Static wiring checked. Verify runtime behavior separately.",
    source: {
      kind: "factory",
      file: loc.path,
      line: loc.line,
      from: call.from,
      api,
      factory: call.name,
    },
  };
}
