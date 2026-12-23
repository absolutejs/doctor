import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import { counts } from "./reportCounts.js";

export function dispatchReport(
  data: Record<string, unknown>,
): Pick<Check, "status" | "detail"> | undefined {
  if (
    !counts(
      data,
      "checks",
      "providers",
      "failures",
      "pending",
      "webhookFailures",
      "targeted",
      "delivered",
      "failed",
      "indeterminate",
      "skipped",
      "retired",
      "retries",
    )
  )
    return;
  const accepted = data.accepted ?? 0;
  const suppressed = data.suppressed ?? 0;
  if (
    typeof suppressed !== "number" ||
    !Number.isSafeInteger(suppressed) ||
    suppressed < 0
  )
    return;
  if (
    typeof accepted !== "number" ||
    !Number.isSafeInteger(accepted) ||
    accepted < 0
  )
    return;
  const {
    checks,
    providers,
    failures,
    pending,
    webhookFailures,
    targeted,
    delivered,
    failed,
    indeterminate,
    skipped,
    retired,
    retries,
  } = data;
  if (
    !providers !== !checks ||
    providers > checks ||
    failures > checks - pending ||
    webhookFailures > failures ||
    suppressed +
      accepted +
      delivered +
      failed +
      indeterminate +
      skipped +
      retired !==
      targeted ||
    (retries > 0 && targeted === skipped)
  )
    return;
  const count = (n: number, noun: string) =>
    n + " " + noun + (n === 1 ? "" : "s");
  const details = [
    count(checks, "capability check") +
      " across " +
      count(providers, "provider report") +
      ".",
    accepted +
      delivered +
      " of " +
      targeted +
      " targeted pushes accepted. Acceptance does not confirm device delivery.",
  ];
  if (suppressed)
    details.push(
      count(suppressed, "suppressed push target") +
        ". Require fresh approval and a new operation.",
    );
  if (!checks) details.push("No provider checks supplied.");
  if (failures) details.push(count(failures, "provider check") + " failed.");
  if (webhookFailures)
    details.push("Review signed callbacks and durable webhook storage.");
  if (pending) details.push(count(pending, "pending check") + ".");
  if (indeterminate)
    details.push(
      count(indeterminate, "uncertain outcome") +
        ". Reconcile before retrying.",
    );
  if (failed)
    details.push(failed === 1 ? "1 failed push." : failed + " failed pushes.");
  if (retries) details.push(retries === 1 ? "1 retry." : retries + " retries.");
  if (retired) details.push(count(retired, "retired subscription") + ".");
  if (skipped)
    details.push(
      count(skipped, "skipped target") +
        ". Review completed and in-flight claims.",
    );
  return {
    status:
      failures || failed || indeterminate
        ? "fail"
        : pending || suppressed || !checks || retired || skipped || retries
          ? "warn"
          : "ok",
    detail: details.join(" "),
  };
}

export function dispatchHost(
  call: ImportedCall,
  loc: SourceLocation,
  production: boolean,
  protectedVersion = false,
  nativeVersion = false,
  webVersion = false,
  preferenceVersion = false,
): Check {
  const invalid: string[] = [],
    review: string[] = [],
    pending: string[] = [];
  const empty = call.factory("$self") === absent;
  const value = (key: string) => (empty ? absent : call.literal(key));
  const prod = production && !call.outsideProduction;
  function client(key: string, required: boolean) {
    const v = value(key);
    if (v === absent && !required) return;
    if (v !== unknown || call.isArray?.(key))
      invalid.push("Supply a valid " + key);
    else {
      const f = call.factory(key);
      if (f === unknown) pending.push(key);
      else if (
        prod &&
        f !== absent &&
        f.from === "@absolutejs/dispatch" &&
        /^(memory|console)/.test(f.name)
      )
        review.push("Replace the development " + key + " in production");
    }
  }
  if (protectedVersion) {
    const synthetic = value("synthetic"),
      protection = value("protection");
    if (synthetic === true) {
      if (prod)
        invalid.push("Synthetic Dispatch cannot authorize production sends");
      if (protection !== absent) invalid.push("Choose one Dispatch mode");
    } else {
      if (synthetic === unknown) pending.push("synthetic");
      if (nativeVersion) {
        const push = call.factory("push");
        const lifecycle = call.name === "createPushLifecycle";
        const direct =
          push !== absent &&
          push !== unknown &&
          ["createApnsAdapter", "createFcmAdapter"].includes(push.name);
        if (direct || lifecycle || value("protection.native") !== absent) {
          const native = value("protection.native");
          if (webVersion && lifecycle && native === absent)
            invalid.push(
              "Supply protection.native for Web Push and native devices",
            );
          else if (native === absent && !direct) {
            if (lifecycle)
              review.push(
                "Verify that this lifecycle is Web Push only or configure native registration and capture",
              );
          } else if (native !== unknown)
            invalid.push("Supply native push protection");
          else {
            const capture = value("protection.native.capture");
            if (capture !== unknown)
              invalid.push("Supply protected native capture");
            else if (!call.objectLiteral?.("protection.native"))
              pending.push("native capture");
            if (lifecycle) {
              const removal = call.callback?.(
                "protection.native.verifyRemoval",
              );
              if (
                webVersion &&
                call.objectLiteral?.("protection.native") &&
                (removal === absent || removal === false)
              )
                invalid.push("Verify installation ownership before removal");
              const verify = call.callback?.(
                "protection.native.verifyRegistration",
              );
              if (verify === false || verify === absent)
                invalid.push("Verify native registration ownership and route");
            }
          }
        }
      }
      if (protection !== unknown || call.isArray?.("protection"))
        invalid.push(
          "Require Dispatch protection with a reviewed cutover and durable grants",
        );
      else {
        for (const key of [
          "approve",
          "authorize",
          "verifyAcceptance",
          "retriesDisabled",
          ...(preferenceVersion ? ["preferences.verify"] : []),
        ]) {
          const state = call.callback?.("protection." + key);
          if (state === absent || state === false)
            invalid.push("Supply protection." + key);
          else if (state !== true) pending.push(key);
        }
        for (const key of ["tenant", "account", "cutover"]) {
          const val = value("protection." + key);
          if (val === unknown) pending.push(key);
          else if (typeof val !== "string" || !val.trim())
            invalid.push("Supply protection." + key);
        }
        client("protection.ledger", true);
      }
      if (value("claimStore") !== absent && value("claimStore") !== unknown)
        invalid.push("Quarantine the old claimStore");
      if (
        call.name === "createPushLifecycle" &&
        call.factory("claimStore") !== absent &&
        call.factory("claimStore") !== unknown
      )
        invalid.push("Remove legacy claimStore");
    }
  }
  if (empty || call.invalidOptions) invalid.push("Supply an options object");
  else if (call.name === "createPushLifecycle") {
    client("store", true);
    client("claimStore", false);
    if (!protectedVersion && prod && value("claimStore") === absent)
      review.push("Use a durable claimStore for deduplication of keyed fanout");
    for (const key of [
      "adapterFor",
      "retryDelay",
      "isRetryableError",
      "isInvalidTokenError",
    ]) {
      const state = call.callback?.(key);
      if (state === false || (key === "adapterFor" && state === absent))
        invalid.push("Supply a function for " + key);
      if (state === unknown) pending.push(key);
    }
    for (const key of ["maxAttempts", "concurrency"]) {
      const v = value(key);
      if (v === unknown) pending.push(key);
      else if (
        v !== absent &&
        (typeof v !== "number" ||
          !Number.isSafeInteger(v) ||
          v < 1 ||
          (protectedVersion && key === "maxAttempts" && v > 100))
      )
        invalid.push("Use a positive integer for " + key);
    }
  } else {
    const keys = ["email", "messaging", "push"];
    if (keys.every((k) => value(k) === absent))
      invalid.push("Configure email, messaging or push");
    for (const key of keys) client(key, false);
    if (call.callback?.("onError") === false)
      invalid.push("Supply a function for onError");
    const route = "messagingFailover";
    if (value(route) !== absent) {
      if (value("messaging") === absent)
        invalid.push("Failover requires a primary messaging adapter");
      const backups = route + ".backups";
      if (
        value(route) !== unknown ||
        call.invalidList?.(backups) ||
        value(backups) === absent ||
        !call.factories(backups).length
      )
        invalid.push("Supply a nonempty array of backup routes");
      else {
        const distinct = call.distinctMembers?.(
          backups,
          "adapter",
          "messaging",
        );
        if (distinct === false)
          invalid.push("Give every backup a distinct messaging adapter");
        else if (distinct !== true) pending.push(backups);
      }
      const id = route + ".idempotency";
      if (value(id) !== absent) {
        const scope = value(id + ".scope");
        if (scope === unknown) pending.push("scope");
        else if (typeof scope !== "string" || !scope.trim())
          invalid.push("Provide a stable idempotency scope");
        client(id + ".store", true);
      } else if (!protectedVersion && prod)
        review.push(
          "Keyed failover requires shared idempotency storage and a stable scope",
        );
    }
  }
  return {
    id: "@absolutejs/dispatch/source/" + loc.id + "/host",
    package: "@absolutejs/dispatch",
    source: {
      file: loc.path,
      line: loc.line,
      api: call.name,
      kind: "factory",
      factory: call.name,
      from: call.from,
    },
    label: loc.label + " " + call.name,
    status: invalid.length
      ? "fail"
      : review.length
        ? "warn"
        : pending.length
          ? "skip"
          : "ok",
    detail:
      [
        ...invalid,
        ...review,
        ...(pending.length
          ? ["Resolve dynamic values for " + pending.join(", ")]
          : []),
      ].join(". ") || "Channel and retry configuration inspected locally.",
  };
}

export function dispatchOptions(
  pkg: string,
  call: ImportedCall,
  errors: string[],
) {
  const range = (key: string, min: number, max: number) => {
    const v = call.literal(key);
    if (typeof v === "number" && (v < min || v > max))
      errors.push(key + " must be between " + min + " and " + max);
  };
  if (pkg === "@absolutejs/dispatch-twilio") range("validityPeriod", 1, 36000);
  if (pkg === "@absolutejs/dispatch-vonage") range("ttl", 1, 259200);
  if (
    pkg === "@absolutejs/dispatch-sinch" &&
    typeof call.literal("ttl") === "number" &&
    Number(call.literal("ttl")) < 3
  )
    errors.push("ttl must be at least 3 seconds");
  if (pkg === "@absolutejs/dispatch-whatsapp-cloud") {
    const id = call.literal("phoneNumberId"),
      version = call.literal("graphVersion");
    if (typeof id === "string" && !/^\d+$/.test(id))
      errors.push("Use a numeric phoneNumberId");
    if (typeof version === "string" && !/^v\d+\.\d+$/.test(version))
      errors.push("Use a graphVersion like v22.0");
  }
}

export function notificationHost(
  call: ImportedCall,
  loc: SourceLocation,
  production: boolean,
): Check {
  const persistent = call.name === "createPersistentNotificationsPack";
  const errors: string[] = [],
    pending: string[] = [],
    warnings: string[] = [];
  if (call.invalidOptions) errors.push("Supply an options object");
  const callback = (key: string, required: boolean) => {
    const state = call.callback?.(key);
    if (state === false || (required && state === absent))
      errors.push("Supply a function for " + key);
    if (state === unknown) pending.push(key);
  };
  callback("getActorId", persistent);
  const store = call.factory("store");
  if (persistent) {
    const table = call.literal("table"),
      prefs = call.literal("preferencesTable");
    for (const key of ["table", "preferencesTable"]) {
      const v = call.literal(key);
      if (v === unknown) pending.push(key);
      else if (typeof v !== "string" || !v.trim())
        errors.push("Supply a nonblank " + key);
    }
    if (typeof table === "string" && table === prefs)
      errors.push("Use distinct inbox and preferences tables");
    const kinds = call.stringList?.("kinds");
    if (kinds === unknown) pending.push("kinds");
    else if (kinds !== true) errors.push("Declare preference kinds");
    callback("canRead", true);
    if (call.literal("store") !== unknown || call.isArray?.("store"))
      errors.push("Supply a persistent notification store");
    else
      for (const key of [
        "list",
        "get",
        "markRead",
        "preferences",
        "savePreferences",
      ])
        callback("store." + key, true);
  } else {
    for (const key of ["canModerate", "now", "newId"]) callback(key, false);
    if (
      production &&
      !call.outsideProduction &&
      (store === absent ||
        (store !== unknown &&
          store.from === call.from &&
          store.name === "createInMemoryNotificationsStore"))
    )
      warnings.push(
        "The inbox is process-local. Use persistent storage across restarts and replicas",
      );
    if (
      call.literal("autoArchiveCron") !== absent &&
      call.literal("autoArchiveAfterDays") === absent
    )
      warnings.push("Set autoArchiveAfterDays to enable the cleanup schedule");
  }
  return {
    id: call.from + "/source/" + loc.id + "/inbox",
    package: call.from,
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
        : pending.length
          ? "skip"
          : "ok",
    detail:
      [
        ...errors,
        ...warnings,
        ...(pending.length
          ? ["Resolve dynamic values for " + pending.join(", ")]
          : []),
      ].join(". ") ||
      "Inbox wiring checked. Verify actor isolation and transactional preference updates in the host.",
  };
}
