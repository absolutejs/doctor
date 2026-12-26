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
register(
  "sandbox",
  "createAgentSandbox",
  "createManagedSandboxRuntime",
  "createLinuxWorkspaceAdapter",
  "createLinuxProcessAdapter",
  "createPostgresAgentSandboxOperationStore",
  "createFetchAgentSandboxAdapter",
);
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
    !(call.name === "createAgentRuntime" && call.method === "start") &&
    !(call.name === "createAgentSandbox" && call.method === "execute")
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
      (([
        "authorize",
        "verifyActor",
        "authorizeAdmin",
        "authorizeShared",
        "validateWrite",
        "verifyMigration",
      ].includes(key) &&
        api === "createAgentMemory") ||
        (api === "createAgentInbox" &&
          [
            "verifyActor",
            "authorize",
            "verifyReview",
            "verifyCompletion",
          ].includes(key)) ||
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
  function capped(key: string, max: number, min = 1) {
    limit(key, min);
    const value = get(key);
    if (typeof value === "number" && value > max)
      errors.add("Reduce " + key + " to at most " + max);
  }
  function sandboxScope(prefix: string) {
    text(prefix + "runId");
    if (object(prefix + "actor"))
      for (const key of ["tenantId", "agentId", "userId"])
        text(prefix + "actor." + key);
    if (object(prefix + "agent"))
      for (const key of [
        "descriptorId",
        "descriptorVersion",
        "descriptorDigest",
      ])
        text(prefix + "agent." + key);
  }
  const legacySandbox =
    !!version &&
    Bun.semver.satisfies(version, pkg === agent ? "<0.46.0" : "<0.3.0");
  if (api === "createFetchAgentSandboxAdapter" && get("$self") === absent)
    return finish();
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
        const modern = version
          ? Bun.semver.satisfies(
              version,
              pkg === agent ? ">=0.48.0" : ">=0.3.0",
            )
          : get("mode") !== absent;
        if (modern) {
          callback("verifyActor");
          for (const field of [
            "authorizeAdmin",
            "authorizeShared",
            "verifyMigration",
          ])
            callback(field, true);
          text("epoch");
          const epoch = get("epoch");
          if (typeof epoch === "string" && !/^[A-Za-z0-9_-]{8,64}$/.test(epoch))
            errors.add("Use a fresh 8–64 character request epoch");
          if (get("requireExpiration") === unknown)
            pending.add("requireExpiration");
          else if (get("requireExpiration") !== absent)
            errors.add(
              "Remove requireExpiration and use maxTtlMs with UTC expiry",
            );
          const mode = get("mode");
          if (mode === unknown) pending.add("mode");
          else if (mode !== "live" && mode !== "synthetic")
            errors.add("Select live or synthetic memory");
          if (prod && mode === "synthetic")
            errors.add("Use live memory in production");
          limit("maxTtlMs");
          const live = mode === "live" || prod;
          if (live) {
            required("maxTtlMs");
            const storeFactory = call.factory("store");
            if (
              typeof storeFactory === "object" &&
              storeFactory.name === "createMemoryAgentMemoryStore"
            )
              errors.add("Live memory requires durable storage");
          }
          callback("validateWrite", !live);
          if ((live || get("codec") !== absent) && object("codec")) {
            callback("codec.encode");
            callback("codec.decode");
          }
          if (get("index") !== absent) {
            callback("authorizeAdmin");
            if (object("index")) {
              text("index.destination");
              if (get("index.versioned") === unknown)
                pending.add("index.versioned");
              else if (get("index.versioned") !== true)
                errors.add(
                  "Require a versioned index with durable deletion fences",
                );
              for (const method of ["project", "apply", "search"])
                callback("index." + method);
            }
          }
          if (get("verifyMigration") !== absent) callback("authorizeAdmin");
          break;
        }
        if (version && prod)
          warnings.add(
            "Migrate Agent Memory with scoped request IDs and reviewed erasure",
          );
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
      case "createAgentInbox": {
        store("store", "createMemoryAgentInboxStore");
        registry("verifiers", "verify");
        const scoped = version
          ? Bun.semver.satisfies(
              version,
              pkg === agent ? ">=0.49.0" : ">=0.5.0",
            )
          : get("mode") !== absent;
        if (!scoped) {
          limit("maxBodyBytes");
          break;
        }
        capped("maxBodyBytes", 1048576);
        const mode = get("mode");
        if (mode === unknown) pending.add("mode");
        else if (mode !== "live" && mode !== "synthetic")
          errors.add("Select live or synthetic Inbox");
        if (prod && mode === "synthetic")
          errors.add("Use live Inbox in production");
        if (object("actor"))
          for (const field of ["tenantId", "userId", "agentId"])
            text("actor." + field);
        callback("verifyActor");
        callback("authorize");
        callback("verifyReview", true);
        const live = prod || mode === "live";
        if (live) {
          const factory = call.factory("store");
          if (
            (typeof factory === "object" &&
              factory.name === "createMemoryAgentInboxStore") ||
            get("store.durable") === false
          )
            errors.add("Live Inbox requires durable storage");
          if (get("verifyReview") === absent)
            warnings.add(
              "Configure independent evidence review before resolving uncertain deliveries",
            );
        }
        if ((live || get("codec") !== absent) && object("codec")) {
          callback("codec.encode");
          callback("codec.decode");
        }
        const runtime = get("runtime") !== absent;
        if (runtime && object("runtime"))
          for (const key of ["submit", "lookup", "cancel"])
            callback("runtime." + key);
        callback("verifyCompletion", !live || runtime);
        break;
      }
      case "createManagedSandboxRuntime": {
        if (get("$self") === absent) break;
        const backend = get("backend");
        if (
          typeof backend === "string" &&
          !["docker", "gvisor", "microvm"].includes(backend)
        )
          errors.add("Select docker, gvisor or microvm");
        if (backend === "microvm") {
          if (get("image") !== absent)
            errors.add("MicroVM requires signed tools only");
          if (object("kernel")) {
            text("kernel.path");
            text("kernel.sha256");
            const pin = get("kernel.sha256");
            if (typeof pin === "string" && !/^[a-f0-9]{64}$/.test(pin))
              errors.add("Pin the kernel SHA-256");
          }
        } else {
          const image = get("image");
          if (
            typeof image === "string" &&
            !/^(?:[a-z0-9][a-z0-9./_-]*@)?sha256:[a-f0-9]{64}$/.test(image)
          )
            errors.add("Pin an approved image digest");
        }
        capped("maxConcurrent", 16);
        capped("reapMs", 300000, 1000);
        if (get("quota") !== absent)
          for (const dimension of ["run", "tenant"]) {
            capped("quota." + dimension + "Bytes", 1073741824);
            capped("quota." + dimension + "Entries", 65536);
          }
        break;
      }
      case "createLinuxProcessAdapter": {
        text("image");
        text("supervisor");
        const image = get("image");
        if (
          typeof image === "string" &&
          !/^(?:[a-z0-9][a-z0-9./_-]*@)?sha256:[a-f0-9]{64}$/.test(image)
        )
          errors.add("Pin an approved image digest");
        const supervisor = get("supervisor");
        if (
          typeof supervisor === "string" &&
          !/^[a-z0-9-]{1,48}$/.test(supervisor)
        )
          errors.add("Supply a stable supervisor label");
        capped("memoryMiB", 512, 16);
        capped("pids", 64);
        capped("cpuMillis", 1000, 10);
        break;
      }
      case "createLinuxWorkspaceAdapter": {
        for (const key of ["root", "helper"]) {
          text(key);
          const path = get(key);
          if (
            typeof path === "string" &&
            (!path.startsWith("/") ||
              path === "/" ||
              path
                .slice(1)
                .split("/")
                .some((x) => !x || x === "." || x === ".."))
          )
            errors.add("Use a dedicated absolute " + key + " path");
        }
        const root = get("root"),
          helper = get("helper");
        if (
          typeof root === "string" &&
          typeof helper === "string" &&
          helper.startsWith(root + "/")
        )
          errors.add("Install the helper outside the workspace");
        break;
      }
      case "createFetchAgentSandboxAdapter":
        if (legacySandbox) warnings.add("Upgrade Sandbox to use pinned Egress");
        else {
          if (get("fetch") !== absent && call.objectLiteral?.("$self"))
            errors.add("Remove the legacy fetch option");
          if (
            prod &&
            get("fixtures") !== absent &&
            call.objectLiteral?.("$self")
          )
            errors.add("Remove synthetic transport fixtures from production");
        }
        break;
      case "createPostgresAgentSandboxOperationStore":
        if (!legacySandbox) {
          if (object("results")) {
            callback("results.load");
            callback("results.save");
          }
          if (object("client")) callback("client.transaction");
          capped("leaseMs", 3600000, 1000);
        }
        break;
      case "createAgentSandbox.execute":
        if (!legacySandbox) {
          if (object("grant")) {
            sandboxScope("grant.");
            text("grant.id");
            text("grant.issuer");
            text("grant.issuedAt");
            text("grant.expiresAt");
            const caps = call.members?.("grant.capabilities", "list");
            if (!caps) required("grant.capabilities");
            else {
              const ids = new Set<string>();
              if (!caps.length || caps.length > 64)
                errors.add("Use one to 64 capabilities");
              for (const cap of caps) {
                const id = cap.literal("id");
                if (typeof id === "string") {
                  if (!id.trim() || ids.has(id))
                    errors.add("Provide unique capability IDs");
                  ids.add(id);
                }
                const kind = cap.literal("kind");
                const uses = cap.literal("maxUses");
                if (
                  uses !== unknown &&
                  uses !== absent &&
                  !(
                    typeof uses === "number" &&
                    Number.isSafeInteger(uses) &&
                    uses > 0 &&
                    uses <= 1000000
                  )
                )
                  errors.add("Bound maxUses");
                if (
                  kind === "process" &&
                  (cap.literal("argumentPrefixes") !== absent ||
                    cap.literal("credentialBindings") !== absent)
                )
                  errors.add("Use exact process arguments without credentials");
                if (
                  kind === "http" &&
                  cap
                    .list?.("origins")
                    ?.some(
                      (x) =>
                        typeof x === "string" &&
                        (!x.startsWith("https://") || x.includes("*")),
                    )
                )
                  errors.add("Use exact HTTPS origins");
              }
            }
          }
          if (object("action")) {
            text("action.requestId");
            text("action.capabilityId");
            text("action.kind");
            if (
              get("action.kind") === "process" &&
              get("action.credentials") !== absent
            )
              errors.add("Remove process credentials");
          }
        }
        break;
      case "createAgentSandbox":
        if (legacySandbox)
          warnings.add(
            "Upgrade Sandbox for scoped grants, protected results and reviewed recovery",
          );
        else {
          if (object("scope")) sandboxScope("scope.");
          callback("authorize");
          callback("checkActive");
          callback("project");
          callback("verifyIsolation", true);
          if (prod)
            for (const key of ["verifyIsolation", "checkActive"])
              if (call.returnLiteral?.(key) === true)
                errors.add("Replace unconditional approval in " + key);
          capped("timeoutMs", 120000);
          capped("maxResultBytes", 4194304);
          const mode = get("mode"),
            ref = call.factory("store");
          if (
            mode !== absent &&
            mode !== unknown &&
            mode !== "production" &&
            mode !== "synthetic"
          )
            errors.add("Select production or synthetic mode");
          if (prod && mode === "synthetic")
            errors.add("Disable synthetic mode in production");
          if (
            mode !== "synthetic" &&
            mode !== unknown &&
            typeof ref === "object" &&
            ref.name === "createMemoryAgentSandboxOperationStore"
          )
            errors.add("Use a durable Sandbox store");
          if (
            mode !== "synthetic" &&
            get("verifyIsolation") === absent &&
            call
              .members?.("adapters", "registry")
              ?.some((r) => r.object("$self"))
          )
            errors.add("Require verifyIsolation for custom adapters");
        }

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
