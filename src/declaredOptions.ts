import { contracts, type Contract, type Field } from "./censusContracts.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import { factoryReview } from "./factoryReview.js";

const paths = new Map<string, Map<string, Map<string, Contract>>>();
for (const contract of contracts) {
  const [path, api] = contract;
  const pkg = "@absolutejs/" + path.split("/")[0],
    from = "@absolutejs/" + path;
  let entries = paths.get(pkg);
  if (!entries) paths.set(pkg, (entries = new Map()));
  let apis = entries.get(from);
  if (!apis) entries.set(from, (apis = new Map()));
  apis.set(api, contract);
}
export function declaredApis(pkg: string): [string, string[]][] {
  return [...(paths.get(pkg) ?? [])].map(([path, apis]) => [
    path,
    [...apis.keys()],
  ]);
}

// Only check observable fields at the reviewed pin. Never infer that an
// omitted option is required, or assume a missing peer declaration is closed.
export function inspectDeclared(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (call.method || call.asValue) return;
  const contract = paths.get(pkg)?.get(call.from)?.get(call.name);
  if (!contract) return;
  // Preserve the pre-provider Voice declarations for existing installations.
  const oldVoice = pkg === "@absolutejs/voice" && version === "0.16.0";
  const oldAdapter =
    pkg.startsWith("@absolutejs/voice-") &&
    pkg !== "@absolutejs/voice-tester" &&
    version ===
      (pkg.startsWith("@absolutejs/voice-openai") ? "0.3.7" : "0.2.7");
  if (contract[2] !== version && !oldVoice && !oldAdapter) return;
  const fields =
    oldVoice && call.name === "createVoicePostgresSessionStore"
      ? { ...contract[3], schemaName: "string" as const }
      : contract[3];
  const r = factoryReview(call, loc, pkg, production, "declared");
  let found = false;
  for (const [key, kind] of Object.entries(fields)) {
    const field = call.argumentField?.(0, key);
    if (!field || field.literal === absent) continue;
    found = true;
    const { literal, callback } = field;
    const ambiguous = literal === unknown && callback === unknown;
    if (ambiguous) {
      r.pending.add(key);
      continue;
    }
    if (
      kind === "function"
        ? callback !== true
        : typeof kind === "string"
          ? typeof literal !== kind
          : typeof literal !== "string" || !kind.includes(literal)
    ) {
      r.errors.add("Set " + key + " to " + describe(kind));
    }
  }
  if (found) return r.finish();
}
function describe(kind: Field) {
  if (typeof kind !== "string") return "one of " + kind.join(", ");
  return "a " + kind;
}
