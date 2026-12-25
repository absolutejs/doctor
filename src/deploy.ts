import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const failure = {
  signature: "Verify the receipt signature against the pinned release key.",
  source: "Rebuild from the intended commit and source tree.",
  environment: "Check the target and nonsecret deployment configuration.",
  runtime: "Match the Bun version, platform and architecture.",
  artifact: "Verify the build artifact length and SHA-256.",
  diagnostics: "Restore the private diagnostics matching the signed digest.",
  recovery: "Select a retained release with a completed matching record.",
};
export function deploymentReport(
  data: Record<string, unknown>,
): Pick<Check, "status" | "detail"> | undefined {
  const issues: string[] = [];
  for (const [key, message] of Object.entries(failure)) {
    if (typeof data[key] !== "boolean") return;
    if (data[key] === false) issues.push(message);
  }
  if (data.migration === "blocked")
    issues.push(
      "Resolve pending or failed migrations and confirm rollback compatibility.",
    );
  else if (data.migration !== "ready" && data.migration !== "not-required")
    return;
  if (data.migration === "ready") {
    const proof = data.migrationSafety as Record<string, unknown> | undefined;
    if (
      !proof ||
      typeof proof.attempt !== "string" ||
      !proof.attempt.trim() ||
      !["backup", "restored", "reconciled", "read", "write", "revision"].every(
        (key) => proof[key] === true,
      ) ||
      typeof proof.checkedAt !== "number" ||
      !Number.isSafeInteger(proof.checkedAt) ||
      proof.checkedAt <= 0 ||
      proof.checkedAt > Date.now() ||
      typeof proof.expiresAt !== "number" ||
      !Number.isSafeInteger(proof.expiresAt) ||
      proof.expiresAt <= Date.now()
    )
      issues.push(
        "Require current restore, reconciliation, revision fence and read/write canary evidence.",
      );
  }
  if (
    "protection" in data &&
    !protectionReport(data.protection) &&
    !issues.length
  )
    return {
      status: data.migration === "not-required" ? "warn" : "fail",
      detail: "Backup or restore evidence is missing, invalid or overdue.",
    };
  if (issues.length) return { status: "fail", detail: issues.join(" ") };
  return {
    status: "ok",
    detail:
      "Local report confirms the signed build, diagnostics, target and rollback record. " +
      (data.migration === "ready"
        ? "Migration checks passed."
        : "Host declared no migrations required."),
  };
}

export function deploymentHost(
  call: ImportedCall,
  loc: SourceLocation,
  production: boolean,
): Check {
  const errors: string[] = [],
    warnings: string[] = [],
    pending = new Set<string>();
  const prod = production && !call.outsideProduction;
  const get = (key: string) => call.literal(key);
  const text = (key: string, required = true) => {
    const v = get(key);
    if (!required && v === absent) return;
    if (v === unknown) {
      pending.add(key);
      return;
    }
    if (typeof v !== "string" || !v.trim()) {
      errors.push("Supply a nonblank " + key);
      return;
    }
    return v;
  };
  const client = (key: string) => {
    if (get(key) !== unknown || call.isArray?.(key))
      errors.push("Supply " + key);
    else if (call.factory(key) === unknown) pending.add(key);
  };
  const integer = (
    key: string,
    min: number,
    max = Number.MAX_SAFE_INTEGER,
    required = false,
  ) => {
    const v = get(key);
    if (v === absent && !required) return;
    if (v === unknown) {
      pending.add(key);
      return;
    }
    if (
      typeof v !== "number" ||
      !Number.isSafeInteger(v) ||
      v < min ||
      v > max
    ) {
      errors.push("Check integer range for " + key);
      return;
    }
    return v;
  };
  const list = (key: string) => {
    if (get(key) === absent) return;
    if (call.invalidList?.(key)) errors.push("Supply an array for " + key);
    else if (!call.isArray?.(key)) pending.add(key);
  };
  if (call.invalidOptions || call.factory("$self") === absent)
    errors.push("Supply an options object");
  else
    switch (call.name) {
      case "createVerifiedDeployer": {
        const check = (key: string, pattern: RegExp) => {
          const value = text(key);
          if (value && !pattern.test(value)) errors.push("Check " + key);
        };
        for (const key of ["appName", "environment", "organization"])
          check(key, /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u);
        text("targetId");
        check("repository", /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/u);
        check("rootPath", /^(\/[a-zA-Z0-9_][a-zA-Z0-9_.-]*)+$/u);
        for (const key of [
          "target",
          "processManager.reload",
          "processManager.stop",
          "healthyRelease",
          "resolve",
        ])
          client(key);
        for (const key of ["steps", "source", "resumeReleaseId"])
          if (get(key) !== absent && get(key) !== unknown)
            errors.push("Remove " + key + " from verified mode");
        if (get("migrationAuthority") !== absent) {
          for (const method of ["current", "verify", "holdAndVerifyRecovery"])
            client("migrationAuthority." + method);
        } else
          pending.add(
            "explicit no-migration declaration or a live migration authority",
          );
        pending.add(
          "both receipts, target runtime, diagnostics, migrations and live release ID at activation",
        );
        break;
      }
      case "createDeployer": {
        const name = text("appName"),
          root = text("rootPath", false);
        if (name && !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(name))
          errors.push("Use a simple application name");
        if (
          root &&
          (!/^[a-zA-Z0-9_./-]+$/.test(root) ||
            root.startsWith("-") ||
            root.split("/").includes("..") ||
            !root.replace(/[./]/g, ""))
        )
          errors.push("Use a safe, dedicated rootPath");
        client("target");
        const kind = text("source.kind");
        if (kind && kind !== "directory")
          errors.push("Use directory as source.kind");
        text("source.root");
        list("steps");
        list("source.exclude");
        if (call.isArray?.("steps") && !call.factories("steps").length)
          errors.push("An empty pipeline cannot deploy");
        if (prod && call.isArray?.("steps"))
          warnings.push(
            "Confirm custom steps run verification after activation",
          );
        if (prod && call.isArray?.("source.exclude"))
          warnings.push(
            "Custom excludes replace defaults. Keep credentials and release metadata out of uploads",
          );
        const mode = get("env.NODE_ENV");
        if (mode === unknown) pending.add("env.NODE_ENV");
        else if (prod && mode !== absent && mode !== "production")
          errors.push("Use NODE_ENV production on the production target");
        const verify = get("verify");
        if (verify === absent || verify === null) {
          if (prod && get("steps") === absent)
            errors.push(
              "Configure a production readiness probe to check the activated release",
            );
          break;
        }
        const probe = text("verify.kind");
        if (probe === "custom") {
          const cb = call.callback?.("verify.check");
          if (cb === unknown) pending.add("verify.check");
          else if (cb !== true)
            errors.push("Supply a custom verify.check function");
        } else if (probe === "http" || probe === "tcp") {
          integer("verify.retries", 0);
          integer("verify.intervalMs", 0);
          if (probe === "http") {
            const raw = text("verify.url"),
              url = raw ? URL.parse(raw) : null;
            if (
              raw &&
              (!url ||
                !/^https?:\/\//i.test(raw) ||
                url.username ||
                url.password ||
                raw.includes("#") ||
                /\s/.test(raw))
            )
              errors.push(
                "Supply a valid HTTP(S) verify.url without embedded credentials or fragments",
              );
            const status = integer("verify.expectStatus", 100, 599);
            if (prod && status && status >= 400)
              warnings.push(
                "Confirm an error status is intentional for the health check",
              );
          } else {
            const host = text("verify.host");
            if (host && !/^[a-zA-Z0-9.:-]+$/.test(host))
              errors.push("Check the TCP probe host");
            integer("verify.port", 1, 65535, true);
            if (prod)
              warnings.push(
                "TCP confirms a listener only. Check application readiness separately",
              );
          }
        } else if (probe)
          errors.push("Choose an HTTP, TCP or custom verification probe");
        break;
      }
      case "sshTarget": {
        text("host");
        const pins = text("knownHosts", false);
        if (pins && /[\s'"]/.test(pins)) errors.push("Check knownHosts");
        if (prod && get("knownHosts") === absent)
          warnings.push("Pin the SSH server key using knownHosts");
        text("identity", false);
        text("user", false);
        integer("port", 1, 65535);
        if (get("rsync") === false)
          warnings.push(
            "scp rejects filtered uploads. Use rsync or a separately filtered source",
          );
        break;
      }
      case "localTarget":
        text("root");
        break;
      case "syncEnvToTarget": {
        client("target");
        text("remotePath");
        list("secretNames");
        const mode = text("mode", false);
        if (mode && !/^0?[0-7]{3}$/.test(mode))
          errors.push("Use an octal env file mode");
        else if (mode && parseInt(mode, 8) & 0o077)
          warnings.push("Review access by other users to the environment file");
        break;
      }
      case "createReleaseArtifact": {
        text("sourceRoot");
        integer("compressionLevel", 1, 9);
        list("exclude");
        list("excludeNames");
        const id = text("releaseId", false);
        if (id && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id))
          errors.push("Choose a valid releaseId");
        if (prod && get("excludeNames") === absent)
          warnings.push(
            "Exclude nested environment files using excludeNames or pack a clean staging directory",
          );
        break;
      }
      case "receiveReleaseArtifact": {
        text("destination");
        client("stream");
        const bytes = integer(
          "expectedBytes",
          1,
          Number.MAX_SAFE_INTEGER,
          true,
        );
        const max =
          integer("maxBytes", 1) ??
          (get("maxBytes") === absent ? 2147483648 : undefined);
        if (bytes && max && bytes > max)
          errors.push("expectedBytes exceeds the upload limit");
        const sha = text("expectedSha256");
        if (sha && !/^[a-f0-9]{64}$/.test(sha))
          errors.push("Use a lowercase SHA-256 digest");
        break;
      }
      case "extractReleaseArtifact": {
        text("archivePath");
        const dest = text("destination");
        list("excludeNames");
        if (dest && /^[./]+$/.test(dest))
          errors.push("Extract to a dedicated release directory");
        break;
      }
    }
  return {
    id: "@absolutejs/deploy/source/" + loc.id + "/deployment",
    package: "@absolutejs/deploy",
    label: loc.label + " " + call.name,
    source: {
      file: loc.path,
      line: loc.line,
      api: call.name,
      kind: "factory",
      factory: call.name,
      from: call.from,
    },
    status: errors.length
      ? "fail"
      : warnings.length
        ? "warn"
        : pending.size
          ? "skip"
          : "ok",
    detail:
      [
        ...errors,
        ...warnings,
        ...(pending.size
          ? ["Review dynamic values for " + [...pending].join(", ")]
          : []),
      ].join(". ") || "Static deployment options checked. No target contacted.",
  };
}

export function protectionReport(input: unknown) {
  if (!input || typeof input !== "object") return false;
  const {
    contract,
    exerciseAt,
    offlineAt,
    offlineDue,
    retentionAt,
    healthy,
    scope,
    backupAt,
    drillAt,
    expiresAt,
    observedAt,
  } = input as Record<string, unknown>;
  const now = Date.now();
  return (
    healthy === true &&
    typeof scope === "string" &&
    /^[a-f0-9]{64}$/.test(scope) &&
    typeof backupAt === "number" &&
    typeof drillAt === "number" &&
    typeof expiresAt === "number" &&
    typeof observedAt === "number" &&
    [backupAt, drillAt, expiresAt, observedAt].every(
      (n) => Number.isSafeInteger(n) && n > 0,
    ) &&
    Math.max(backupAt, drillAt) <= observedAt &&
    observedAt <= now &&
    now - observedAt <= 60000 &&
    expiresAt > now &&
    contract === 2 &&
    typeof exerciseAt === "number" &&
    typeof offlineAt === "number" &&
    typeof offlineDue === "number" &&
    typeof retentionAt === "number" &&
    [exerciseAt, offlineAt, offlineDue, retentionAt].every(
      (t) => Number.isSafeInteger(t) && t > 0,
    ) &&
    backupAt <= drillAt &&
    Math.max(drillAt, exerciseAt) <= retentionAt &&
    retentionAt <= observedAt &&
    offlineAt <= observedAt &&
    offlineDue > offlineAt &&
    offlineDue - offlineAt <= 90 * 86400000 &&
    expiresAt ===
      Math.min(
        backupAt + 93600000,
        exerciseAt + 691200000,
        offlineDue,
        retentionAt + 60000,
      )
  );
}
