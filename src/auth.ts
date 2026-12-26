import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const auth = "@absolutejs/auth";
const mobile = ["createMobileAuthClient", "createMobileAuthTransport"];
const paths = new Map<string, string[]>([
  [
    auth,
    [
      "auth",
      "createAuthApplications",
      "createInMemoryAuthSessionStore",
      "createRedisAuthSessionStore",
      "createPostgresAuthSessionStore",
      "createNeonAuthSessionStore",
      "generateAgentOAuthGuide",
      "providersFromEnv",
    ],
  ],
  [auth + "/server", ["auth"]],
  [auth + "/agents", ["generateAgentOAuthGuide"]],
  [auth + "/client", mobile],
  [auth + "/client/mobile", mobile],
  [auth + "-twilio", ["createTwilioVerificationProvider"]],
  [
    auth + "-expo",
    ["createAbsoluteExpoAuthAdapters", "createAbsoluteExpoAuthClient"],
  ],
]);
export const authApis = (pkg: string) =>
  [...paths].filter(([p]) => p === pkg || p.startsWith(pkg + "/"));
export function authMethods(pkg: string) {
  if (pkg === auth) return ["createMobileAuthClient.signIn"];
  if (pkg === auth + "-expo") return ["createAbsoluteExpoAuthClient.signIn"];
  if (pkg === auth + "-twilio")
    return ["cancel", "check", "start"].map(
      (key) => "createTwilioVerificationProvider." + key,
    );
  return [];
}
type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;
function verify(
  r: Review,
  v: Value,
  label: string,
  test: (v: Value) => boolean,
) {
  if (v === unknown) r.pending.add(label);
  else if (!test(v)) r.errors.add("Check " + label);
}
const nonblank = (v: Value) => typeof v === "string" && !!v.trim();
function url(r: Review, v: Value, label: string, guide = false) {
  if (v === unknown) {
    r.pending.add(label);
    return;
  }
  const u = typeof v === "string" ? URL.parse(v) : null;
  const loopback =
    u?.protocol === "http:" &&
    ["localhost", "127.0.0.1", ...(guide ? [] : ["[::1]"])].includes(
      u.hostname,
    );
  if (
    !u ||
    (!loopback && u.protocol !== "https:") ||
    u.username ||
    u.password ||
    u.hash ||
    (!guide && u.search)
  ) {
    r.errors.add("Use HTTPS without credentials or a fragment for " + label);
    return;
  }
  if (loopback && r.prod)
    r.warnings.add("Verify loopback " + label + " in production");
  return u;
}
function list(call: ImportedCall, r: Review, key: string, optional = false) {
  if (optional && r.get(key) === absent) return;
  const items = call.members?.(key, "list");
  if (!items) {
    if (r.get(key) === unknown && !call.objectLiteral?.(key))
      r.pending.add(key);
    else r.errors.add("Supply a list for " + key);
  }
  return items?.map((i) => i.literal("$self"));
}
export function mobileOptions(call: ImportedCall, r: Review) {
  const { get, text, callback, limit, object } = r;
  text("clientId");
  url(r, get("issuer"), "issuer");
  limit("clockSkewMs", 0);
  for (const k of ["fetch", "now", "beforeSignOut"]) callback(k, true);
  if (get("crypto") !== absent && object("crypto"))
    for (const k of ["randomBytes", "digestSha256", "verifyEs256"])
      callback("crypto." + k);
  for (const v of list(call, r, "scopes", true) ?? [])
    verify(r, v, "mobile scope", nonblank);
  for (const v of list(call, r, "allowedOrigins", true) ?? []) {
    const origin = url(r, v, "allowedOrigins entry");
    if (origin && origin.pathname !== "/")
      r.warnings.add(
        "Mobile auth grants access to the whole origin. Remove the path from allowedOrigins",
      );
  }
}
function mobileClient(call: ImportedCall, r: Review) {
  if (call.name === "createMobileAuthTransport") {
    if (r.object("$self"))
      for (const k of ["fetchOptional", "signIn", "signOut"]) r.callback(k);
    const base = call.argumentLiteral?.(1, "baseUrl");
    if (base !== undefined && base !== absent)
      url(r, base, "mobile transport base URL");
    return;
  }
  mobileOptions(call, r);
  verify(r, r.get("redirectUri"), "an absolute mobile redirect URI", (v) => {
    const u = typeof v === "string" ? URL.parse(v) : null;
    return (
      !!u &&
      !u.username &&
      !u.password &&
      !["javascript:", "data:", "file:"].includes(u.protocol)
    );
  });
  if (r.object("storage")) {
    for (const k of ["get", "set", "remove"]) r.callback("storage." + k);
    for (const k of ["capability", "withLock"])
      r.callback("storage." + k, true);
  }
  if (r.object("links"))
    for (const k of ["getLaunchUrl", "onOpen", "openExternal"])
      r.callback("links." + k);
  if (r.get("lifecycle") !== absent && r.object("lifecycle"))
    r.callback("lifecycle.onResume", true);
}
function signIn(call: ImportedCall, r: Review) {
  if (
    r.get("authorizationParameters") === absent ||
    !r.object("authorizationParameters")
  )
    return;
  for (const key of [
    "client_id",
    "code_challenge",
    "code_challenge_method",
    "nonce",
    "redirect_uri",
    "response_type",
    "state",
  ]) {
    const name = "authorizationParameters." + key;
    const v = r.get(name);
    if (
      v === unknown &&
      !call
        .members?.("authorizationParameters", "registry")
        ?.some((x) => x.name === key)
    )
      r.pending.add(name);
    else if (v !== absent)
      r.errors.add("Leave " + key + " under mobile client control");
  }
}
function twilio(call: ImportedCall, r: Review) {
  const { get, callback, text, object } = r;
  if (call.method) {
    verify(
      r,
      get("to"),
      "E.164 destination",
      (v) => typeof v === "string" && /^\+[1-9]\d{7,14}$/.test(v),
    );
    verify(
      r,
      get("channel"),
      "Verify channel",
      (v) => v === "call" || v === "sms" || v === "whatsapp",
    );
    verify(
      r,
      get("purpose"),
      "Verify purpose",
      (v) =>
        typeof v === "string" &&
        [
          "account_recovery",
          "mfa_challenge",
          "mfa_enrollment",
          "phone_change",
          "phone_signup",
          "step_up",
        ].includes(v),
    );
    text("subject");
    if (call.method !== "start")
      verify(
        r,
        get("reference"),
        "VE verification reference",
        (v) => typeof v === "string" && /^VE[\da-fA-F]{32}$/.test(v),
      );
    if (call.method === "check") text("code");
    return;
  }
  if (object("profile")) {
    verify(
      r,
      get("profile.verifyServiceSid"),
      "VA Verify service SID",
      (v) => typeof v === "string" && /^VA[\da-fA-F]{32}$/.test(v),
    );
    if (object("profile.client")) callback("profile.client.verify.v2.services");
  }
  verify(
    r,
    get("serviceTokenTtlMs"),
    "serviceTokenTtlMs (120000–86400000)",
    (v) =>
      typeof v === "number" &&
      Number.isInteger(v) &&
      v >= 120000 &&
      v <= 86400000,
  );
  for (const k of ["buildTags", "resolveProfile"]) callback(k, true);
  if (get("templates") !== absent && object("templates")) {
    const purposes = call.members?.("templates", "registry");
    if (!purposes) r.pending.add("templates");
    for (const purpose of purposes ?? []) {
      const channels = purpose.entries?.("$self");
      if (!channels) r.pending.add("template channels");
      for (const channel of channels ?? [])
        verify(
          r,
          channel.literal("$self"),
          "HJ template SID",
          (v) => typeof v === "string" && /^HJ[\da-fA-F]{32}$/.test(v),
        );
    }
  }
}
function sessions(call: ImportedCall, r: Review) {
  if (call.name === "createInMemoryAuthSessionStore") {
    if (r.prod)
      r.warnings.add(
        "Process-local sessions are lost on restart. Use a shared persistent store across replicas",
      );
    return;
  }
  if (call.name === "createNeonAuthSessionStore")
    verify(
      r,
      r.get("$self"),
      "Neon Postgres URL",
      (v) =>
        typeof v === "string" &&
        /^postgres(?:ql)?:$/.test(URL.parse(v)?.protocol ?? ""),
    );
  else if (r.object("$self")) {
    const keys =
      call.name === "createRedisAuthSessionStore"
        ? ["get", "set", "del", "keys"]
        : ["select", "insert", "delete"];
    for (const k of keys) r.callback(k);
  }
  const decoder = call.argumentCallback?.(1);
  if (decoder === unknown) r.pending.add("session decoder");
  else if (decoder !== true)
    r.errors.add("Supply a session user decoder as the second argument");
  if (call.name === "createRedisAuthSessionStore") {
    const prefix = call.argumentLiteral?.(2);
    if (prefix !== undefined && prefix !== absent)
      verify(
        r,
        prefix,
        "a nonblank Redis session prefix without glob patterns",
        (v) => typeof v === "string" && !!v.trim() && !/[*?\[\]]/.test(v),
      );
  }
}
function guide(call: ImportedCall, r: Review, prefix = "", declared?: Value[]) {
  const server = prefix + "authorizationServer",
    resources = prefix + "resources";
  r.text(prefix + "serviceName");
  url(r, r.get(server), "guide authorization server", true);
  const rows = call.members?.(resources, "list");
  if (!rows && r.get(resources) === unknown && !call.objectLiteral?.(resources))
    r.pending.add("guide resources");
  else if (!rows?.length) r.errors.add("Supply at least one guide resource");
  const seen = new Set<string>();
  for (const row of rows ?? []) {
    verify(r, row.literal("name"), "guide resource name", nonblank);
    url(r, row.literal("metadataUrl"), "resource metadata URL", true);
    const href = url(
      r,
      row.literal("resource"),
      "protected resource URL",
      true,
    )?.href;
    if (href && seen.has(href))
      r.errors.add("Use unique OAuth guide resources");
    if (href) seen.add(href);
    const scopes = row.list?.("scopes");
    if (!scopes && row.literal("scopes") === unknown)
      r.pending.add("resource scopes");
    else if (!scopes?.length) r.errors.add("Declare guide resource scopes");
    checkScopes(r, scopes, declared);
  }
}
function checkScopes(r: Review, values?: Value[], declared?: Value[]) {
  for (const v of values ?? []) {
    verify(r, v, "nonblank OAuth scope", nonblank);
    if (typeof v === "string" && declared && !declared.includes(v)) {
      if (declared.includes(unknown)) r.pending.add("declared agent scopes");
      else r.errors.add("Declare requested scopes in agentAuth.scopes");
    }
  }
}
function oidcStores(r: Review) {
  const { get, text, callback, object, errors, pending } = r;
  callback("oidc.getUserId");
  for (const [store, methods] of Object.entries({
    clientStore: ["findClient"],
    authorizationCodeStore: ["consumeCode", "deleteForUserClient", "saveCode"],
    refreshTokenStore: [
      "consumeToken",
      "deleteForUser",
      "deleteForUserClient",
      "getToken",
      "listClientIdsForUser",
      "listConnections",
      "revokeByConsumedToken",
      "rotateToken",
      "saveToken",
    ],
  })) {
    const path = "oidc." + store;
    if (object(path)) for (const key of methods) callback(path + "." + key);
  }
  if (object("oidc.signingKey")) {
    const key = "oidc.signingKey.";
    text(key + "kid");
    if (object(key + "publicJwk")) {
      const secret = get(key + "publicJwk.d");
      if (secret === unknown) pending.add("public JWK fields");
      else if (secret !== absent)
        errors.add("Remove private key material from the public JWK");
    }
    const local = get(key + "privateJwk"),
      sign = get(key + "sign");
    if (local === absent) callback(key + "sign");
    else if (sign === absent) object(key + "privateJwk");
    else if (local === unknown || sign === unknown)
      pending.add("choose a single signing source");
    else errors.add("Choose a single signing source");
  }
}
function host(call: ImportedCall, r: Review) {
  const { get, errors, warnings, pending, object, callback, prod } = r;
  const enabled = (k: string) =>
    get(k) !== absent && get(k) !== false && get(k) !== null;
  function same(a: string, b: string) {
    if (get(a) === unknown || get(b) === unknown) pending.add(a);
    else if (get(a) !== get(b)) errors.add("Match " + a + " to " + b);
  }
  function path(k: string, fallback: string) {
    return get(k) === absent ? fallback : get(k);
  }
  callback("getUser");
  if (get("sessions") !== absent && object("sessions"))
    callback("sessions.getUserId");
  object("providersConfiguration");
  if (get("cookieSecure") !== absent)
    verify(
      r,
      get("cookieSecure"),
      "boolean cookieSecure",
      (v) => typeof v === "boolean",
    );
  if (get("authSessionStore") !== absent && get("authSessionStore") !== unknown)
    errors.add("Provide a session store object");
  if (prod && get("cookieSecure") === false)
    errors.add("Enable cookieSecure in production");
  if (prod && get("bindLinkingToSession") === false)
    warnings.add("Review account linking without session binding");
  if (prod && get("authSessionStore") === absent)
    warnings.add("Configure a shared session store for production");
  if (call.objectLiteral?.("authSessionStore"))
    for (const k of [
      "getSession",
      "setSession",
      "removeSession",
      "getUnregisteredSession",
      "setUnregisteredSession",
      "removeUnregisteredSession",
    ])
      callback("authSessionStore." + k);
  for (const k of [
    "sessionDurationMs",
    "unregisteredSessionDurationMs",
    "maxSessions",
    "apikeys.accessTokenTtlMs",
    "oidc.idTokenTtlMs",
    "oidc.refreshTokenTtlMs",
    "oidc.deviceCodeTtlMs",
    "oidc.socketTicketTtlMs",
    "oidc.backchannelAuthTtlMs",
    "oidc.pushedAuthorizationRequestTtlMs",
    "oidc.accessTokenTtlMs",
  ]) {
    if (k === "oidc.accessTokenTtlMs" && call.callback?.(k) === true) {
      pending.add("access token lifetime callback");
      continue;
    }
    r.limit(k);
  }
  if (enabled("oidc") && object("oidc")) {
    url(r, get("oidc.issuer"), "OIDC issuer");
    oidcStores(r);
    if (
      enabled("apikeys.apiClientStore") &&
      enabled("apikeys.accessTokenStore")
    ) {
      const api = path("apikeys.tokenRoute", "/auth/api/token"),
        base = path("oidc.oidcRoute", "/oauth2");
      if (api === unknown || base === unknown) pending.add("token routes");
      else if (
        typeof base === "string" &&
        typeof api === "string" &&
        api.replace(/\/$/, "") === base + "/token"
      )
        errors.add("Use separate API client and OIDC token routes");
    }
  }
  const active = ["push", "nativePush"].filter((k) => enabled(k) && object(k));
  if (active.length > 1) errors.add("Configure either push or nativePush");
  for (const k of active) {
    if (!enabled("oidc")) errors.add("Push requires OIDC");
    callback(k + ".route");
    object(k + ".registrar");
    r.required(k + ".tenant");
  }
  const reg = "agentAuth.agentRegistration",
    doc = "agentAuth.oauthGuide";
  const register = enabled(reg) && object(reg),
    hasGuide = enabled(doc) && object(doc);
  if (!register && !hasGuide) return;
  if (!enabled("oidc"))
    errors.add("Agent registration and guides require OIDC");
  same("agentAuth.authorizationServer", "oidc.issuer");
  const declared = list(call, r, "agentAuth.scopes");
  checkScopes(r, declared);
  if (register) {
    for (const key of [
      "assertionTtlMs",
      "attemptTtlMs",
      "claimTtlMs",
      "maxAuthenticationAgeMs",
      "maxCodeAttempts",
      "pollIntervalSeconds",
      "tokenTtlMs",
    ]) {
      const v = get(reg + "." + key);
      if (v !== absent)
        verify(
          r,
          v,
          "positive " + key,
          (n) => typeof n === "number" && Number.isFinite(n) && n > 0,
        );
    }
    if (get(reg + ".allowAnonymous") === true)
      callback(reg + ".revokeAccessTokens");
    for (const k of ["preClaimScopes", "postClaimScopes"])
      checkScopes(
        r,
        list(call, r, reg + "." + k, k === "preClaimScopes"),
        declared,
      );
  }
  if (hasGuide) {
    same(doc + ".authorizationServer", "agentAuth.authorizationServer");
    guide(call, r, doc + ".", declared);
    if (register) {
      const a = path(reg + ".guideRoute", "/auth.md"),
        b = path(doc + ".route", "/auth.md");
      if (a === unknown || b === unknown) pending.add("agent guide routes");
      else if (a === b) errors.add("Use separate agent guide routes");
    }
  }
}
export function inspectAuth(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (
    call.asValue ||
    !authApis(pkg).some(
      ([p, names]) => call.from === p && names.includes(call.name),
    )
  )
    return;
  if (call.method && !authMethods(pkg).includes(call.name + "." + call.method))
    return;
  if (pkg === auth && version !== "0.119.0" && version !== "0.122.1") return;
  if (pkg === auth + "-twilio" && version !== "0.4.2" && version !== "0.4.3")
    return;
  if (pkg === auth + "-expo" && (!call.method || version !== "0.0.10")) return;
  const r = factoryReview(call, loc, pkg, production, "auth");
  if (call.method === "signIn") signIn(call, r);
  else if (pkg === auth + "-twilio") twilio(call, r);
  else if (mobile.includes(call.name)) mobileClient(call, r);
  else if (call.name.endsWith("AuthSessionStore")) sessions(call, r);
  else if (call.name === "generateAgentOAuthGuide") guide(call, r);
  else if (call.name === "providersFromEnv") {
    if (r.object("$self")) {
      const providers = call.members?.("$self", "registry");
      if (!providers) r.pending.add("provider selection");
      for (const provider of providers ?? []) {
        const scopes = provider.list?.("scope");
        if (scopes) checkScopes(r, scopes);
        else if (provider.literal("scope") === unknown)
          r.pending.add("provider scopes");
        else if (provider.literal("scope") !== absent)
          r.errors.add("Supply a list of provider scopes");
      }
    }
  } else if (r.object("$self")) host(call, r);
  return r.finish();
}
