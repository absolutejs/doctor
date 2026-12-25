import { controlReport, suitePackage } from "./control.js";
import { exchangeReport, conformance } from "./exchange.js";
import { agentReport } from "./agent.js";
import { deploymentReport, protectionReport } from "./deploy.js";
import { dispatchReport } from "./dispatch.js";
import { voiceReport } from "./voice.js";
import { aiReport } from "./aiEvidence.js";
import {
  openSync,
  closeSync,
  lstatSync,
  readSync,
  fstatSync,
  constants,
} from "node:fs";
import { resolve } from "node:path";
import { record, type Entry } from "./discover.js";
import { fleetReport, jobReport } from "./fleet.js";
import { workerReport } from "./workerEvidence.js";
import {
  paymentReview,
  paymentSpec,
  paymentResult,
} from "./paymentEvidence.js";
import type { Check } from "./index.js";

// Only read a small, explicitly selected snapshot. No commands, endpoints,
// arbitrary labels or error messages can be supplied by the report.
function snapshot(file: string, worker: boolean): unknown {
  const limit = worker ? 131072 : 4096;
  const before = lstatSync(file);
  if (!before.isFile() || before.size > limit) return;
  const fd = openSync(
    file,
    constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0),
  );
  try {
    const data = Buffer.alloc(before.size + 1);
    const opened = fstatSync(fd);
    if (
      !opened.isFile() ||
      before.dev !== opened.dev ||
      before.ino !== opened.ino ||
      opened.size !== before.size
    )
      return;
    const bytes = readSync(fd, data);
    if (bytes !== before.size || bytes > limit) return;
    const report: unknown = JSON.parse(data.toString("utf8", 0, bytes));
    if (bytes > 4096 && (!record(report) || report.kind !== "worker-fleet"))
      return;
    return report;
  } finally {
    closeSync(fd);
  }
}
const deliveryOutcomes = new Set([
  "subscribe",
  "preflight",
  "cleanup",
  "write",
  "read",
  "delivery",
  "complete",
  "aborted",
  "timeout",
]);
const outcomes = new Set([
  "complete",
  "timeout",
  "disconnected",
  "publish-failed",
  "aborted",
  "overflow",
]);
export function evidence(
  entry: Entry,
  root: string,
  file: string,
  production = process.env.NODE_ENV === "production",
): Check {
  const pkg = entry.info.name;
  const meta = entry.metadata.absolutejs,
    w = record(meta) && meta.doctorWiring;
  const kind = record(w) && w.evidence;
  const stock =
    pkg === "@absolutejs/stock-images" && kind === "stock-readiness";
  const artifact =
    pkg === "@absolutejs/artifacts" && kind === "artifact-readiness";
  const managedArtifacts = artifact && !entry.info.version.startsWith("0.8.");
  const protection =
    pkg === "@absolutejs/recovery" && kind === "recovery-readiness";
  const deployment =
    pkg === "@absolutejs/deploy" && kind === "deployment-readiness";
  const dispatch =
    pkg === "@absolutejs/dispatch" && kind === "dispatch-readiness";
  const voice = pkg === "@absolutejs/voice" && kind === "voice-readiness";
  const control = pkg === suitePackage && kind === "agent-conformance";
  const exchange = pkg === conformance && kind === "exchange-conformance";
  const agent = pkg === "@absolutejs/agent" && kind === "agent-readiness";
  const ai = pkg === "@absolutejs/ai" && kind === "ai-readiness";
  const checkout =
    pkg === "@absolutejs/commerce" && kind === "checkout-reconciliation";
  const payment = paymentSpec(pkg, kind);
  const worker = kind === "queue-worker" || kind === "compute-pool";
  let renewal = false,
    memberships = false,
    disputes = false,
    returns = false,
    loyalty = false,
    giftCards = false,
    fulfillment = false,
    delivery = false,
    cutover = false,
    workerFleet = false,
    fleet = false,
    recovery = false;
  let extra:
    | "stripe-wallet-reconciliation"
    | "wallet-funding-policy"
    | undefined;
  const description = (): [string, string] => {
    if (stock) return ["stock-readiness", "Protected stock placements"];
    if (artifact) return ["artifact-readiness", "Protected artifact catalog"];
    if (cutover) return ["recovery-cutover", "Recovery return to service"];
    if (workerFleet) return ["recovery-fleet", "Recovery worker rollout"];
    if (protection)
      return ["recovery-readiness", "Backup and restore verification"];
    if (deployment) return ["deployment-readiness", "Deployment readiness"];
    if (dispatch)
      return ["dispatch-readiness", "Dispatch readiness and push delivery"];
    if (voice) return ["voice-readiness", "Voice production readiness"];
    if (control) return ["agent-conformance", "Agent conformance suites"];
    if (exchange) return ["exchange-conformance", "Agent Exchange conformance"];
    if (agent) return ["agent-readiness", "Production agent capabilities"];
    if (ai) return ["ai-readiness", "AI request and stream"];
    if (extra)
      return [
        extra,
        extra === "wallet-funding-policy"
          ? "Wallet funding policy"
          : "Stripe wallet reconciliation",
      ];
    if (renewal) return ["renewal-worker", "Membership renewal worker"];
    if (memberships)
      return ["membership-reconciliation", "Membership reconciliation"];
    if (disputes) return ["dispute-reconciliation", "Dispute reconciliation"];
    if (returns) return ["return-reconciliation", "Return and exchange review"];
    if (loyalty) return ["loyalty-reconciliation", "Loyalty reconciliation"];
    if (giftCards)
      return ["gift-card-reconciliation", "Gift card reconciliation"];
    if (fulfillment)
      return ["fulfillment-reconciliation", "Fulfillment reconciliation"];
    if (checkout) return ["checkout-reconciliation", "Checkout reconciliation"];
    if (payment) return [payment.kind, payment.label];
    if (fleet) return ["worker-fleet", "Worker fleet"];
    if (recovery) return ["job-recovery", "Queue job recovery"];
    if (worker)
      return [kind, kind === "queue-worker" ? "Queue worker" : "Compute pool"];
    if (delivery) return ["delivery", "Committed client delivery"];
    return ["roundtrip", "Replica round trip"];
  };
  const check = (status: Check["status"], detail: string): Check => {
    const [suffix, label] = description();
    return {
      id: pkg + "/evidence/" + suffix,
      package: pkg,
      label,
      status,
      detail,
    };
  };
  const invalid = () =>
    check("fail", "Supply a valid local report for the selected package.");
  if (
    !record(w) ||
    w.contract !== 1 ||
    (!stock &&
      !artifact &&
      !protection &&
      !deployment &&
      !dispatch &&
      !voice &&
      !control &&
      !exchange &&
      !agent &&
      !ai &&
      !worker &&
      !checkout &&
      !payment &&
      kind !== "replica-roundtrip")
  )
    return check("fail", "This package does not declare supported reports.");
  let data: unknown;
  try {
    data = snapshot(resolve(root, file), worker);
  } catch {
    return invalid();
  }
  if (record(data)) {
    if (
      payment?.kind === "stripe-wallet-webhook" &&
      data.kind === "stripe-wallet-reconciliation" &&
      w.reconciliationEvidence === data.kind
    )
      extra = data.kind;
    if (
      payment?.kind === "wallet-funding" &&
      data.kind === "wallet-funding-policy" &&
      w.policyEvidence === data.kind
    )
      extra = data.kind;
  }
  renewal =
    checkout &&
    record(data) &&
    data.kind === "renewal-worker" &&
    w.renewalEvidence === data.kind;
  memberships =
    checkout &&
    record(data) &&
    data.kind === "membership-reconciliation" &&
    w.membershipEvidence === data.kind;
  disputes =
    checkout &&
    record(data) &&
    data.kind === "dispute-reconciliation" &&
    w.disputeEvidence === data.kind;
  returns =
    checkout &&
    record(data) &&
    data.kind === "return-reconciliation" &&
    w.returnEvidence === data.kind;
  loyalty =
    checkout &&
    record(data) &&
    data.kind === "loyalty-reconciliation" &&
    w.loyaltyEvidence === data.kind;
  giftCards =
    checkout &&
    record(data) &&
    data.kind === "gift-card-reconciliation" &&
    w.giftCardEvidence === data.kind;
  fulfillment =
    checkout &&
    record(data) &&
    data.kind === "fulfillment-reconciliation" &&
    w.fulfillmentEvidence === data.kind;
  cutover = protection && record(data) && data.kind === "recovery-cutover";
  workerFleet = protection && record(data) && data.kind === "recovery-fleet";
  fleet = worker && record(data) && data.kind === "worker-fleet";
  recovery =
    pkg === "@absolutejs/queue" &&
    kind === "queue-worker" &&
    record(data) &&
    data.kind === "job-recovery";
  delivery =
    kind === "replica-roundtrip" &&
    record(data) &&
    data.kind === "committed-delivery" &&
    w.deliveryEvidence === "committed-delivery";
  if (
    !record(data) ||
    data.package !== pkg ||
    (!renewal &&
      !memberships &&
      !disputes &&
      !returns &&
      !loyalty &&
      !giftCards &&
      !fulfillment &&
      !extra &&
      !delivery &&
      !cutover &&
      !workerFleet &&
      !fleet &&
      !recovery &&
      data.kind !== w.evidence) ||
    data.contract !==
      (managedArtifacts || (protection && !cutover && !workerFleet) ? 2 : 1)
  )
    return invalid();
  const {
    observedAt,
    outcome,
    expected,
    received,
    unexpected,
    duplicates,
    remoteRuntimes,
  } = data;
  if (typeof observedAt !== "number" || !Number.isSafeInteger(observedAt))
    return invalid();
  const count = (n: unknown): n is number =>
    typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 256;
  const age = Date.now() - observedAt;
  if (age < 0 || age > 60000)
    return check(
      "fail",
      "Report expired or dated in the future. Check clocks and rerun the probe within one minute.",
    );
  if (stock) {
    if (
      Object.keys(data).length !== 8 ||
      typeof data.scope !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.scope) ||
      data.protected !== true ||
      data.pending !== 0 ||
      data.quarantine !== 0
    )
      return check(
        "fail",
        "Verify protected stock storage and review pending or quarantined placements.",
      );
    return check(
      "ok",
      "Project reports protected storage and no unresolved placements.",
    );
  }
  if (artifact) {
    if (
      Object.keys(data).length !== (managedArtifacts ? 9 : 8) ||
      (managedArtifacts && data.agency !== true) ||
      typeof data.scope !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.scope) ||
      data.protected !== true ||
      data.pending !== 0 ||
      data.cleanup !== 0
    )
      return check(
        "fail",
        "Verify protected workspace status and reconcile all outstanding operations and pin releases.",
      );
    return check(
      "ok",
      "Workspace reports protected state and no outstanding operations or releases.",
    );
  }
  if (cutover) {
    const {
      operation,
      scope,
      comparison,
      incident,
      backupAt,
      restoredAt,
      recoveryMs,
      backupAgeMs,
      revision,
      direction,
    } = data;
    const positive = (x: unknown): x is number =>
      typeof x === "number" && Number.isSafeInteger(x) && x > 0;
    if (
      Object.keys(data).length !== 15 ||
      ![scope, operation, comparison].every(
        (x) => typeof x === "string" && /^[0-9a-f]{64}$/.test(x),
      ) ||
      !positive(revision) ||
      !positive(backupAt) ||
      !positive(incident) ||
      !positive(restoredAt) ||
      backupAt > incident ||
      incident > restoredAt ||
      restoredAt > observedAt ||
      restoredAt - incident !== recoveryMs ||
      incident - backupAt !== backupAgeMs ||
      data.singleWriter !== true ||
      (direction !== "forward" && direction !== "rollback")
    )
      return check(
        "fail",
        "Confirm the cutover revision, reconciled inventory, single writer and recovery times.",
      );
    return check(
      "ok",
      "Verified report for " +
        direction +
        " recovery in " +
        recoveryMs +
        " ms. Backup age at incident was " +
        backupAgeMs +
        " ms.",
    );
  }
  if (workerFleet) {
    const { workers, confirmedAt } = data;
    if (
      Object.keys(data).length !== 11 ||
      !record(workers) ||
      Object.keys(workers).sort().join(",") !== "backup,reconcile,restore" ||
      new Set(Object.values(workers)).size !== 3 ||
      !Object.values(workers).every(
        (x) => typeof x === "string" && /^i-[a-f0-9]{17}$/.test(x),
      ) ||
      ![data.fleet, data.challenge].every(
        (x) => typeof x === "string" && /^[a-f0-9]{64}$/.test(x),
      ) ||
      typeof confirmedAt !== "number" ||
      !Number.isSafeInteger(confirmedAt) ||
      confirmedAt > observedAt ||
      Date.now() - confirmedAt > 1800000 ||
      data.private !== true ||
      data.encrypted !== true ||
      data.isolatedRestore !== true
    )
      return check(
        "fail",
        "Verify private recovery workers, isolated restore and independent alarm confirmation.",
      );
    return check(
      "ok",
      "Fleet report records three private encrypted workers and a confirmed alarm. Check backup health separately.",
    );
  }
  if (protection)
    return protectionReport(data)
      ? check(
          "ok",
          "Current daily restore, retention, weekly exercise and offline key review.",
        )
      : check(
          "fail",
          "Check the latest full restore, version retention, weekly exercise and offline key review.",
        );
  if (renewal) {
    const { stalled, incomplete, reviews, windows, expired, overdue } = data;
    const valid = (v: unknown): v is number =>
      typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
    if (
      Object.keys(data).length !== 10 ||
      typeof stalled !== "boolean" ||
      typeof incomplete !== "boolean" ||
      !valid(reviews) ||
      !valid(windows) ||
      !valid(expired) ||
      !valid(overdue) ||
      expired > windows
    )
      return invalid();
    const issues = [
      expired && "Restore expired Stripe holds immediately.",
      stalled &&
        "Worker stalled or missing. Check scheduler and lease recovery.",
      incomplete && "No complete sweep in ten minutes.",
      overdue && "Review overdue renewal invoices privately.",
      reviews && "Inspect blocked renewals and pending changes.",
    ].filter(Boolean);
    if (issues.length) return check("fail", issues.join(" "));
    if (windows)
      return check("warn", "An upgrade window is active. Verify restoration.");
    return check(
      "ok",
      "Recent renewal sweep with no overdue invoices or open windows.",
    );
  }
  if (memberships || disputes || giftCards || loyalty || returns) {
    const { matched, conflicts, complete } = data;
    if (
      Object.keys(data).length !== 7 ||
      typeof complete !== "boolean" ||
      !count(matched) ||
      !count(conflicts) ||
      matched + conflicts > 50
    )
      return invalid();
    if (conflicts)
      return check(
        "fail",
        memberships
          ? "Review membership provider differences and pending credit delivery privately."
          : disputes
            ? "Review open disputes, evidence deadlines and unconfirmed losses privately."
            : returns
              ? "Review unassigned claims, stale approvals or incomplete exchanges privately."
              : loyalty
                ? "Review loyalty journal differences and outstanding refund shortfalls privately."
                : "Gift card balances or holds disagree with the ledger. Pause spending and review private findings.",
      );
    if (!complete || !matched)
      return check(
        "warn",
        memberships
          ? "Empty or partial membership audit. Review all pages."
          : disputes
            ? "Empty or partial dispute audit. Review all pages."
            : returns
              ? "Empty or partial return audit. Review all pages."
              : loyalty
                ? "Empty or partial loyalty audit. Review all pages."
                : "Empty or partial gift card audit. Review all pages.",
      );
    return check(
      "ok",
      memberships
        ? "Reported memberships match provider state with no pending credit delivery."
        : disputes
          ? "Reported disputes have no outstanding review findings."
          : returns
            ? "Reported merchandise cases passed the return and exchange review."
            : loyalty
              ? "Reported loyalty balances agree with the journal and have no pending shortfalls."
              : "Reported gift card balances agree with the ledger and holds.",
    );
  }
  if (checkout) {
    const counts = data.counts;
    if (
      Object.keys(data).length !== 6 ||
      typeof data.complete !== "boolean" ||
      !record(counts) ||
      Array.isArray(counts)
    )
      return invalid();
    const allowed = fulfillment
      ? [
          "matched",
          "pending",
          "failed",
          "stalled",
          "retryable",
          "recoverable",
          "conflict",
          "unavailable",
        ]
      : [
          "matched",
          "pending",
          "failed",
          "stalled",
          "missing_order",
          "unpaid_order",
          "missing_job",
          "gift_card_review",
          "inventory_review",
          "discount_review",
          "duplicate_risk",
          "reversed",
          "conflict",
          "unavailable",
        ];
    let total = 0;
    for (const [key, value] of Object.entries(counts)) {
      if (!allowed.includes(key) || !count(value) || value === 0)
        return invalid();
      total += value;
    }
    if (total > 50) return invalid();
    const issues = allowed
      .slice(fulfillment ? 2 : 3)
      .filter((key) => Object.hasOwn(counts, key));
    if (issues.includes("gift_card_review"))
      return check(
        "fail",
        "Verify the original card balance and payment before recovery with expectedGiftCardOrderId, or refund. Review all findings (" +
          issues.join(", ") +
          ").",
      );
    if (issues.includes("discount_review"))
      return check(
        "fail",
        "Paid orders await discount review. Verify the original campaign, payment and available uses before recovery with expectedDiscountOrderId, or refund. Review all findings (" +
          issues.join(", ") +
          ").",
      );
    if (issues.includes("inventory_review"))
      return check(
        "fail",
        "Paid orders await inventory review. Verify payment and restock before explicit recovery with expectedInventoryOrderId, or refund. Review all findings (" +
          issues.join(", ") +
          ").",
      );
    if (issues.length)
      return check(
        "fail",
        (fulfillment
          ? "Review supplier status and retained references ("
          : "Review checkout findings before fulfillment (") +
          issues.join(", ") +
          "). Recovery is never run by Doctor.",
      );
    if (!total || !data.complete)
      return check(
        "warn",
        fulfillment
          ? "Empty or partial fulfillment audit. Review every page."
          : "Empty or partial checkout audit. Review each page before relying on coverage.",
      );
    if (counts.pending || counts.failed)
      return check(
        "warn",
        fulfillment
          ? "Pending fulfillment jobs require follow-up."
          : "Pending or failed checkouts require follow-up. Verify provider status before retrying.",
      );
    return check(
      "ok",
      fulfillment
        ? "Reported supplier order identities and fulfillment states matched."
        : "Reported orders matched payment and fulfillment records for the selected installation.",
    );
  }
  if (agent || exchange || control) {
    const result = control
      ? controlReport(data)
      : exchange
        ? exchangeReport(data)
        : agentReport(data);
    return result ? check(result.status, result.detail) : invalid();
  }
  if (deployment) {
    const result = deploymentReport(data);
    return result ? check(result.status, result.detail) : invalid();
  }
  if (dispatch || voice || ai) {
    const result = dispatch
      ? dispatchReport(data)
      : voice
        ? voiceReport(data)
        : aiReport(data);
    return result ? check(result.status, result.detail) : invalid();
  }
  // Payment snapshots contain no raw payloads, identifiers or extra claims.
  if (
    payment &&
    Object.keys(data).length !==
      (extra === "stripe-wallet-reconciliation" ? 7 : 5)
  )
    return invalid();
  if (extra) {
    const result = paymentReview(extra, data, production);
    return result ? check(result.status, result.detail) : invalid();
  }
  if (payment) {
    const result = paymentResult(payment, outcome);
    return result ? check(result.status, result.detail) : invalid();
  }
  if (worker) {
    const result = fleet
      ? fleetReport(pkg, kind, data)
      : recovery
        ? jobReport(data)
        : workerReport(pkg, data);
    return result ? check(result.status, result.detail) : invalid();
  }
  if (
    typeof outcome !== "string" ||
    !(delivery ? deliveryOutcomes : outcomes).has(outcome)
  )
    return invalid();
  if (delivery) {
    const { ready, delivered, committed, cleanup } = data;
    if (
      !count(expected) ||
      expected < 1 ||
      expected > 32 ||
      !count(ready) ||
      ready > expected ||
      !count(delivered) ||
      delivered > ready ||
      typeof committed !== "boolean" ||
      (cleanup !== "verified" &&
        cleanup !== "unverified" &&
        cleanup !== "unnecessary")
    )
      return invalid();
    const ok =
      outcome === "complete" &&
      committed &&
      delivered === expected &&
      cleanup === "verified";
    const detail =
      "Operator snapshot (" +
      outcome +
      "). " +
      ready +
      "/" +
      expected +
      " clients ready. " +
      delivered +
      " received the row. Commit visibility " +
      (committed ? "confirmed" : "unconfirmed") +
      ". Cleanup " +
      cleanup +
      ".";
    return check(
      ok ? "ok" : "fail",
      detail +
        (cleanup === "unverified" ? " Check for residual probe rows." : ""),
    );
  }
  if (
    !count(expected) ||
    expected < 1 ||
    !count(received) ||
    received > expected ||
    !count(unexpected) ||
    !count(duplicates) ||
    !count(remoteRuntimes) ||
    remoteRuntimes > received ||
    received + unexpected + duplicates > 256
  )
    return invalid();
  const detail =
    "Operator snapshot (" +
    outcome +
    "). " +
    received +
    "/" +
    expected +
    " expected peers replied across " +
    remoteRuntimes +
    " remote runtimes. " +
    unexpected +
    " unexpected, " +
    duplicates +
    " duplicate identities.";
  if (
    outcome !== "complete" ||
    received !== expected ||
    unexpected ||
    duplicates
  )
    return check(
      "fail",
      detail + " Check membership, responder opt-in and transport delivery.",
    );
  if (remoteRuntimes !== received)
    return check(
      "warn",
      detail + " Some peers share a runtime. Verify replica placement.",
    );
  return check("ok", detail);
}
