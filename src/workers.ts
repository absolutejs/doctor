// Importable by applications without loading the CLI, AST scanner or provider runner.
import { randomUUID } from "node:crypto";
type Package = "@absolutejs/queue" | "@absolutejs/compute";
type Snapshot = {
  package: Package;
  kind: "queue-worker" | "compute-pool";
  observedAt: number;
  contract: 1;
};
const identities = new WeakMap<object, string>();
export const maxMembers = 128;
function validSlot(n: number) {
  return Number.isInteger(n) && n >= 1 && n <= maxMembers;
}

/** Assign the same one-based deployment slot at each capture. */
export function workerMember<T extends Snapshot>(
  slot: number,
  worker: { diagnostics: () => T },
) {
  if (!validSlot(slot)) throw new RangeError("Invalid worker slot");
  const identity = identities.get(worker) ?? randomUUID();
  identities.set(worker, identity);
  return { slot, identity, report: worker.diagnostics() };
}

/** Use the deployment's desired size, independent of responders. */
export function workerFleet(
  pkg: Package,
  expected: number,
  members: readonly ReturnType<typeof workerMember>[],
) {
  if (!validSlot(expected) || members.length > maxMembers)
    throw new RangeError("Invalid fleet size");
  return {
    package: pkg,
    contract: 1,
    kind: "worker-fleet",
    observedAt: Date.now(),
    expected,
    members,
  } as const;
}

type State = "pending" | "claimed" | "done" | "dead" | "canceled";
type Job = { id: string; createdAt: number; status: State; attempts: number };
type Outcome = State | "unsupported" | "missing" | "unavailable" | "mismatch";

/** One read per call. Keep the reader across manual retries which can reset attempts. */
export function trackJobRecovery<Id extends string>(
  store: { get?: (id: Id) => Promise<Job | undefined> },
  id: Id,
) {
  let created: number | undefined;
  let observedFailure = false;
  let busy = false;
  return async () => {
    const observedAt = Date.now();
    const result = (state: Outcome, attempts = 0, earlierFailure = false) =>
      ({
        package: "@absolutejs/queue",
        contract: 1,
        kind: "job-recovery",
        observedAt,
        state,
        attempts,
        earlierFailure,
      }) as const;
    if (!store.get) return result("unsupported");
    if (busy) return result("unavailable");
    busy = true;
    try {
      const job = await store.get(id);
      if (!job) return result("missing");
      if (
        job.id !== id ||
        !Number.isSafeInteger(job.createdAt) ||
        (created !== undefined && job.createdAt !== created) ||
        !Number.isSafeInteger(job.attempts) ||
        job.attempts < 0 ||
        !["pending", "claimed", "done", "dead", "canceled"].includes(job.status)
      )
        return result("mismatch");
      created = job.createdAt;
      const report = result(job.status, job.attempts, observedFailure);
      if (job.status !== "done" && job.attempts > 0) observedFailure = true;
      return report;
    } catch {
      return result("unavailable");
    } finally {
      busy = false;
    }
  };
}
