import { record } from "./discover.js";
import { maxMembers } from "./workers.js";
import { workerReport } from "./workerEvidence.js";
import type { Check } from "./index.js";
type Result = Pick<Check, "status" | "detail">;
type Data = Record<string, unknown>;
const fail = (detail: string): Result => ({ status: "fail", detail });
const count = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

export function jobReport(d: Data): Result | undefined {
  const { state, attempts, earlierFailure } = d;
  if (d.protected !== undefined) {
    if (
      d.protected !== true ||
      !count(attempts) ||
      typeof d.durable !== "boolean" ||
      typeof d.expired !== "boolean" ||
      typeof d.receipt !== "boolean" ||
      (state === "done") !== d.receipt
    )
      return;
    if (d.requestState !== undefined || d.requestRevision !== undefined) {
      if (
        d.authority !== "agency" ||
        typeof d.verified !== "boolean" ||
        !count(d.requestRevision) ||
        d.requestRevision === 0 ||
        !["closed", "active", "expired", "revoked"].includes(
          String(d.requestState),
        ) ||
        typeof d.requestState !== "string"
      )
        return;
      if (d.requestState === "closed") {
        if (
          !d.durable ||
          d.expired ||
          d.verified ||
          !["done", "canceled"].includes(String(state))
        )
          return fail(
            "Conflicting closed request evidence. Inspect the approval history and original job.",
          );
        return {
          status: "warn",
          detail:
            "Reviewed closure erased request content. This historical outcome cannot verify current provider state.",
        };
      }
      if (d.requestState !== "active" && state !== "done")
        return fail(
          "Request expired or revoked. Stop writes, reconcile independently and review closure.",
        );
    }
    if (d.authority !== undefined || d.verified !== undefined) {
      if (
        d.authority !== "agency" ||
        typeof d.verified !== "boolean" ||
        (d.verified && state !== "done")
      )
        return;
      if (state === "done" && !d.verified)
        return fail(
          "Agency and the receiver could not confirm the same current evidence. Inspect both records without resubmitting the job.",
        );
    }
    if (!d.durable)
      return fail(
        "Synthetic job evidence cannot establish durable completion.",
      );
    if (d.expired)
      return fail(
        "Lease expired. Reap the claim and verify the original attempt before recovery.",
      );
    switch (state) {
      case "done":
        return {
          status: "ok",
          detail:
            d.authority === "agency"
              ? "Agency and the receiver confirmed the same job receipt."
              : "The selected protected job has a confirmed receipt.",
        };
      case "review":
        return fail(
          "Job held for review. Reconcile the exact provider receipt or prove no effect with stopped workers and fresh authorization.",
        );
      case "started":
      case "claimed":
        return attempts
          ? fail("Job is still in flight. Do not replay.")
          : undefined;
      case "pending":
        return fail("Job pending. Wait for verified completion.");
      case "canceled":
        return fail("Job canceled without confirmed completion.");
      default:
        return;
    }
  }
  if (!count(attempts) || typeof earlierFailure !== "boolean") return;
  switch (state) {
    case "done":
      return attempts || earlierFailure
        ? {
            status: "ok",
            detail:
              "The selected Queue job completed after a recorded failed attempt.",
          }
        : fail(
            "The selected job completed without evidence of a prior failure.",
          );
    case "dead":
      return fail("The selected job is dead-lettered. Check its retry policy.");
    case "canceled":
      return fail("The selected job was canceled.");
    case "claimed":
    case "pending":
      return fail(
        "The selected job is still " + state + ". Check again after the retry.",
      );
    case "unsupported":
      return fail("This store has no job lookup. Use a store with get().");
    case "missing":
      return fail("Job missing. Check retention and store selection.");
    case "mismatch":
    case "unavailable":
      return fail(
        "Could not verify the selected job. Check store availability and identity.",
      );
  }
}

export function fleetReport(
  pkg: string,
  kind: string,
  d: Data,
): Result | undefined {
  const { expected, members, observedAt } = d;
  const queue = pkg === "@absolutejs/queue";
  if (
    (queue
      ? kind !== "queue-worker"
      : pkg !== "@absolutejs/compute" || kind !== "compute-pool") ||
    !count(expected) ||
    !expected ||
    expected > maxMembers ||
    !count(observedAt) ||
    !Array.isArray(members) ||
    members.length > maxMembers
  )
    return;
  const identities = new Set<string>(),
    slots = new Set<number>();
  const issues: string[] = [],
    warnings: string[] = [];
  let serving = 0;
  const now = Date.now();
  for (const member of members) {
    if (!record(member)) return;
    const { slot, identity, report } = member;
    if (
      !count(slot) ||
      slot < 1 ||
      slot > expected ||
      typeof identity !== "string" ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
        identity,
      )
    )
      return;
    if (slots.has(slot) || identities.has(identity))
      return fail(
        "Duplicate fleet slot or worker identity. Capture each instance once.",
      );
    slots.add(slot);
    identities.add(identity);
    if (
      !record(report) ||
      report.package !== pkg ||
      report.kind !== kind ||
      report.contract !== 1 ||
      !count(report.observedAt)
    )
      return;
    const detail = workerReport(pkg, report);
    if (!detail) return;
    const prefix = "Slot " + slot + ". ";
    if (report.observedAt > observedAt || now - report.observedAt > 60000)
      issues.push(prefix + "Stale or future report.");
    else if (detail.status === "fail") issues.push(prefix + detail.detail);
    else if (
      queue &&
      (report.mode !== "automatic" ||
        report.draining ||
        !report.polls ||
        Number(report.oldestPollMs) >= Number(report.leaseMs))
    )
      issues.push(
        prefix +
          "Automatic polling unconfirmed. Check startup, store latency, drain and worker mode.",
      );
    else {
      serving++;
      if (detail.status === "warn") warnings.push(prefix + detail.detail);
    }
  }
  const missing = [];
  for (let slot = 1; slot <= expected; slot++)
    if (!slots.has(slot)) missing.push(slot);
  if (missing.length)
    issues.unshift("Missing slots " + missing.join(", ") + ".");
  const findings = [...issues, ...warnings];
  const summary =
    serving +
    "/" +
    expected +
    " available. " +
    issues.length +
    " blocking findings, " +
    warnings.length +
    " warnings.";
  return {
    status: issues.length ? "fail" : warnings.length ? "warn" : "ok",
    detail: [
      summary,
      ...findings.slice(0, 4),
      ...(findings.length > 4
        ? ["Review remaining members individually."]
        : []),
    ].join(" "),
  };
}
