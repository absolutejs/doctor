import { counts } from "./reportCounts.js";
import type { Check } from "./index.js";

type Report = Record<string, unknown>;
// Report all simultaneous conditions. Historical counts alone cannot show
// that the current worker is down, or that a particular job was recovered.
export function workerReport(
  pkg: string,
  d: Report,
): Pick<Check, "status" | "detail"> | undefined {
  if (
    !counts(d, "active", "capacity", "oldestActiveMs") ||
    d.active > d.capacity ||
    (!d.active && d.oldestActiveMs)
  )
    return;
  const failures: string[] = [],
    warnings: string[] = [],
    facts = [d.active + "/" + d.capacity + " active."];
  if (pkg === "@absolutejs/queue" && d.kind === "queue-worker") {
    if (
      !counts(
        d,
        "handlers",
        "leaseMs",
        "oldestPollMs",
        "pendingPolls",
        "tickErrors",
        "lostClaims",
        "completed",
        "polls",
        "retried",
        "deadLettered",
        "reaped",
      ) ||
      !d.leaseMs ||
      typeof d.draining !== "boolean" ||
      typeof d.lastTickFailed !== "boolean" ||
      (d.lastTickFailed && !d.tickErrors) ||
      d.pendingPolls + d.tickErrors > d.polls ||
      (!d.pendingPolls && d.oldestPollMs) ||
      (!d.polls &&
        (d.completed ||
          d.active ||
          d.lostClaims ||
          d.retried ||
          d.deadLettered ||
          d.reaped)) ||
      (!d.lastTickFailed && d.tickErrors && d.tickErrors === d.polls) ||
      (d.mode !== "automatic" &&
        d.mode !== "manual" &&
        d.mode !== "disabled" &&
        d.mode !== "stopped")
    )
      return;
    if (d.execution !== undefined || d.uncertain !== undefined) {
      if (d.execution === "protected" || d.execution === "synthetic") {
        if (!counts(d, "uncertain") || (!d.polls && d.uncertain)) return;
        if (d.execution === "synthetic")
          failures.push("Synthetic storage cannot protect live jobs.");
        if (d.uncertain)
          warnings.push(
            d.uncertain +
              " interrupted attempts since startup. Inspect the journal and check individual recovery reports.",
          );
        facts.push("Protected dispatch.");
      } else if (
        (d.execution === "read-only" ||
          d.execution === "durable-idempotency") &&
        d.uncertain === undefined
      ) {
        warnings.push(
          "Explicit retry safety. Verify the entire registry and receiver retention before enabling retries.",
        );
      } else return;
    }
    facts.push(
      d.mode +
        " mode. " +
        d.polls +
        " polls, " +
        d.completed +
        " completed, " +
        d.retried +
        " retried.",
    );
    if (d.mode === "disabled") {
      if (d.polls || d.active || d.draining) return;
      facts.push("Producer only. Check the separate worker.");
    } else {
      if (d.mode === "stopped")
        failures.push("Worker stopped. Start it to resume polling.");
      if (!d.capacity || !d.handlers)
        failures.push(
          "No processing capacity. Check concurrency and registered handlers.",
        );
      if (d.draining) warnings.push("Draining. Resume to claim new jobs.");
      if (d.lastTickFailed)
        failures.push(
          "Last tick failed. Check the store and worker error hook.",
        );
      else if (d.tickErrors)
        facts.push("A tick succeeded after earlier errors.");
      if (d.oldestPollMs >= d.leaseMs)
        warnings.push(
          "Store read reached the lease window. Check store latency.",
        );
      if (d.oldestActiveMs >= d.leaseMs)
        warnings.push(
          "Active work reached the lease window. Check handler duration and fencing.",
        );
      if (d.active && d.active === d.capacity)
        warnings.push(
          "All worker slots occupied. Check backlog before scaling.",
        );
      if (d.reaped || d.lostClaims || d.deadLettered)
        warnings.push(
          "Lifetime totals include " +
            d.reaped +
            " reaped, " +
            d.lostClaims +
            " lost claims and " +
            d.deadLettered +
            " dead letters. Review retries and lease settings.",
        );
    }
  } else if (pkg === "@absolutejs/compute" && d.kind === "compute-pool") {
    if (
      !counts(
        d,
        "workers",
        "pending",
        "oldestPendingMs",
        "retiring",
        "ready",
        "stallMs",
        "backgroundPending",
        "backgroundLimit",
        "overloads",
        "denied",
      ) ||
      !d.stallMs ||
      d.workers > d.capacity ||
      d.ready + d.retiring > d.workers ||
      d.active > d.ready + d.retiring ||
      d.backgroundPending > d.pending ||
      d.backgroundLimit > d.capacity ||
      (!d.pending && d.oldestPendingMs) ||
      typeof d.closed !== "boolean" ||
      typeof d.reservationBlocked !== "boolean" ||
      (d.reservationBlocked &&
        (!d.backgroundPending || d.active + d.retiring >= d.capacity)) ||
      typeof d.recovered !== "boolean" ||
      (!d.lastIncident && d.recovered) ||
      (d.lastIncident !== null &&
        d.lastIncident !== "EXIT" &&
        d.lastIncident !== "STARTUP" &&
        d.lastIncident !== "TIMEOUT")
    )
      return;
    facts.push(
      d.ready +
        " ready, " +
        d.retiring +
        " retiring, " +
        d.pending +
        " pending.",
    );
    if (d.closed) failures.push("Pool closed. Check pool lifetime.");
    else if (!d.capacity)
      failures.push("No worker capacity. Check CPU and memory budgets.");
    else if (!d.workers && !d.pending)
      facts.push("Idle workers start on demand.");
    if (d.reservationBlocked)
      facts.push("Foreground reservation is holding background work.");
    if (d.pending && d.active === d.capacity)
      warnings.push(
        "All slots occupied with work waiting. Check concurrency and admission limits.",
      );
    if (Math.max(d.oldestActiveMs, d.oldestPendingMs) >= d.stallMs)
      warnings.push(
        "Age threshold reached. Oldest active " +
          d.oldestActiveMs +
          " ms, waiting " +
          d.oldestPendingMs +
          " ms. Check deadlines and startup.",
      );
    if (d.lastIncident) {
      if (d.recovered)
        facts.push("A task completed after " + d.lastIncident + ".");
      else
        (d.lastIncident === "TIMEOUT" ? warnings : failures).push(
          d.lastIncident +
            " without a subsequent completion. Check worker startup and task deadlines.",
        );
    }
    if (d.overloads || d.denied)
      facts.push(
        "Lifetime refusals include " +
          d.overloads +
          " overloads and " +
          d.denied +
          " capacity denials.",
      );
  } else return;
  return {
    status: failures.length ? "fail" : warnings.length ? "warn" : "ok",
    detail: [...failures, ...warnings, ...facts].join(" "),
  };
}
