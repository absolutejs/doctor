import type { factoryReview } from "./factoryReview.js";
import { unknown, absent, type ImportedCall } from "./source.js";

export const webRegistries = [
  "createWebMcpRegistry",
  "tryCreateWebMcpRegistry",
];
const mcp = [
  "createMcpHandler",
  "mcpServer",
  "createMcpClient",
  "verifyBearer",
  "discoverMcpAuthorization",
  "createMcpAuthorizationRequest",
  "createMcpOAuthProvider",
  "createPostgresMcpSessionStore",
  "createPostgresMcpTaskStore",
];
const a2a = [
  "createA2aHandler",
  "createA2aClient",
  "discoverA2aAgent",
  "parseA2aAgentCard",
  "validateA2aPushUrl",
  "createPostgresA2aTaskStore",
  "createDrizzleA2aTaskStore",
];
const web = [
  ...webRegistries,
  "createWebMcpHttpActionTools",
  "bootstrapWebMcpHttpActions",
  "validateWebMcpOrigins",
];
export const protocolRules = new Map<string, string[]>([
  [
    "@absolutejs/voice",
    [
      "createVoiceMCPToolset",
      "createVoiceAgentTool",
      "createVoiceToolRuntime",
      "createVoiceAgent",
      "createVoiceDTMFTool",
      "createVoiceTransferCallTool",
      "createVoiceVoicemailDetectionTool",
      "createVoiceEndCallTool",
      "createVoiceApiRequestTool",
      "fromVapiAssistantConfig",
    ],
  ],
  ["@absolutejs/mcp", mcp],
  ["@absolutejs/agent/mcp", mcp],
  ["@absolutejs/mcp/stdio", ["serveMcpStdio"]],
  ["@absolutejs/mcp/local-auth", ["createLocalMcpAuthorization"]],
  ["@absolutejs/a2a", a2a],
  ["@absolutejs/agent/a2a", a2a],
  ["@absolutejs/webmcp", web],
  ["@absolutejs/agent/webmcp", web],
  ["@absolutejs/webmcp/server", ["createWebMcpActionServer"]],
  ["@absolutejs/agents-mcp", ["createAgentsMcpServer", "serveAgentsMcpStdio"]],
]);
export const protocolArguments = new Map<string, number>();
for (const [from, names] of protocolRules) {
  for (const name of names) {
    if (["discoverA2aAgent", "createDrizzleA2aTaskStore"].includes(name))
      protocolArguments.set(JSON.stringify([from, name]), 1);
    if (webRegistries.includes(name))
      for (const method of ["register", "registerAll"])
        protocolArguments.set(JSON.stringify([from, name, method]), 1);
  }
}

export function reviewProtocol(
  call: ImportedCall,
  r: ReturnType<typeof factoryReview>,
  version?: string,
) {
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
    callback,
    limit,
  } = r;
  const has = (k: string) => get(k) !== absent;
  function url(
    key: string,
    value: ReturnType<typeof get>,
    mode:
      | "endpoint"
      | "origin"
      | "issuer"
      | "https"
      | "local"
      | "redirect" = "endpoint",
  ) {
    if (value === unknown) {
      pending.add(key);
      return;
    }
    try {
      if (typeof value !== "string" || !value.trim() || value.trim() !== value)
        throw Error();
      const u = new URL(value);
      const local =
        u.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(u.hostname);
      const custom =
        mode === "redirect" &&
        !["http:", "https:", "javascript:", "data:", "file:", "blob:"].includes(
          u.protocol,
        );
      if (
        u.username ||
        u.password ||
        u.hash ||
        (!custom &&
          u.protocol !== "https:" &&
          (!local || mode === "https" || mode === "local")) ||
        (["origin", "local"].includes(mode) && u.origin !== value) ||
        (mode === "issuer" && u.search)
      )
        throw Error();
      if (custom) pending.add("registered redirect URI");
      return u;
    } catch {
      errors.add(
        "Check " +
          key +
          " for a valid " +
          (["origin", "local"].includes(mode) ? "origin" : "URL") +
          " without credentials or fragments and use HTTPS outside local development",
      );
    }
  }
  function path(key: string, base = false) {
    text(key);
    const v = get(key);
    if (typeof v !== "string") return;
    try {
      const target = new URL(v, "https://app.invalid");
      if (
        !/^\/(?!\/)/.test(v) ||
        v.includes("\\") ||
        target.origin !== "https://app.invalid" ||
        target.hash ||
        (base && (!target.pathname.endsWith("/") || target.search))
      )
        throw Error();
    } catch {
      errors.add(
        "Use a same-origin root-relative " +
          key +
          (base ? " ending in / without a query" : ""),
      );
    }
  }
  function flag(k: string) {
    const v = get(k);
    if (v === unknown) pending.add(k);
    else if (v !== absent && typeof v !== "boolean")
      errors.add("Use a boolean for " + k);
    return v;
  }
  function list(key: string, nonempty = false) {
    const rows = call.members?.(key, "list");
    if (!rows) {
      if (
        get(key) === unknown &&
        !call.objectLiteral?.(key) &&
        call.callback?.(key) !== true
      )
        pending.add(key);
      else errors.add("Provide a list for " + key);
    } else if (nonempty && !rows.length)
      errors.add("Provide entries for " + key);
    return rows;
  }
  function strings(key: string, nonempty = false) {
    const rows = list(key, nonempty);
    const values = new Set<string>();
    let dynamic = !rows;
    for (const row of rows ?? []) {
      const v = row.literal("$self");
      if (v === unknown) {
        pending.add(key);
        dynamic = true;
      } else if (typeof v !== "string" || !v.trim() || values.has(v))
        errors.add("Use distinct nonblank strings in " + key);
      else values.add(v);
    }
    return dynamic ? undefined : values;
  }
  function headers() {
    if (!has("headers")) return;
    const rows = call.members?.("headers", "registry");
    if (!rows) {
      if (get("headers") !== unknown)
        errors.add("Provide valid request headers");
      else pending.add("headers");
      return;
    }
    for (const h of rows) {
      if (
        !/^(authorization|proxy-authorization|cookie|x-api-key|dpop)$/i.test(
          h.name ?? "",
        )
      )
        continue;
      if (typeof h.literal("$self") === "string" && prod)
        warnings.add("Load sensitive headers from a credential provider");
      if (
        api === "createMcpClient" &&
        has("authorization") &&
        /^(authorization|dpop)$/i.test(h.name ?? "")
      )
        errors.add("Use one authority for authorization and proof headers");
    }
  }
  function authorization() {
    const result = call.members?.("authorize", "returned");
    const field = (key: string) =>
      result?.find((m) => m.name === key)?.literal("$self");
    if (result) {
      const ok = field("ok");
      if (ok !== unknown && typeof ok !== "boolean")
        errors.add("Return a boolean ok flag from authorize");
      if (ok === true) {
        if (field("caller") === undefined)
          errors.add("Resolve a caller on authorization");
        if (api === "createA2aHandler" && field("actor") === undefined)
          errors.add("Resolve an actor on authorization");
      }
    }
    if (call.returnLiteral?.("authorize") !== unknown)
      errors.add("Return a structured authorization decision");
    if (prod && field("ok") === true && typeof field("caller") === "string")
      warnings.add("Review fixed caller identity in authorize");
    if (api === "createA2aHandler" && field("ok") === true) {
      if (!legacy)
        for (const id of ["callerId", "tenantId"]) {
          const v = field(id);
          if (v !== unknown && (typeof v !== "string" || !v.trim()))
            errors.add("Resolve " + id + " from verified identity");
          else if (prod && typeof v === "string")
            warnings.add("Verify scope for " + id);
        }
      const key = field("authorizationKey");
      if (key !== unknown && (typeof key !== "string" || !key.trim()))
        errors.add("Provide an authorizationKey for accepted requests");
      else if (prod && typeof key === "string")
        warnings.add("Bind authorizationKey to the authenticated caller");
    }
  }
  function card(prefix: string) {
    for (const name of ["name", "version", "description"]) text(prefix + name);
    for (const name of ["defaultInputModes", "defaultOutputModes"])
      strings(prefix + name);
    const seen = new Set<string>();
    for (const skill of list(prefix + "skills") ?? []) {
      for (const k of ["id", "name", "description"]) {
        const value = skill.literal(k);
        if (value === unknown) pending.add("skill " + k);
        else if (typeof value !== "string" || !value.trim())
          errors.add("Supply a nonblank skill " + k);
        else if (k === "id") {
          if (seen.has(value)) errors.add("Use distinct skill IDs");
          seen.add(value);
        }
      }
    }
    const interfaces = prefix + "supportedInterfaces";
    const rows = list(interfaces, true);
    const version =
      api === "createA2aClient" && has("protocolVersion")
        ? get("protocolVersion")
        : "1.0";
    if (api === "createA2aClient" && has("protocolVersion"))
      text("protocolVersion");
    let matched = false,
      dynamic = version === unknown;
    for (const row of rows ?? []) {
      const binding = row.literal("protocolBinding"),
        v = row.literal("protocolVersion");
      const endpoint = url(interfaces + ".url", row.literal("url"));
      if (
        !legacy &&
        api === "createA2aClient" &&
        !dynamic &&
        !matched &&
        binding === "JSONRPC" &&
        v === version &&
        endpoint &&
        origins &&
        !origins.has(endpoint.origin)
      )
        errors.add("Approve the selected A2A origin");
      if (binding === unknown || v === unknown) {
        pending.add(interfaces);
        if (
          (binding === unknown || binding === "JSONRPC") &&
          (v === unknown || v === version)
        )
          dynamic = true;
        continue;
      }
      if (typeof binding !== "string" || typeof v !== "string")
        errors.add("Supply protocolBinding and protocolVersion together");
      if (binding === "JSONRPC" && v === version) matched = true;
    }
    if (rows && api !== "parseA2aAgentCard" && !matched) {
      if (dynamic) pending.add(interfaces);
      else
        errors.add(
          "Advertise the requested A2A JSONRPC version on one interface",
        );
    }
    if (!object(prefix + "capabilities")) return;
    for (const k of ["streaming", "pushNotifications", "extendedAgentCard"]) {
      const value = flag(prefix + "capabilities." + k);
      if (api === "createA2aHandler" && value === true && k !== "streaming")
        required(k);
    }
    const key = prefix + "capabilities.extensions";
    const extensions =
      api === "createA2aClient"
        ? has("extensions")
          ? strings("extensions")
          : new Set<string>()
        : undefined;
    if (has(key))
      for (const ext of list(key) ?? []) {
        const uri = ext.literal("uri"),
          needed = ext.literal("required");
        if (uri === unknown || needed === unknown) pending.add(key);
        else if (typeof uri !== "string" || !uri.trim())
          errors.add("Provide a URI for each extension");
        else if (needed === true && extensions && !extensions.has(uri))
          errors.add("Request every required A2A extension");
      }
  }
  function registry(prefix: string) {
    if (has(prefix + "endpoint"))
      url(prefix + "endpoint", get(prefix + "endpoint"), "https");
    callback(prefix + "fetch", true);
    limit(prefix + "maxBytes");
    limit(prefix + "timeoutMs");
    limit(prefix + "cacheTtlMs", 0);
  }
  if (api === "validateA2aPushUrl") {
    url("push URL", get("$self"));
    return;
  }
  if (api === "discoverA2aAgent")
    url("discovery origin", call.argumentLiteral?.(0) ?? absent);
  if (
    api === "createDrizzleA2aTaskStore" &&
    [null, absent].some((v) => v === call.argumentLiteral?.(0))
  )
    errors.add("Provide a database");
  const optional =
    !!call.method ||
    webRegistries.includes(api) ||
    [
      "createVoiceToolRuntime",
      "serveAgentsMcpStdio",
      "createAgentsMcpServer",
      "validateWebMcpOrigins",
      "discoverA2aAgent",
      "createDrizzleA2aTaskStore",
    ].includes(api);
  if (call.invalidOptions || (!has("$self") && !optional)) {
    errors.add("Supply a configuration object");
    return;
  }
  if (call.method || api === "validateWebMcpOrigins") {
    if (call.method && call.argumentLiteral?.(0) === absent)
      errors.add("Supply tools to register");
    if (has("exposedTo"))
      for (const entry of list("exposedTo") ?? [])
        url("exposedTo", entry.literal("$self"), "origin");
    return;
  }
  const voice = call.from === "@absolutejs/voice";
  const a2aApi = call.from.endsWith("/a2a"),
    webApi = call.from.includes("/webmcp");
  let origins: Set<string> | undefined;
  const exchange = call.from === "@absolutejs/agent-exchange-a2a";
  const min = exchange
    ? "0.4.0"
    : (a2aApi || webApi) && call.from.startsWith("@absolutejs/agent/")
      ? "0.44.0"
      : a2aApi
        ? "0.5.0"
        : webApi
          ? "0.4.0"
          : voice
            ? "0.2.0"
            : call.from === "@absolutejs/agent/mcp"
              ? "0.43.0"
              : "0.37.0";
  const scopedAgency = (minVersion: string) =>
    !!version &&
    Bun.semver.satisfies(
      version,
      call.from.startsWith("@absolutejs/agent/")
        ? ">=0.52.0"
        : ">=" + minVersion,
    );
  function businessKey(key: string) {
    callback(key);
    if (prod && typeof call.returnLiteral?.(key) === "string")
      errors.add("Bind " + key + " to caller and operation");
  }
  const legacy = !!version && Bun.semver.satisfies(version, "<" + min);
  if (exchange && !legacy) {
    callback("authorizeWrite");
    if (api !== "createAgentExchangeA2aHandler") {
      if (object("scope")) {
        text("scope.tenantId");
        text("scope.callerId");
      }
      const approved = strings("allowedOrigins", true);
      for (const origin of approved ?? [])
        url("allowedOrigins", origin, "origin");
      if (api === "connectAgentExchangeA2a")
        url("origin", get("origin"), "origin");
      else required("agentCard");
      if (has("prepare") || has("preparationEndpoint"))
        callback("authorizePreparation");

      if (has("preparationEndpoint")) {
        url("preparationEndpoint", get("preparationEndpoint"));
        if (
          call.callback?.("prepare") === true &&
          typeof get("preparationEndpoint") === "string"
        )
          errors.add("Choose one preparation channel");
      }
      for (const k of ["origin", "preparationEndpoint"]) {
        const value = get(k);
        if (typeof value === "string" && approved)
          try {
            if (!approved.has(new URL(value).origin))
              errors.add("Include " + k + " in allowedOrigins");
          } catch {
            errors.add("Invalid " + k);
          }
      }
    }
  }
  if (legacy && (webApi || a2aApi || exchange))
    warnings.add("Upgrade for scoped execution and durable write grants");
  if (
    !legacy &&
    a2aApi &&
    (api === "createA2aHandler" || api === "createA2aClient")
  ) {
    if (object("execution")) {
      callback("execution.classify");
      callback("execution.authorizeWrite", true);
      const mode = call.returnLiteral?.("execution.classify");
      if (mode === "side-effect" && !has("execution.authorizeWrite"))
        errors.add("Supply execution.authorizeWrite for side effects");
      if (
        typeof mode === "string" &&
        !["read-only", "side-effect"].includes(mode)
      )
        errors.add("Classify A2A sends as read-only or side-effect");
      if (prod && !has("execution.authorizeWrite"))
        warnings.add("Writes require scoped durable grants");
    }
    if (api === "createA2aClient") {
      if (object("scope")) {
        text("scope.tenantId");
        text("scope.callerId");
      }
      origins = strings("allowedOrigins", true);
      for (const origin of origins ?? [])
        url("allowedOrigins", origin, "origin");
    }
    for (const k of ["maxRequestBytes", "maxResponseBytes"]) {
      const v = get(k);
      if (
        typeof v === "number" &&
        (!Number.isSafeInteger(v) || v < 1 || v > 67108864)
      )
        errors.add("Use a positive byte limit up to 64 MiB for " + k);
    }
  }
  if (voice) {
    if (legacy) {
      warnings.add("Upgrade Voice to 0.2 for protected tool execution");
      return;
    }
    if (api === "createVoiceToolRuntime") {
      limit("timeoutMs");
      limit("maxRetries", 0);
      if (
        typeof get("maxRetries") === "number" &&
        Number(get("maxRetries")) > 10
      )
        errors.add("Limit read retries to ten");
      return;
    }
    if (
      api === "createVoiceAgentTool" ||
      api === "createVoiceAgent" ||
      api === "createVoiceMCPToolset"
    ) {
      const bridge = api === "createVoiceMCPToolset";
      if (bridge) {
        object("policies");
        if (object("client")) {
          callback("client.listTools");
          callback("client.callTool");
        }
      }
      if (api === "createVoiceAgent" && !has("tools")) return;
      const tools =
        api === "createVoiceAgentTool"
          ? [{ literal: get, callback: call.callback }]
          : call.members?.(
              bridge ? "policies" : "tools",
              bridge ? "registry" : "list",
            );
      if (!tools) pending.add("voice tool definitions");
      for (const tool of tools ?? []) {
        const kind = tool.literal("execution");
        if (kind === unknown) pending.add("voice execution");
        else if (kind === "side-effect") {
          const grant = tool.callback?.("authorize");
          if (grant === unknown) pending.add("voice grant");
          else if (grant !== true) errors.add("Supply a host voice authorizer");
        } else if (kind !== "read-only")
          errors.add("Classify every voice tool");
      }
    } else {
      callback("authorize");
      if (api === "createVoiceApiRequestTool") url("url", get("url"));
    }
    if (prod)
      warnings.add(
        "Verify trusted classifications and scoped grants for writes",
      );
    return;
  }
  function toolPolicy(prefix: string) {
    if (legacy) {
      warnings.add("Upgrade for MCP tool claims and cancellation");
      return;
    }
    const tools = call.members?.(prefix + "tools", "returned");
    if (!tools) pending.add("tool classification");
    for (const tool of tools ?? []) {
      const mode = tool.literal("execution");
      if (mode === unknown) pending.add("tool execution");
      else if (mode === "side-effect") {
        callback(prefix + "authorizeWrite");
        if (prod) warnings.add("Verify durable grants and reviewed recovery");
      } else if (mode !== "read-only")
        errors.add("Classify MCP tool execution");
    }
  }
  switch (api) {
    case "createA2aHandler":
      authorization();
      if (has("path")) path("path");
      for (const k of ["cancelTask", "sendStreamingMessage", "subscribeToTask"])
        callback(k, true);
      if (has("agency") && object("agency")) {
        object("agency.agency");
        callback("agency.actionFor", true);
        if (scopedAgency("0.6.0")) businessKey("agency.businessKey");
      }
      if (object("agentCard")) card("agentCard.");
      break;
    case "parseA2aAgentCard":
      card("");
      break;
    case "createA2aClient":
    case "discoverA2aAgent":
      if (api === "createA2aClient" && object("agentCard")) card("agentCard.");
      limit("maxResponseBytes");
      limit("timeoutMs");
      callback("fetch", true);
      headers();
      break;
    case "createMcpHandler":
    case "mcpServer": {
      if (scopedAgency("0.38.0") && has("agency") && object("agency")) {
        businessKey("agency.businessKey");
        callback("agency.resolveActor");
        object("agency.enforcement");
      }
      toolPolicy("");
      if (!legacy && has("tasks") && object("tasks") && object("tasks.store"))
        for (const method of [
          "claim",
          "cancel",
          "get",
          "list",
          "save",
          "update",
        ])
          callback("tasks.store." + method);

      authorization();
      path("path");
      if (has("supportedProtocols")) strings("supportedProtocols", true);
      const scopes = has("scopesSupported")
        ? strings("scopesSupported")
        : undefined;
      for (const tool of call.members?.("tools", "returned") ?? []) {
        const scope = tool.literal("scope");
        if (scope === unknown) pending.add("tool scope");
        else if (scope !== absent) {
          if (typeof scope !== "string" || !scope.trim())
            errors.add("Provide a nonblank tool scope");
          else if (scopes && !scopes.has(scope))
            warnings.add("Advertise the scopes required by tools");
        }
      }
      for (const key of [
        "onCall",
        "onCallStart",
        "beforeCall",
        "onAppEvent",
        "withCallContext",
      ])
        callback(key, true);
      for (const key of ["apps.store", "elicitation.store"]) {
        if (has(key) && object(key))
          for (const method of ["create", "get", "drop"])
            callback(key + "." + method);
      }
      if (has("elicitation") && object("elicitation")) {
        if (
          required("elicitation.enabled") &&
          flag("elicitation.enabled") === false
        )
          errors.add("Enable elicitation or omit it");
        limit("elicitation.timeoutMs");
        if (has("elicitation.bus") && object("elicitation.bus")) {
          callback("elicitation.bus.publish");
          callback("elicitation.bus.subscribe");
        }
        if (prod && (!has("elicitation.store") || !has("elicitation.bus")))
          warnings.add(
            "For multiple replicas share elicitation storage and route answers to the requesting instance",
          );
      }
      if (has("apps") && object("apps")) {
        object("apps.resources");
        if (flag("apps.allowKnownBrokenHosts") === true && prod)
          warnings.add(
            "Verify renderer compatibility before allowing known broken hosts",
          );
      }
      break;
    }
    case "verifyBearer":
      required("request");
      callback("verify");
      url("issuer", get("issuer"), "issuer");
      if (has("audience")) text("audience");
      else if (prod)
        warnings.add("Bind bearer tokens to this resource with audience");
      if (has("requiredScope")) text("requiredScope");
      break;
    case "createMcpClient":
      url("url", get("url"));
      headers();
      callback("request", true);
      callback("onElicit", true);
      flag("apps");
      limit("timeoutMs");
      limit("maxResponseBytes", legacy ? 0 : 1);
      if (legacy)
        warnings.add("Upgrade MCP for bounded replies and protected calls");
      else {
        if (
          typeof get("maxResponseBytes") === "number" &&
          Number(get("maxResponseBytes")) > 67108864
        )
          errors.add("Limit maxResponseBytes to 64 MiB");
        callback("authorizeTool", true);
        if (prod && !has("authorizeTool"))
          warnings.add("Discovery only until authorizeTool is configured");
      }
      if (has("protocolVersion")) text("protocolVersion");
      if (has("clientInfo") && object("clientInfo")) {
        text("clientInfo.name");
        text("clientInfo.version");
      }
      if (has("authorization") && object("authorization")) {
        callback("authorization.headers");
        callback("authorization.onUnauthorized", true);
      }
      break;
    case "createMcpAuthorizationRequest":
    case "discoverMcpAuthorization":
    case "createMcpOAuthProvider": {
      if (api !== "createMcpAuthorizationRequest") {
        url(
          "endpoint",
          get("endpoint"),
          api === "discoverMcpAuthorization" && has("resourceMetadataUrl")
            ? "endpoint"
            : "https",
        );
        callback("fetch");
        limit("maxMetadataBytes");
      }
      if (api === "discoverMcpAuthorization") {
        if (has("resourceMetadataUrl"))
          url("resourceMetadataUrl", get("resourceMetadataUrl"), "https");
        break;
      }
      text("clientId");
      url("redirectUri", get("redirectUri"), "redirect");
      if (api === "createMcpAuthorizationRequest") {
        strings("scopes");
        if (object("discovery") && object("discovery.authorizationServer")) {
          url(
            "discovery.authorizationServer.authorization_endpoint",
            get("discovery.authorizationServer.authorization_endpoint"),
            "https",
          );
          if (object("discovery.resource"))
            url(
              "discovery.resource.resource",
              get("discovery.resource.resource"),
            );
          const methods = strings(
            "discovery.authorizationServer.code_challenge_methods_supported",
          );
          if (methods && !methods.has("S256"))
            errors.add("Use a server advertising PKCE S256");
        }
        break;
      }
      callback("onAuthorize");
      callback("createDpopProof", true);
      callback("now", true);
      if (has("scopes")) strings("scopes");
      if (has("clientSecret")) {
        text("clientSecret");
        if (prod && typeof get("clientSecret") === "string")
          warnings.add("Load the confidential client secret outside source");
      }
      const ref = call.factory("store");
      if (
        typeof ref === "object" &&
        !ref.asValue &&
        protocolRules.get(ref.from) === mcp &&
        ref.name === "createMemoryMcpOAuthTokenStore"
      ) {
        if (prod)
          warnings.add(
            "Plan for OAuth token loss on restart with an in-memory store",
          );
      } else if (object("store"))
        for (const name of ["load", "save", "remove"])
          callback("store." + name);
      break;
    }
    case "serveMcpStdio":
      required("caller");
      required("input");
      callback("write");
      limit("maxMessageBytes", 256);
      if (
        typeof get("maxMessageBytes") === "number" &&
        Number(get("maxMessageBytes")) > 16 * 1024 * 1024
      )
        errors.add("Limit maxMessageBytes to 16 MiB");
      if (object("config")) {
        callback("config.tools");
        toolPolicy("config.");
        if (object("config.serverInfo")) {
          text("config.serverInfo.name");
          text("config.serverInfo.version");
        }
        if (has("config.authorize"))
          warnings.add(
            "Stdio uses the supplied local caller and overrides config.authorize",
          );
      }
      break;
    case "createLocalMcpAuthorization": {
      url("issuer", get("issuer"), "local");
      text("oauthPath");
      const v = get("oauthPath");
      if (typeof v === "string" && !/^\/[a-z0-9/-]+$/.test(v))
        errors.add("Check oauthPath");
      for (const k of ["scope", "resource", "directory", "clientId"]) text(k);
      callback("fetch", true);
      break;
    }
    case "createDrizzleA2aTaskStore":
    case "createPostgresA2aTaskStore":
    case "createPostgresMcpTaskStore":
    case "createPostgresMcpSessionStore": {
      if (api !== "createDrizzleA2aTaskStore" && object("client"))
        callback("client.query");
      if (has("namespace")) {
        text("namespace");
        const ns = get("namespace");
        if (typeof ns === "string" && !/^[a-z_][a-z0-9_]*$/.test(ns))
          errors.add("Use a simple lowercase SQL namespace");
      }
      if (api === "createPostgresMcpSessionStore") limit("ttlMs");
      break;
    }
    case "createAgentsMcpServer":
    case "serveAgentsMcpStdio":
      for (const key of ["client", "packageClient"]) {
        if (has(key)) {
          if (object(key)) {
            callback(key + ".get");
            callback(key + ".search");
          }
        } else if (key === "client") registry("");
        else if (has("packageRegistry") && object("packageRegistry"))
          registry("packageRegistry.");
      }
      break;
    case "createWebMcpRegistry":
    case "tryCreateWebMcpRegistry": {
      for (const k of [
        "maxInputBytes",
        "maxOutputBytes",
        "maxDescriptionLength",
      ])
        limit(k);
      callback("authorize", true);
      callback("onAudit", true);
      if (!legacy) callback("onAuditFailure", true);
      if (flag("allowUnreviewed") === true && prod && !has("authorize"))
        warnings.add("Require authorization before executing unreviewed tools");
      const policy = get("metadataPolicy");
      if (policy === unknown) pending.add("metadataPolicy");
      else if (policy === "warn" && prod)
        warnings.add("Reject suspicious tool metadata in production");
      else if (policy !== absent && policy !== "reject" && policy !== "warn")
        errors.add("Choose reject or warn for metadataPolicy");
      break;
    }
    case "bootstrapWebMcpHttpActions":
    case "createWebMcpHttpActionTools":
      if (!legacy && object("effectCatalog")) callback("effectCatalog.check");
      if (has("origin")) url("origin", get("origin"), "origin");
      path("actionBasePath", true);
      limit("maxResponseBytes");
      callback("fetch", true);
      if (api === "bootstrapWebMcpHttpActions") {
        path("manifestPath");
        limit("maxDocumentBytes");
        callback("onAudit", true);
      } else list("tools");
      if (has("approval") && object("approval")) {
        path("approval.confirmPath");
        callback("approval.requestAssertion");
      }
      break;
    case "createWebMcpActionServer": {
      const actions = list("actions");
      if (!legacy) {
        callback("authorizeWrite", true);
        if (!has("authorizeWrite")) {
          if (!actions) pending.add("verify durable grants for server writes");
          for (const action of actions ?? []) {
            const risk = action.literal("risk");
            if (typeof risk === "string" && risk !== "R0")
              errors.add("Provide authorizeWrite for server writes");
            else if (prod)
              warnings.add(
                "Verify the effect list contains only read operations",
              );
          }
        }
      }
      callback("authorize");
      if (prod && call.returnLiteral?.("authorize") === true)
        errors.add("Replace unconditional action approval");
      object("agency");
      if (scopedAgency("0.5.0")) businessKey("businessKey");
      else if (object("actionStore")) callback("actionStore.getAction");
      if (object("rateLimit")) {
        required("rateLimit.algorithm");
        required("rateLimit.store");
      }
      if (object("passkeys")) {
        const origin = url("passkeys.origin", get("passkeys.origin"), "origin");
        text("passkeys.rpId");
        if (origin?.protocol === "http:" && origin.hostname !== "localhost")
          errors.add("Passkeys require HTTPS outside localhost");
        const rp = get("passkeys.rpId");
        if (
          origin &&
          typeof rp === "string" &&
          origin.hostname !== rp &&
          !origin.hostname.endsWith("." + rp)
        )
          errors.add("Match the passkey relying party to the origin host");
        if (object("passkeys.adapter"))
          for (const k of [
            "createAuthenticationOptions",
            "verifyAuthentication",
          ])
            callback("passkeys.adapter." + k);
        object("passkeys.challenges");
        if (object("passkeys.credentials"))
          for (const k of [
            "getCredential",
            "listCredentialsByUser",
            "recordCredentialUse",
          ])
            callback("passkeys.credentials." + k);
      }
      break;
    }
  }
}
