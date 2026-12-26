import type { Input } from "./packageChecks.js";
import { absent, unknown } from "./source.js";

export function commerceOperations({ api, endpoint, optionalText }: Input) {
  endpoint(api === "createHttpSupplierAdapter" ? "baseUrl" : "url");
  optionalText("token");
}
export function commerceWishes({ endpoint, get, errors }: Input) {
  endpoint("transactionUrl");
  endpoint("queryUrl");
  if (
    typeof get("privateKey") === "string" &&
    get("privateKey") === get("publicKey")
  )
    errors.add(
      "Keep the server private key separate from the public collection key",
    );
}
export function audiense({ endpoint, optionalText, get, errors }: Input) {
  endpoint("baseUrl");
  optionalText("defaultBaselineId");
  const id = get("clientId");
  if (typeof id === "string" && id.includes(":"))
    errors.add("Use a Basic authentication clientId without a colon");
}
export function auditElysia({
  call,
  pending,
  methods,
  callback,
  get,
  optionalText,
  errors,
  prod,
  warnings,
}: Input) {
  methods("audit", "append");
  const correlate = get("correlateOtelTraceId");
  if (correlate === unknown) pending.add("correlateOtelTraceId");
  else if (correlate !== absent && typeof correlate !== "boolean")
    errors.add("Set correlateOtelTraceId to a boolean");
  if (correlate === true)
    pending.add("active OpenTelemetry span at audit append");
  if (prod && call.returnLiteral?.("exclude") === true)
    warnings.add(
      "Narrow the exclusion predicate so audited routes are recorded",
    );
  callback("exclude", true);
  optionalText("kind");
  const header = get("requestIdHeader");
  if (header !== null && header !== absent) {
    optionalText("requestIdHeader");
    if (
      typeof header === "string" &&
      /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key)$/i.test(
        header,
      )
    )
      errors.add(
        "Use a dedicated request ID header instead of recording credentials",
      );
    if (
      typeof header === "string" &&
      !/^[!#$%&'*+.^_\x60|~0-9A-Za-z-]+$/.test(header)
    )
      errors.add("Use an HTTP header name or null for requestIdHeader");
  }
  if (prod && get("actor") === absent)
    warnings.add(
      "Supply actor to associate requests with the authenticated user",
    );
}
export function attach({
  api,
  optionalText,
  secondary,
  call,
  errors,
  pending,
}: Input) {
  if (api === "createGoogleDriveSource") optionalText("title");
  if (api === "checkAttachment") {
    secondary("maxBytes", 1);
    const extensions = call.argumentLiteral?.(1, "extensions");
    const items = call.argumentMembers?.(1, "extensions", "list");
    const size = call.literal("size");
    const max = call.argumentLiteral?.(1, "maxBytes");
    if (size === unknown) pending.add("file size");
    else if (
      typeof size !== "number" ||
      size < 0 ||
      !Number.isSafeInteger(size)
    )
      errors.add("Supply a nonnegative file size");
    else if (typeof max === "number" && size > max)
      errors.add("Choose a file within maxBytes");
    if (items) {
      if (!items.length) errors.add("Allow at least one file extension");
      for (const item of items) {
        const value = item.literal("$self");
        if (value === unknown) pending.add("allowed file extensions");
        else if (
          typeof value !== "string" ||
          !/^\.[^\s.]+$/.test(value) ||
          value.toLowerCase() !== value
        )
          errors.add("Use dotted lowercase extensions");
      }
    } else if (extensions === unknown) pending.add("allowed file extensions");
    else
      errors.add("Supply an extensions array with dotted lowercase suffixes");
  }
}
export function calendar({ get, object, errors, prod, warnings, api }: Input) {
  if (get("signal") !== absent && object("signal"))
    errors.add("Pass an AbortSignal to cancel calendar requests");
  if (
    prod &&
    api === "createGoogleCalendarWatchClient" &&
    get("signal") === absent
  )
    warnings.add(
      "Provide a signal or enforce a deadline in fetch for watch renewal",
    );
}
export function arazzo({
  get,
  object,
  endpoint,
  text,
  optionalText,
  call,
  errors,
  pending,
}: Input) {
  endpoint("openapiUrl", true);
  optionalText("description");
  optionalText("self");
  if (get("security") !== absent && object("security")) {
    text("security.schemeName");
    if (object("security.scopes")) {
      const scopes = call.members?.("security.scopes", "registry");
      if (!scopes) pending.add("OAuth scopes");
      for (const scope of scopes ?? []) {
        if (!scope.name || /\s/.test(scope.name))
          errors.add("Use individual OAuth scope identifiers");
        const desc = scope.literal("$self");
        if (desc === unknown) pending.add("scope descriptions");
        else if (typeof desc !== "string")
          errors.add("Describe each OAuth scope with a string");
      }
    }
    for (const key of ["security.authorizationUrl", "security.tokenUrl"]) {
      text(key);
      endpoint(key);
    }
  }
  const ids = new Set<string>();
  const actions = call.members?.("actions", "list");
  if (!actions) pending.add("actions");
  else if (!actions.length)
    errors.add("Provide at least one action to project");
  for (const action of actions ?? []) {
    const type = action.literal("inputSchema.type");
    if (type === unknown) pending.add("input schema");
    else if (type !== "object") errors.add("Define an object input schema");
    const properties = action.entries?.("inputSchema.properties");
    if (!properties) {
      if (action.literal("inputSchema.properties") === unknown)
        pending.add("input schema properties");
      else errors.add("Define inputSchema.properties");
    } else
      for (const prop of properties)
        if (!prop.name || !/^[A-Za-z0-9_-]+$/.test(prop.name))
          errors.add("Use identifier names for workflow inputs");
    for (const key of ["operationId", "workflowId", "path"]) {
      const v = action.literal(key);
      if (v === unknown) pending.add("actions." + key);
      else if (typeof v !== "string" || !v.trim())
        errors.add("Supply a nonblank action " + key);
      else {
        if (
          key === "path" ? !/^\/[^?#]*$/.test(v) : !/^[A-Za-z0-9_-]+$/.test(v)
        )
          errors.add(
            "Use valid action identifiers and absolute paths without queries or fragments",
          );
        const id = key + ":" + v;
        if (ids.has(id))
          errors.add("Use a distinct " + key + " for every action");
        ids.add(id);
      }
    }
    for (const key of ["inputSchema", "outputSchema"])
      if (!action.object(key)) {
        if (action.literal(key) === unknown) pending.add("actions." + key);
        else errors.add("Supply an action " + key + " object");
      }
  }
}
