import type { Check } from "./index.js";
import { absent, unknown, scanCalls } from "./source.js";
const pkg = "@absolutejs/queue";
const rag = "@absolutejs/rag";
const sync = "@absolutejs/sync/scheduled";
/** Additional opt-in cross-package static gate. Never execute application code. */
export function reviewSchedules(
  root: string,
  version: string,
  signal?: AbortSignal,
) {
  const checks: Check[] = [];
  let managed = 0;
  function record(id: string, label: string, ok: boolean, detail: string) {
    checks.push({
      id: pkg + "/strict-schedule/" + id,
      label,
      package: pkg,
      status: ok ? "ok" : "fail",
      detail,
    });
  }
  const scan = scanCalls(
    root,
    (code) => [pkg, rag, sync].some((s) => code.includes(s)),
    (call, loc) => {
      const { from, name } = call;
      if (call.method || call.outsideProduction) return;
      if (
        (from === pkg &&
          ["createWakeScheduler", "createSyntheticScheduleStore"].includes(
            name,
          )) ||
        (from === sync && name === "scheduled") ||
        (from === rag &&
          ["createRAGSourceSchedule", "createRAGSyncScheduler"].includes(name))
      ) {
        record(
          loc.id,
          name,
          false,
          "Replace local scheduling with Queue managed occurrences.",
        );
      } else if (
        from === rag &&
        name === "createManagedRAGTask" &&
        call.literal("handoff") !== absent
      ) {
        record(
          loc.id,
          name,
          false,
          "Use Queue enqueue and scheduler.processJob for separate Agency actions.",
        );
      } else if (from === pkg && name === "createManagedScheduler") {
        managed++;
        const store = call.factory("store");
        const field = (key: string) => call.argumentField?.(0, key).literal;
        const explicit = (key: string) => {
          const v = field(key);
          return (
            v !== absent &&
            v !== null &&
            v !== undefined &&
            v !== false &&
            v !== ""
          );
        };
        const synthetic = call.literal("synthetic");
        const verified =
          store !== unknown &&
          store !== absent &&
          store.from === pkg &&
          store.name === "createPostgresScheduleStore" &&
          (synthetic === absent || synthetic === false) &&
          field("agency.durable") === true &&
          [
            "tenant",
            "id",
            "configuration",
            "task",
            "agency.client",
            "agency.actor",
            "agency.executor",
            "agency.effects",
            "agency.tenant",
          ].every(explicit) &&
          ["authorize", "verifyReview"].every(
            (k) =>
              call.callback?.(k) === true || (k === "authorize" && isPolicy()),
          );
        function isPolicy() {
          const f = call.factory("authorize");
          return (
            f !== unknown &&
            f !== absent &&
            f.from === pkg &&
            f.name === "createSchedulePolicy"
          );
        }
        record(
          loc.id,
          name,
          verified,
          verified
            ? "Managed scheduler wiring found. Test permissions, receipts and crash recovery at runtime."
            : "Show a PostgreSQL schedule store, explicit durable Agency binding, task and live authorization and review callbacks. Dynamic wiring requires separate review.",
        );
      }
      return checks.length < 96;
    },
    signal,
  );
  if (
    !managed ||
    scan.truncated ||
    scan.skipped ||
    scan.configIssues ||
    scan.presetWarning ||
    signal?.aborted ||
    !Bun.semver.satisfies(version, ">=0.15.0")
  )
    record(
      "coverage",
      "Managed schedule coverage",
      false,
      "Require Queue 0.15 or newer, a complete production source scan and a visible managed scheduler.",
    );
  return checks;
}
