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
import type { Check } from "./index.js";

// Only read a small, explicitly selected snapshot. No commands, endpoints,
// arbitrary labels or error messages can be supplied by the report.
function snapshot(file: string): unknown {
  const before = lstatSync(file);
  if (!before.isFile() || before.size > 4096) return;
  const fd = openSync(
    file,
    constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0),
  );
  try {
    const data = Buffer.alloc(4097);
    const opened = fstatSync(fd);
    if (
      !opened.isFile() ||
      before.dev !== opened.dev ||
      before.ino !== opened.ino ||
      opened.size !== before.size
    )
      return;
    const bytes = readSync(fd, data);
    if (bytes !== before.size || bytes > 4096) return;
    return JSON.parse(data.toString("utf8", 0, bytes));
  } finally {
    closeSync(fd);
  }
}
const outcomes = new Set([
  "complete",
  "timeout",
  "disconnected",
  "publish-failed",
  "aborted",
  "overflow",
]);
export function evidence(entry: Entry, root: string, file: string): Check {
  const pkg = entry.info.name;
  const check = (status: Check["status"], detail: string): Check => ({
    id: pkg + "/evidence/roundtrip",
    package: pkg,
    label: "Replica round trip",
    status,
    detail,
  });
  const invalid = () =>
    check(
      "fail",
      "Supply a valid local round-trip report for the selected package.",
    );
  const meta = entry.metadata.absolutejs,
    w = record(meta) && meta.doctorWiring;
  if (!record(w) || w.contract !== 1 || w.evidence !== "replica-roundtrip")
    return check("fail", "This package does not declare replica reports.");
  let data: unknown;
  try {
    data = snapshot(resolve(root, file));
  } catch {
    return invalid();
  }
  if (
    !record(data) ||
    data.package !== pkg ||
    data.kind !== w.evidence ||
    data.contract !== 1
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
  if (
    typeof observedAt !== "number" ||
    !Number.isSafeInteger(observedAt) ||
    typeof outcome !== "string" ||
    !outcomes.has(outcome)
  )
    return invalid();
  const count = (n: unknown): n is number =>
    typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 256;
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
  const age = Date.now() - observedAt;
  if (age < 0 || age > 60000)
    return check(
      "fail",
      "Report expired or dated in the future. Check clocks and rerun the probe within one minute.",
    );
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
