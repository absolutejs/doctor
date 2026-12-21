import { metering, inspectMetering } from "./metering.js";
import { runtime, router, inspectCapacity } from "./capacity.js";
import { scaler, inspectScaler } from "./autoscaler.js";
import { valid, lt } from "semver";
import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const managed = "@absolutejs/observability";
const rules = new Map<string, string[]>([
  [
    metering,
    [
      "createMeter",
      "createDurableSink",
      "createSqliteMeterLedger",
      "createPostgresMeterLedger",
    ],
  ],
  [metering + "/reporter", ["createWorkloadMeterReporter"]],
  [metering + "/elysia", ["workloadMeterElysia"]],
  [
    runtime,
    [
      "createRuntime",
      "createMemoryRuntimeJournal",
      "createSqliteRuntimeJournal",
      "execCheckpointDriver",
    ],
  ],
  [router, ["createRouter"]],
  [router + "/bun", ["createBunGateway"]],
  [
    scaler,
    [
      "createAutoscaler",
      "createPolicy",
      "ratioSignal",
      "createMemoryFleetStore",
    ],
  ],
  [scaler + "/sqlite", ["createSqliteFleetStore"]],
  ["@absolutejs/metrics/isolated", ["createIsolatedCollector"]],
  [managed, ["createManagedObservability"]],
  [
    managed + "/elysia",
    [
      "createManagedObservabilityRelay",
      "createManagedObservabilityRelayFromEnv",
    ],
  ],
  ["@absolutejs/beacon", ["createBeacon", "initBeacon"]],
  ["@absolutejs/replay", ["createRecorder", "createReplayController"]],
  ["@absolutejs/replay/recorder", ["createRecorder", "createReplayController"]],
  ["@absolutejs/diagnostics/browser", ["createBrowserDiagnostics"]],
  ["@absolutejs/diagnostics/elysia", ["diagnosticsPlugin"]],
  ["@absolutejs/diagnostics/ui", ["createSupportModeController"]],
  ["@absolutejs/errors/elysia", ["errorsPlugin"]],
  ["@absolutejs/metrics", ["metricsPlugin", "createMetricsRegistry"]],
  ["@absolutejs/telemetry/otlp-http", ["createOtlpTracerProvider"]],
]);
export function observationApis(pkg: string) {
  return [...rules].filter(
    ([from]) => from === pkg || from.startsWith(pkg + "/"),
  );
}
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
export function observations(production: boolean, environment: Set<string>) {
  const projects = new Map<string, Check>();
  const relays = new Set<string>();
  let unresolvedRelay = false;
  function inspect(
    call: ImportedCall,
    loc: SourceLocation,
    pkg: string,
    version?: string,
  ): Check | undefined {
    const api = call.name;
    if (
      !rules.get(call.from)?.includes(api) ||
      call.from.split("/").slice(0, 2).join("/") !== pkg
    )
      return;
    if (
      call.method &&
      !(api === "createMetricsRegistry" && call.method === "register")
    )
      return;
    const name = call.method ? api + "." + call.method : api;
    const check: Check = {
      package: pkg,
      id: pkg + "/observability/" + name + "/" + loc.id,
      label: name,
      status: "ok",
      detail:
        "Static options checked. Exercise delivery in a controlled environment.",
      source: {
        kind: "factory",
        file: loc.path,
        line: loc.line,
        from: call.from,
        api: name,
        factory: api,
      },
    };
    const errors: string[] = [],
      warnings: string[] = [],
      pending = new Set<string>();
    const atLeast = (minimum: string) =>
      !!(version && valid(version) && !lt(version, minimum));
    const prod = production && !call.outsideProduction;
    const get = (key: string) => call.literal(key);
    if (
      api.startsWith("createManagedObservabilityRelay") &&
      version &&
      valid(version) &&
      lt(version, "0.8.4")
    )
      warnings.push(
        "Upgrade Observability to 0.8.4 or later for compressed replays and root relay endpoints",
      );
    function text(key: string, required = true) {
      const v = get(key);
      if (!required && v === absent) return;
      if (v === unknown) {
        if (call.isArray?.(key) || call.objectLiteral?.(key))
          errors.push("Supply text for " + key);
        else if (call.envKey?.(key) && !environment.has(call.envKey(key)!))
          warnings.push("Check the environment variable used for " + key);
        else pending.add(key);
      } else if (typeof v !== "string" || !v.trim())
        errors.push("Supply a nonblank " + key);
      else return v;
    }
    function endpoint(key = "endpoint", required = true, absolute = false) {
      const raw = text(key, required);
      if (!raw) return;
      let url: URL;
      try {
        if (raw.startsWith("//") || raw.includes("\\")) throw Error();
        url = absolute ? new URL(raw) : new URL(raw, "https://local.invalid");
        if (
          !["https:", "http:"].includes(url.protocol) ||
          url.username ||
          url.password
        )
          throw Error();
      } catch {
        errors.push("Use HTTP(S) without embedded credentials for " + key);
        return;
      }
      if (
        prod &&
        url.protocol === "http:" &&
        !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      )
        warnings.push("Use HTTPS for " + key);
    }
    function positive(...keys: string[]) {
      for (const key of keys) {
        const v = get(key);
        if (v === unknown) pending.add(key);
        else if (
          v !== absent &&
          (typeof v !== "number" || !Number.isSafeInteger(v) || v <= 0)
        )
          errors.push("Use a positive integer for " + key);
      }
    }
    function limits(...keys: string[]) {
      positive(...keys);
      for (const key of keys) {
        const value = get(key);
        if (typeof value === "number" && value > 2147483647)
          errors.push("Use at most 2147483647 for " + key);
      }
    }
    function ratio(key: string) {
      const v = get(key);
      if (v === unknown) pending.add(key);
      else if (v !== absent && (typeof v !== "number" || !(v >= 0 && v <= 1)))
        errors.push("Use a fraction from 0 to 1 for " + key);
      else if (prod && v === 0) warnings.push(key + " disables sampling");
    }
    function callback(key: string, required = false) {
      const v = call.callback?.(key);
      if (v === unknown) pending.add(key);
      else if (v === false || (v === absent && required))
        errors.push("Supply a function for " + key);
    }
    function need(key: string) {
      if (get(key) !== unknown || call.isArray?.(key))
        errors.push("Supply " + key);
      else if (!call.objectLiteral?.(key) && call.factory(key) === unknown)
        pending.add(key);
    }
    function privacy(prefix = "") {
      if (!prod) return;
      if (get(prefix + "maskAllInputs") === unknown)
        pending.add(prefix + "maskAllInputs");
      if (get(prefix + "maskAllInputs") === false)
        errors.push(
          "Enable input masking before recording production sessions",
        );
      if (get(prefix + "recordCanvas") === true)
        warnings.push(
          "Verify consent and review canvas capture for sensitive content",
        );
      if (get(prefix + "maskAllText") === false)
        warnings.push("Review consent and mask sensitive page text");
    }
    function project(key: string) {
      const value = text(key);
      if (value && !uuid.test(value))
        errors.push("Use the project UUID required by the managed relay");
      return value;
    }
    if (pkg === metering) {
      inspectMetering(call, atLeast("0.10.0"), errors, warnings, pending);
      check.detail =
        "Static Metering options checked. Verify persistence, receiver guarantees and cursor acknowledgements separately.";
    } else if (pkg === runtime || pkg === router) {
      inspectCapacity(
        call,
        prod,
        atLeast(pkg === runtime ? "0.9.0" : "0.12.0"),
        errors,
        warnings,
        pending,
      );
      check.detail =
        "Static admission settings checked. Verify actual capacity, lifetime and restart recovery separately.";
    } else if (pkg === scaler) {
      inspectScaler(call, prod, atLeast("0.4.0"), errors, warnings, pending);
      check.detail =
        "Static scaling options checked. Verify timestamps, shared state and pending capacity at runtime.";
    } else if (api === "createMetricsRegistry") {
      if (call.method) {
        text("$self");
        const collector = call.argumentCallback?.(1);
        if (collector === false || collector === absent)
          errors.push("Register a callable metrics collector");
        if (collector === unknown) pending.add("collector");
      } else {
        if (call.invalidOptions) errors.push("Supply registry options");
        limits("timeoutMs", "maxSources", "maxSamples", "maxBytes");
        if (
          !atLeast("0.8.0") &&
          ["maxSources", "maxSamples", "maxBytes"].some(
            (k) => get(k) !== absent,
          )
        )
          warnings.push("Upgrade Metrics to 0.8 for registry budgets");
      }
    } else if (call.invalidOptions) errors.push("Supply an options object");
    else
      switch (api) {
        case "createManagedObservability": {
          const id = project("project");
          if (id && !call.outsideProduction) projects.set(id, check);
          ratio("sampleRate");
          positive(
            "flushIntervalMs",
            "maxBatch",
            "remoteSettings.timeoutMs",
            "support.expiresInMs",
            "support.maxDurationMs",
          );
          if (get("replay") !== false) privacy();
          if (
            get("token") !== absent &&
            (get("token") !== unknown || call.envKey?.("token"))
          )
            errors.push("Keep relay credentials out of the browser");
          if (get("endpoint") !== absent && get("endpoint") !== unknown)
            warnings.push(
              "Managed capture uses the built-in same-origin relay path",
            );
          endpoint("support.endpoint", false);
          endpoint("remoteSettings.endpoint", false);
          break;
        }
        case "createManagedObservabilityRelayFromEnv":
        case "createManagedObservabilityRelay": {
          const env = api.endsWith("FromEnv");
          if (env && get("$self") === absent) {
            for (const key of [
              "ABSOLUTE_OBSERVABILITY_ENDPOINT",
              "ABSOLUTE_PROJECT_ID",
              "ABSOLUTE_OBSERVABILITY_TOKEN",
            ])
              if (!environment.has(key))
                (prod ? errors : warnings).push(
                  "Set " + key + " for the server relay",
                );
            if (!call.outsideProduction) unresolvedRelay = true;
            pending.add("relay environment values");
            break;
          }
          const id = project(env ? "ABSOLUTE_PROJECT_ID" : "project");
          if (!call.outsideProduction) {
            if (id) relays.add(id);
            else unresolvedRelay = true;
          }
          endpoint(
            env ? "ABSOLUTE_OBSERVABILITY_ENDPOINT" : "endpoint",
            true,
            true,
          );
          if (text(env ? "ABSOLUTE_OBSERVABILITY_TOKEN" : "token") && prod)
            warnings.push("Load the relay token from server secrets");
          if (prod && get("serverErrors") === false)
            warnings.push("Server error capture is disabled");
          break;
        }
        case "initBeacon":
        case "createBeacon":
          text("project");
          endpoint("endpoint", false);
          ratio("sampleRate");
          positive("maxBatch", "flushIntervalMs");
          callback("getTraceId");
          callback("getReplayId");
          callback("beforeSend");
          if (prod && get("redact") === false)
            warnings.push(
              "Restore Beacon redaction or verify your custom filter",
            );
          break;
        case "createRecorder":
          text("project");
          callback("upload", true);
          positive("chunkIntervalMs", "chunkMaxEvents");
          privacy();
          break;
        case "createReplayController":
          text("project");
          endpoint();
          positive(
            "maxRingChunks",
            "maxUploadConcurrency",
            "uploadTimeoutMs",
            "maxBatchBytes",
            "maxTailBytes",
          );
          privacy("recorder.");
          break;
        case "createBrowserDiagnostics":
          text("project");
          positive("maxBytes", "maxConsoleEntries", "maxNetworkEntries");
          callback("traceId");
          callback("replayId");
          break;
        case "createSupportModeController":
          need("diagnostics");
          positive("expiresInMs", "maxDurationMs");
          callback("submit");
          if (prod && get("submit") === absent)
            warnings.push("No support report submission handler configured");
          break;
        case "diagnosticsPlugin":
          need("store");
          positive(
            "retentionMs",
            "maxUploadBytes",
            "downloadTtlMs",
            "maxDownloads",
          );
          callback("authorize");
          if (get("authorize") === absent)
            warnings.push(
              "Uploads are denied by default. Configure an authorization policy",
            );
          break;
        case "errorsPlugin": {
          const tracker = get("tracker") === unknown;
          if (
            tracker &&
            !call.objectLiteral?.("tracker") &&
            call.factory("tracker") === unknown
          )
            pending.add("tracker");
          if (
            get("server") !== false &&
            (!tracker ||
              (call.objectLiteral?.("tracker") &&
                get("tracker.captureException") === absent))
          )
            callback("server.capture", true);
          if (get("ingest") !== absent && get("ingest") !== false) {
            if (
              !tracker ||
              (call.objectLiteral?.("tracker") &&
                get("tracker.store") === absent)
            )
              need("ingest.store");
            if (prod && get("ingest.authorize") === absent)
              warnings.push("Review access to browser error ingest");
          }
          if (
            get("server") === false &&
            (get("ingest") === absent || get("ingest") === false)
          )
            warnings.push(
              "Neither server nor browser error capture is enabled",
            );
          break;
        }
        case "createIsolatedCollector": {
          if (!atLeast("0.8.1"))
            errors.push("Upgrade Metrics to 0.8.1 for isolated collectors");
          const module = text("module");
          if (module) {
            try {
              if (new URL(module).protocol !== "file:") throw Error();
            } catch {
              errors.push("Use a trusted local file URL for the task");
            }
          }
          limits(
            "timeoutMs",
            "maxReplyBytes",
            "memoryMiB",
            "cpuPercent",
            "maxTasks",
          );
          const bytes = get("maxReplyBytes");
          if (typeof bytes === "number" && bytes > 64 * 1024 ** 2)
            errors.push("Limit structured replies to 64 MiB or less");
          const mode = get("isolation");
          if (mode === unknown) pending.add("isolation");
          else if (mode === absent || mode === "capped") {
            const parent = text("parent");
            if (parent && !parent.startsWith("/"))
              errors.push("Use an absolute delegated Linux cgroup path");
            check.detail =
              "Verify delegated memory, swap, CPU and task controllers and worker cleanup on the host.";
          } else if (mode === "trusted-thread" || mode === "trusted-process") {
            if (
              ["parent", "memoryMiB", "cpuPercent", "maxTasks"].some(
                (k) => get(k) !== absent,
              )
            )
              errors.push("Resource limits require capped mode");
            warnings.push(
              "This trusted collector has no hard memory limit. Verify host capacity and avoid untrusted tasks",
            );
          } else
            errors.push("Choose capped, trusted-process or trusted-thread");
          break;
        }
        case "metricsPlugin": {
          need("registry");
          const open = get("publicScrape"),
            dashboard = get("computeDashboard"),
            auth = get("authorize");
          for (const key of ["publicScrape", "computeDashboard"]) {
            const value = get(key);
            if (value === unknown) pending.add(key);
            else if (value !== absent && typeof value !== "boolean")
              errors.push("Supply a boolean for " + key);
          }
          const strict = atLeast("0.8.0");
          callback(
            "authorize",
            dashboard === true || (strict && open !== true && open !== unknown),
          );
          callback("onUnauthorized");
          limits("authorizeTimeoutMs");
          if (
            open === true &&
            (dashboard === true ||
              auth !== absent ||
              get("onUnauthorized") !== absent)
          )
            errors.push(
              "Use publicScrape only without dashboard or access hooks",
            );
          if (
            !strict &&
            (open !== absent || get("authorizeTimeoutMs") !== absent)
          )
            warnings.push(
              "Upgrade Metrics to 0.8 for explicit scrape access controls",
            );
          if (prod && auth === absent)
            warnings.push(
              "Protect anonymous metrics scrapes at the upstream boundary",
            );
          const path = text("path", false);
          if (
            path &&
            (!/^\/[A-Za-z0-9_./-]*$/.test(path) ||
              path.includes("//") ||
              path.split("/").some((s) => s === "." || s === ".."))
          )
            errors.push("Use a static absolute metrics path");
          break;
        }
        case "createOtlpTracerProvider": {
          text("serviceName");
          endpoint("endpoint", true, true);
          const raw = get("endpoint");
          if (typeof raw === "string" && atLeast("0.5.0")) {
            try {
              const url = new URL(raw);
              if (
                !/^https?:\/\//i.test(raw) ||
                /[\s\\#]/.test(raw) ||
                (url.protocol !== "https:" &&
                  !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
              )
                errors.push(
                  "Use an HTTPS collector without fragments outside loopback",
                );
            } catch {
              /* endpoint already reported invalid input */
            }
          }
          if (prod && !atLeast("0.5.0"))
            warnings.push(
              "Upgrade Telemetry to 0.5 for redirect protection and filtered OTLP exports",
            );
          ratio("sampleRatio");
          limits(
            "maxBatchSize",
            "maxQueueSize",
            "scheduledDelayMs",
            "timeoutMs",
          );
          for (const key of ["fetch", "onError", "redact", "attributeFilter"])
            callback(key);
          if (prod && call.callback?.("fetch") === true)
            warnings.push(
              "Check custom fetch redirect handling and cancellation",
            );
          for (const key of [
            "host",
            "connection",
            "content-length",
            "transfer-encoding",
          ])
            if (
              call.objectLiteral?.("headers") &&
              get("headers." + key) !== absent
            )
              errors.push(
                "Remove routing and framing headers from OTLP settings",
              );
          check.detail =
            "Exporter settings checked. Verify trace context separately across async boundaries and incoming traceparent headers.";
          break;
        }
      }
    if (errors.length) check.status = "fail";
    else if (warnings.length) check.status = "warn";
    else if (pending.size) check.status = "skip";
    if (pending.size)
      warnings.push(
        "Dynamic options remain unverified: " + [...pending].join(", "),
      );
    if (errors.length || warnings.length)
      check.detail = [...errors, ...warnings].join(". ") + ".";
    return check;
  }
  function finish(): Check[] {
    const findings: Check[] = [];
    for (const [project, client] of projects) {
      if (relays.has(project)) continue;
      if (unresolvedRelay) {
        findings.push({
          ...client,
          id: client.id + "/relay",
          label: "Managed relay",
          status: "skip",
          detail:
            "Dynamic relay configuration. Verify the project match at runtime.",
        });
        continue;
      }
      findings.push({
        ...client,
        id: client.id + "/relay",
        label: "Managed relay",
        status: relays.size ? "fail" : "warn",
        detail: relays.size
          ? "No declared relay matches the browser project UUID. Align the project on both sides."
          : "No matching server relay was detected. Verify a separately hosted relay.",
      });
    }
    return findings;
  }
  return { inspect, finish };
}
