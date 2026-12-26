import * as conformance from "@absolutejs/agent-conformance";
import {
  conformanceSuites,
  executionAdapterSuites,
} from "@absolutejs/agent-conformance";
import type { Check } from "./index.js";
import { record } from "./discover.js";
import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const agent = "@absolutejs/agent";
export const suitePackage = agent + "-conformance";
const runners = Object.keys(conformance).filter((name) =>
  /^run\w+Conformance$/.test(name),
);
const rules = new Map<string, string[]>();
function register(pkg: string, path: string, names: string[]) {
  rules.set("@absolutejs/" + pkg, names);
  rules.set(agent + "/" + path, names);
}
register("policy", "policy", ["createPolicyEngine"]);
register("agency", "actions", [
  "createAgency",
  "createAgentControlPlane",
  "createAgentDelegationAuthority",
]);
rules.set("@absolutejs/agency/authzen", ["createAuthzenPolicyDecisionPoint"]);
register("execution", "execution", [
  "createEffectAdapterRegistry",
  "createEffectAdapterInstallationRegistry",
  "createEffectAdapterExecutionHandler",
  "createEffectRecoveryOperations",
  "createEffectEvidenceIngestion",
  "createEffectAdapterReconciliationRuntime",
  "createEffectAdapterHealthOperations",
  "createManagedEffectReconciliationScheduler",
  "createAgentRuntimeEffectExecutor",
  "compensateEffect",
  "createEffectWorker",
  "createExecutionQueueHandler",
  "createExecutionOutboxDispatcher",
]);
rules.set("@absolutejs/agent-reputation", [
  "createAgentReputation",
  "createReputationGate",
]);
register("agent-discovery", "discovery", [
  "createAgentRegistry",
  "createAgentRegistryHandler",
  "createAgentDiscoveryHandler",
  "fetchAgentDocument",
  "submitAgentDocument",
]);
register("agent-trust", "trust", [
  "trustAgentValue",
  "deriveAgentValue",
  "sanitizeAgentValue",
  "enforceAgentTrustPolicy",
  "compileGuardedAgentContext",
  "compileAgentContext",
]);
register("agent-conformance", "conformance", [
  ...runners,
  "createAgentCertification",
  "inspectAgentConformance",
  "assertConformance",
]);
export const controlApis = (pkg: string) =>
  [...rules].filter(([from]) => from === pkg || from.startsWith(pkg + "/"));
export const controlArguments = new Map<string, number>();
for (const from of [agent + "-trust", agent + "/trust"])
  for (const api of [
    "trustAgentValue",
    "deriveAgentValue",
    "sanitizeAgentValue",
    "enforceAgentTrustPolicy",
  ])
    controlArguments.set(
      JSON.stringify([from, api]),
      api === "deriveAgentValue" ? 2 : 1,
    );

export function controlReport(
  data: Record<string, unknown>,
): Pick<Check, "status" | "detail"> | undefined {
  const { suites, profile } = data;
  if (
    !record(suites) ||
    Object.keys(data).length !== 6 ||
    !Object.keys(suites).length ||
    (profile !== "selected" && profile !== "execution-adapter")
  )
    return;
  const failed: string[] = [];
  for (const [suite, states] of Object.entries(suites)) {
    if (!Object.hasOwn(conformanceSuites, suite) || !Array.isArray(states))
      return;
    const cases = conformanceSuites[suite]!;
    if (
      states.length !== cases.length ||
      states.some((v) => typeof v !== "boolean")
    )
      return;
    cases.forEach((name, i) => {
      if (!states[i]) failed.push(name);
    });
  }
  const missing =
    profile === "execution-adapter"
      ? executionAdapterSuites.filter((s) => !Object.hasOwn(suites, s))
      : [];
  const detail = [
    missing.length ? "Missing suites " + missing.join(", ") : "",
    failed.length ? "Failed cases " + failed.slice(0, 8).join(", ") : "",
  ]
    .filter(Boolean)
    .join(". ");
  return detail
    ? { status: "fail", detail }
    : {
        status: "ok",
        detail:
          "Reported suites passed for " +
          profile +
          " (" +
          Object.keys(conformanceSuites)
            .filter((name) => Object.hasOwn(suites, name))
            .join(", ") +
          "). Verify signed evidence separately.",
      };
}

export function inspectControl(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
): Check | undefined {
  if (call.method || !rules.get(call.from)?.includes(call.name)) return;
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
    finish,
  } = factoryReview(call, loc, pkg, production, "control");
  function gate(key: string, optional = false) {
    callback(key, optional);
    if (prod && call.returnLiteral?.(key) === true)
      errors.add("Replace unconditional approval in " + key);
  }
  function component(key: string, ...methods: string[]) {
    if (!required(key)) return;
    const ref = call.factory(key);
    if (typeof ref === "object" && !ref.asValue && rules.has(ref.from)) {
      if (prod && /^createMemory(?:\w+Store|AgentRegistry)$/.test(ref.name))
        warnings.add("Use durable shared storage for " + key);
      if (prod && ref.name === "allowAllPolicy")
        errors.add("Replace allowAllPolicy with an authorization policy");
      if (
        ref.name.startsWith("createMemory") ||
        ref.name === "allowAllPolicy" ||
        ref.name === "denyAllPolicy"
      )
        return;
    }
    if (object(key)) for (const method of methods) callback(key + "." + method);
  }
  function list(key: string, nonempty = true) {
    if (!required(key)) return;
    const entries = call.members?.(key, "list");
    if (entries) {
      if (nonempty && !entries.length) errors.add("Provide entries for " + key);
      return entries;
    }
    if (
      get(key) !== unknown ||
      call.objectLiteral?.(key) ||
      call.callback?.(key) === true
    )
      errors.add("Use a list for " + key);
    else pending.add(key);
  }
  function components(
    key: string,
    names: string[],
    methods: string[],
    nonempty = true,
  ) {
    const entries = list(key, nonempty);
    if (!entries) return;
    for (const entry of entries) {
      if (!entry.object("$self")) {
        if (entry.literal("$self") !== unknown)
          errors.add("Use objects for " + key);
        else pending.add(key);
        continue;
      }
      for (const name of names) {
        const value = entry.literal(name);
        if (value === unknown) pending.add(key + "." + name);
        else if (typeof value !== "string" || !value.trim())
          errors.add("Provide nonblank " + key + "." + name);
      }
      for (const name of methods) {
        const value = entry.callback(name);
        if (value === unknown) pending.add(key + "." + name);
        else if (value !== true)
          errors.add("Provide a function for " + key + "." + name);
      }
    }
  }
  function positive(key: string) {
    if (required(key)) limit(key);
  }
  function endpoint(key: string) {
    text(key);
    const value = get(key);
    if (typeof value !== "string") return;
    try {
      const url = new URL(value);
      if (
        url.username ||
        url.password ||
        !["https:", "http:"].includes(url.protocol) ||
        (prod && url.protocol !== "https:")
      )
        errors.add("Use HTTPS without embedded credentials for " + key);
    } catch {
      errors.add("Provide an absolute URL for " + key);
    }
  }
  const modern =
    !!version &&
    Bun.semver.satisfies(version, pkg === agent ? ">=0.50.0" : ">=0.3.0");
  function upper(key: string, max: number) {
    const n = get(key);
    if (typeof n === "number" && n > max)
      errors.add("Reduce " + key + " to at most " + max);
  }
  function scope(active: boolean) {
    for (const id of ["tenantId", "userId", "agentId", "runId"]) {
      if (active) text("evidence.scope." + id);
      else {
        const v = call.argumentField?.(2, "scope." + id)?.literal;
        if (v === unknown) pending.add("evidence.scope." + id);
        else if (typeof v !== "string" || !v.trim())
          errors.add("Provide evidence.scope." + id);
      }
    }
  }
  function policy(prefix: string) {
    text(prefix + "sink");
    list(prefix + "allowedPurposes");
    const proof = get(prefix + "requireVerifiedProof");
    if (modern) {
      if (proof === false || get(prefix + "requireDigest") === false)
        errors.add("Require scoped proof and matching digest");
      return;
    }
    if (proof === true) {
      if (prefix) gate("verifyProof");
      else {
        const arg = call.argumentCallback?.(2);
        if (arg === unknown) pending.add("verifyProof");
        else if (arg !== true) errors.add("Provide verifyProof");
      }
    } else if (proof === unknown) pending.add("requireVerifiedProof");
    else if (proof !== absent && proof !== false)
      errors.add("Use a boolean for requireVerifiedProof");
  }
  if (runners.includes(api)) {
    const arg = call.argumentCallback?.(0);
    if (arg === unknown) pending.add("harness");
    else if (arg !== true) errors.add("Provide a harness factory");
    return finish();
  }
  if (api === "compileAgentContext" || api === "inspectAgentConformance") {
    list("$self", api === "inspectAgentConformance");
    if (prod && api === "compileAgentContext")
      warnings.add(
        "Use compileGuardedAgentContext for sink policy and proof checks",
      );
    return finish();
  }
  if (call.invalidOptions) {
    errors.add("Provide an options object");
    return finish();
  }
  switch (api) {
    case "createPolicyEngine":
      if (
        version &&
        Bun.semver.satisfies(version, pkg === agent ? "<0.52.0" : "<0.6.0")
      ) {
        if (prod) warnings.add("Move to tenant-scoped forward activation");
        break;
      }
      text("tenantId");
      gate("authorize");
      object("adapters");
      component("store", "activate", "get", "getActive", "list", "save");
      break;
    case "createAgency":
      if (
        version &&
        Bun.semver.satisfies(version, pkg === agent ? ">=0.52.0" : ">=0.9.0")
      ) {
        text("tenantId");
        gate("authorize");
        callback("policyRevision");
        component("results", "save", "load");
        if (prod && typeof call.returnLiteral?.("policyRevision") === "string")
          warnings.add("Use a trusted current policy revision");
        const results = call.factory("results");
        if (
          prod &&
          typeof results === "object" &&
          results.name === "createMemoryAgencyResults"
        )
          errors.add("Use protected durable Agency results");
        component("store", "commit", "read", "list");
      } else if (prod && version)
        warnings.add("Upgrade for action-wide dispatch fencing");

      component("policy", "evaluate");
      component("store");
      limit("defaultLeaseTtlMs");
      callback("emit", true);
      if (get("control") !== absent) component("control", "assertActive");
      if (get("delegations") !== absent)
        component("delegations", "assertAllows");
      break;
    case "createAgentControlPlane":
      component("store", "getKillSwitch", "setKillSwitch", "clearKillSwitch");
      components("sources", ["name"], ["inventory", "revoke"], false);
      break;
    case "createAgentDelegationAuthority":
      component("store");
      text("audience");
      limit("maxDepth", 0);
      break;
    case "createAuthzenPolicyDecisionPoint":
      endpoint("evaluationEndpoint");
      callback("fetch", true);
      if (prod && typeof get("authorization") === "string")
        warnings.add("Load authorization from a credential provider");
      break;
    case "createAgentReputation":
      if (version && Bun.semver.satisfies(version, "<0.5.0")) {
        warnings.add(
          "Review legacy ratings offline and upgrade to a tenant event ledger",
        );
        break;
      }
      text("tenantId");
      positive("maxAgeMs");
      component("store", "put", "update", "get", "list");
      gate("authorize");
      gate("verifyEvidence");
      if (get("allowUnverified") === unknown) pending.add("allowUnverified");
      else if (get("allowUnverified") !== absent)
        errors.add("Remove legacy allowUnverified");
      for (const key of ["halfLifeMs", "maxEvidencePerIssuer"]) limit(key);
      upper("maxEvidencePerIssuer", 1000);
      break;
    case "createReputationGate":
      callback("assess");
      for (const key of [
        "minimumIssuers",
        "minimumEvidence",
        "maxAssessmentAgeMs",
      ])
        positive(key);
      for (const [key, max] of [
        ["minimumScore", 100],
        ["minimumConfidence", 1],
      ] as const) {
        if (!required(key)) continue;
        const value = get(key);
        if (value === unknown) pending.add(key);
        else if (
          typeof value !== "number" ||
          !Number.isFinite(value) ||
          value < 0 ||
          value > max
        )
          errors.add("Check range of " + key);
      }
      if (get("exceptions") !== absent && object("exceptions")) {
        positive("exceptions.maxDurationMs");
        callback("exceptions.lookup");
        gate("exceptions.verify");
      }
      break;
    case "createEffectAdapterRegistry":
      component("store", "get", "save", "list");
      gate("verifyEvidence");
      limit("certificateMaxAgeMs");
      if (
        prod &&
        version &&
        Bun.semver.satisfies(version, pkg === agent ? "<0.51.0" : "<0.18.0")
      )
        warnings.add(
          "Upgrade and recertify the exact descriptor before dispatch",
        );
      if (
        prod &&
        version &&
        Bun.semver.satisfies(version, pkg === agent ? "<0.40.0" : "<0.16.0")
      )
        warnings.add("Upgrade for complete adapter suite enforcement");
      break;
    case "createEffectAdapterInstallationRegistry":
      component("store", "get", "save", "list");
      component("adapters", "authorize", "inventory");
      gate("verifyCredentialAlias");
      gate("verifyMandate");
      break;
    case "createEffectAdapterExecutionHandler":
      gate("reputation", true);
      if (object("driver")) {
        text("driver.adapterId");
        text("driver.version");
        callback("driver.execute");
        if (
          object("driver.capabilities") &&
          get("driver.capabilities.compensation") === true
        )
          callback("driver.compensate");
      }
      component("installations", "authorize");
      callback("resolveCredential");
      callback("settle", true);
      callback("refundSettlement", true);
      break;
    case "createEffectRecoveryOperations":
      component("store");
      gate("authorize");
      gate("verifyEvidence");
      callback("settle", true);
      break;
    case "createEffectEvidenceIngestion":
      component("store");
      gate("authorize");
      callback("reconcile");
      break;
    case "createEffectAdapterHealthOperations":
      component("store");
      break;
    case "createEffectAdapterReconciliationRuntime":
      components("drivers", ["adapterId", "version", "provider"], ["query"]);
      component("effects", "list");
      component("health");
      component("installations", "authorize");
      component("leases");
      positive("leaseMs");
      positive("limit");
      text("workerId");
      callback("ingestEvidence");
      callback("resolveCredential");
      break;
    case "createManagedEffectReconciliationScheduler":
      text("schedulerId");
      text("workerId");
      component("store");
      positive("leaseMs");
      positive("pollMs");
      callback("run");
      if (object("defaultPolicy")) positive("defaultPolicy.intervalMs");
      break;
    case "createAgentRuntimeEffectExecutor": {
      component("store");
      const store = call.factory("store");
      if (typeof store === "object" && store.name === "createMemoryEffectStore")
        errors.add("Use a durable effect store for Runtime");
      gate("authorize");
      limit("pollAfterMs");
      break;
    }
    case "compensateEffect":
    case "createEffectWorker":
    case "createExecutionQueueHandler":
    case "createExecutionOutboxDispatcher": {
      component("store");
      limit("leaseMs");
      if (api !== "createExecutionQueueHandler") limit("maxAttempts");
      if (api === "createEffectWorker" || get("workerId") !== absent)
        text("workerId");
      if (api === "createExecutionOutboxDispatcher") component("queue");
      else {
        if (
          version &&
          Bun.semver.satisfies(version, pkg === agent ? "<0.45.0" : "<0.17.0")
        )
          warnings.add(
            "Upgrade Execution for reviewed dispatch and compensation recovery",
          );
        else gate("authorizeDispatch");
        if (api === "compensateEffect") text("effectId");
        else callback("isRetryableError", true);
        if (object("handlers")) {
          const entries = call.members?.("handlers", "registry");
          if (!entries) pending.add("handlers");
          else {
            if (!entries.length) errors.add("Provide callable effect handlers");
            for (const entry of entries) {
              const key = api === "compensateEffect" ? "compensate" : "execute";
              if (
                !entry.object("$self") &&
                entry.literal("$self") === unknown &&
                entry.callback("$self") !== true
              ) {
                pending.add("handlers");
                continue;
              }
              const value = entry.callback(key);
              if (value === unknown) pending.add("handlers." + key);
              else if (value !== true)
                errors.add("Provide callable effect handlers with " + key);
            }
          }
        }
      }
      if (api === "createExecutionQueueHandler") {
        limit("heartbeatMs");
        const lease = get("leaseMs") === absent ? 30000 : get("leaseMs"),
          beat = get("heartbeatMs");
        if (typeof lease === "number" && beat === absent && lease < 3)
          errors.add("Set a lease of at least 3 ms for the default heartbeat");
        if (
          typeof lease === "number" &&
          typeof beat === "number" &&
          beat >= lease
        )
          errors.add("Set heartbeatMs below leaseMs");
      }
      break;
    }
    case "createAgentRegistry": {
      if (modern) {
        component("store", "get", "commit", "list");
        gate("authorize");
        if (object("verifier")) gate("verifier.verify");
        if (required("maxSignatureAgeMs")) limit("maxSignatureAgeMs");
        if (get("requireVerified") !== absent)
          errors.add("Remove obsolete requireVerified");
        break;
      }
      component("store", "get", "upsert", "remove", "list");
      const verified = get("requireVerified");
      if (verified === false) {
        if (prod) warnings.add("Require verified discovery documents");
      } else if (verified === unknown) pending.add("requireVerified");
      else if (verified !== true && verified !== absent)
        errors.add("Use a boolean for requireVerified");
      if (
        verified === true ||
        verified === absent ||
        get("verifier") !== absent
      ) {
        if (object("verifier")) gate("verifier.verify");
      }
      break;
    }
    case "createAgentRegistryHandler":
      component("registry");
      object("metadata");
      gate("authorizePublish", true);
      limit("maxSubmissionBytes");
      if (modern) upper("maxSubmissionBytes", 262144);
      break;
    case "createAgentDiscoveryHandler":
      list("documents");
      break;
    case "fetchAgentDocument":
      endpoint("url");
      callback("fetch");
      limit("timeoutMs");
      limit("maxBytes");
      if (modern) {
        upper("maxBytes", 262144);
        upper("timeoutMs", 60000);
      }
      break;
    case "submitAgentDocument":
      endpoint("registryUrl");
      callback("fetch");
      object("document");
      if (prod && typeof get("authorization") === "string")
        warnings.add("Avoid literal authorization credentials");
      break;
    case "trustAgentValue":
    case "deriveAgentValue":
      text("purpose");
      if (
        modern &&
        get("purpose") === "instruction" &&
        (api === "deriveAgentValue" ||
          ["web", "agent", "tool", "file", "memory"].includes(
            String(get("provenance.sourceType")),
          ) ||
          ["external", "model", "tool"].includes(String(get("authority"))))
      )
        errors.add("Keep derived and external content in the data channel");
      if (api === "trustAgentValue") text("authority");
      else if (object("transformation")) {
        text("transformation.id");
        text("transformation.at");
      }
      if (object("provenance")) {
        text("provenance.source");
        text("provenance.sourceType");
        text("provenance.retrievedAt");
      }
      break;
    case "sanitizeAgentValue":
      text("id");
      list("removes", false);
      callback("run");
      break;
    case "enforceAgentTrustPolicy":
      if (modern) {
        scope(false);
        const check = call.argumentField?.(2, "verifyProof");
        if (check?.callback === unknown) pending.add("evidence.verifyProof");
        else if (check?.callback !== true || (prod && check.returned === true))
          errors.add("Provide a scoped proof verifier");
      }
      policy("");
      break;
    case "compileGuardedAgentContext":
      list("values", false);
      if (modern) {
        if (object("evidence")) {
          gate("evidence.verifyProof");
          if (object("evidence.scope")) scope(true);
        }
        if (
          get("verifyProof") === unknown &&
          call.callback?.("verifyProof") !== true
        )
          pending.add("verifyProof");
        else if (get("verifyProof") !== absent)
          errors.add("Move verifyProof to scoped evidence");
      } else callback("verifyProof", true);
      for (const key of ["instructionPolicy", "dataPolicy"])
        if (get(key) !== absent && object(key)) policy(key + ".");
      break;
    case "createAgentCertification":
      if (
        !version ||
        Bun.semver.satisfies(version, pkg === agent ? ">=0.51.0" : ">=0.17.0")
      ) {
        text("issuer");
        text("evidenceReference");
        text("expiresAt");
        const digest = get("subject.descriptorDigest");
        text("subject.descriptorDigest");
        if (typeof digest === "string" && !/^sha256:[a-f0-9]{64}$/.test(digest))
          errors.add("Check subject.descriptorDigest");
        const end = get("expiresAt");
        if (
          typeof end === "string" &&
          (!Number.isFinite(Date.parse(end)) ||
            new Date(end).toISOString() !== end ||
            Date.parse(end) <= Date.now())
        )
          errors.add("Provide current UTC expiresAt");
      } else if (prod)
        warnings.add(
          "Replace legacy certificates with descriptor-bound evidence",
        );
      if (object("subject")) {
        text("subject.name");
        text("subject.version");
      }
      list("reports");
      callback("sign", true);
      if (prod && get("sign") === absent)
        warnings.add("Verify how the certificate is signed before activation");
      break;
    case "assertConformance":
      text("suite");
      list("results");
      for (const key of ["failed", "passed"]) if (required(key)) limit(key, 0);
      break;
  }
  return finish();
}
