import type { factoryReview } from "./factoryReview.js";
import { absent, unknown, type ImportedCall } from "./source.js";
type Review = ReturnType<typeof factoryReview>;
export function context(call: ImportedCall, review: Review) {
  const { get, errors, pending, text, object, callback, prod, warnings } =
    review;
  function optionalText(key: string) {
    if (get(key) !== absent) text(key);
  }
  function methods(key: string, ...names: string[]) {
    if (object(key)) for (const name of names) callback(key + "." + name);
  }
  function range(key: string, max: number, min = 1) {
    const v = get(key);
    if (typeof v === "number" && (v > max || v < min))
      errors.add("Set " + key + " between " + min + " and " + max);
  }
  function endpoint(key: string, relative = false, origin = false) {
    if (get(key) === absent) return;
    text(key);
    const v = get(key);
    if (typeof v !== "string") return;
    try {
      const local = relative && /^\/(?![\/\\])/.test(v);
      const url = local ? new URL(v, "https://app.invalid") : new URL(v);
      if (
        url.username ||
        url.password ||
        !["https:", "http:"].includes(url.protocol) ||
        (origin && url.origin !== v)
      )
        throw Error();
      if (url.protocol !== "https:") {
        if (origin) throw Error();
        if (prod) warnings.add("Use HTTPS for " + key + " in production");
      }
    } catch {
      errors.add(
        "Supply a credential-free " +
          (origin
            ? "HTTPS origin"
            : "HTTP(S) URL" + (relative ? " or root-relative path" : "")) +
          " for " +
          key,
      );
    }
  }
  function secondary(key: string, minimum: number) {
    const v = call.argumentLiteral?.(1, key);
    if (v === unknown) pending.add(key);
    else if (
      v !== absent &&
      (typeof v !== "number" || !Number.isSafeInteger(v) || v < minimum)
    )
      errors.add("Set " + key + " to an integer of at least " + minimum);
  }
  function secondCallback(key: string, optional = true) {
    const v = call.argumentField?.(1, key)?.callback;
    if (v === unknown) pending.add(key);
    else if (v !== true && !(optional && v === absent))
      errors.add("Supply a function for " + key);
  }
  return {
    ...review,
    call,
    optionalText,
    methods,
    range,
    endpoint,
    secondary,
    secondCallback,
  };
}
export type Input = ReturnType<typeof context>;
