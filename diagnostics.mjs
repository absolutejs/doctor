// Static checks only. Never evaluate caller expressions or report option values.
const targets = [
  { name: "defineDiagnostics", from: "@absolutejs/doctor" },
  { name: "diagnose", from: "@absolutejs/doctor" },
  { name: "listPackages", from: "@absolutejs/doctor" },
  { name: "runDiagnostics", from: "@absolutejs/doctor" },
];
function inspectDoctor(review, { absent, unknown }) {
  const { call } = review;
  const nonblank = (v) => typeof v === "string" && !!v.trim();
  function check(value, label, predicate) {
    if (value === unknown) review.pending.add(label);
    else if (!predicate(value)) review.errors.add("Supply " + label);
  }
  function doctor({ call, get, api, callback, check, limit, errors, pending }) {
    if (call.invalidOptions) errors.add("Supply a Doctor options object");
    if (api === "defineDiagnostics") {
      check(get("contract"), "provider contract 1", (v) => v === 1);
      callback("check");
      return;
    }
    if (get("root") !== absent)
      check(get("root"), "a project directory", nonblank);
    const packages = call.members?.("packages", "list");
    if (get("packages") !== absent && !packages) {
      if (get("packages") === unknown && !call.objectLiteral?.("packages"))
        pending.add("packages");
      else errors.add("Select packages with a list");
    }
    for (const row of packages ?? [])
      check(row.literal("$self"), "a package name", nonblank);
    if (api !== "runDiagnostics") return;
    for (const key of [
      "production",
      "metadataOnly",
      "build",
      "all",
      "fix",
      "dryRun",
      "requireManagedSchedules",
      "trackAliases",
    ])
      if (get(key) !== absent)
        check(get(key), "boolean " + key, (v) => typeof v === "boolean");
    limit("timeoutMs");
    if (
      get("build") === true &&
      (get("all") === true ||
        get("metadataOnly") === true ||
        get("packages") === absent ||
        (packages &&
          !packages.some((item) => item.literal("$self") === unknown) &&
          new Set(packages.map((item) => item.literal("$self"))).size !== 1))
    )
      errors.add("Select one build-capable package for a build check");
  }
  doctor({ ...review, check });
}

export default {
  contract: 1,
  check(context) {
    if (!context.reviewSource)
      return [
        {
          id: "source",
          label: "doctor diagnostics",
          status: "skip",
          detail: "Use Doctor 0.147.0 or later for package source checks.",
        },
      ];
    return context.reviewSource(targets, inspectDoctor);
  },
};
