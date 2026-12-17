import { counts } from "./reportCounts.js";
import type { Check } from "./index.js";
type Result = Pick<Check, "status" | "detail">;
const fail = (detail: string): Result => ({ status: "fail", detail });
const errors = new Map([
  [
    "unavailable",
    "Check the model route, capacity support, credentials and limits service.",
  ],
  ["unsupported", "Review the input modalities supported on this route."],
  [
    "capacity",
    "Reduce the input or reserved output, or choose a larger context window.",
  ],
  ["cancelled", "Preflight was cancelled. Repeat with an active request."],
  ["timeout", "Check capacity service latency and the preflight deadline."],
  [
    "rejected",
    "The provider rejected preflight. Check access, model and request options.",
  ],
]);
export function aiReport(data: Record<string, unknown>): Result | undefined {
  const { phase, outcome } = data;
  if (typeof outcome !== "string") return;
  if (phase === "stream") {
    if (
      !counts(data, "attempts", "durationMs") ||
      "checked" in data ||
      "routes" in data
    )
      return;
    const { attempts, durationMs } = data;
    if (outcome === "cancelled")
      return fail("Stream cancelled. Check the request lifetime.");
    if (outcome === "failed")
      return fail(
        "Stream failed. Inspect provider availability and fallback policy.",
      );
    if (!attempts) return;
    if (outcome === "rejected")
      return fail(
        "Stream rejected. Check credentials, model access and request support.",
      );
    if (outcome === "incomplete")
      return fail(
        "Stream ended before full consumption. Check the terminal chunk and consumer.",
      );
    if (outcome !== "completed") return;
    const timing = "Stream completed in " + durationMs + " ms.";
    return attempts === 1
      ? { status: "ok", detail: timing }
      : {
          status: "warn",
          detail:
            timing +
            " Fallback needed after " +
            (attempts - 1) +
            " failed attempts. Review earlier routes.",
        };
  }
  if (
    phase !== "preflight" ||
    !counts(data, "routes", "checked") ||
    "attempts" in data ||
    "durationMs" in data
  )
    return;
  const { routes, checked } = data;
  if (routes > 16 || checked > routes) return;
  if (!routes) {
    if (outcome === "invalid")
      return fail(
        "Check the model, provider, deadline and fallback list. Use up to 16 distinct routes.",
      );
    if (outcome === "tools")
      return fail(
        "Review tool names, object schemas, required fields, strict preparation and tool choice.",
      );
    if (outcome === "cancelled")
      return fail("Preflight cancelled before checking routes.");
    return;
  }
  if (checked === routes) {
    if (outcome === "ready")
      return {
        status: "ok",
        detail:
          "Input and reserved output fit all " +
          routes +
          " checked routes. Generation was not tested.",
      };
    if (outcome === "partial")
      return {
        status: "warn",
        detail:
          "Caller input fits. Hosted tools or results can consume additional context.",
      };
    return;
  }
  const error = errors.get(outcome);
  if (error)
    return fail("Route " + (checked + 1) + " of " + routes + ". " + error);
}
