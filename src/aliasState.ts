import { join } from "node:path";
import { record, packageName } from "./discover.js";
import { readTarget, type ConfigEdit } from "./repairs.js";

export const suffix = ".doctor.json";
export const hash = (value: unknown) =>
  Bun.SHA256.hash(JSON.stringify(value), "hex");
type State = {
  // v2 owns a subset only. Older readers must reject it, otherwise
  // they would fill in intentionally omitted aliases on the next fix.
  version: 1 | 2;
  config: string;
  packages: string[];
  extendsHash: string;
  paths?: Record<string, string>;
  baseUrl?: string;
};
export const safeKey = (key: string) =>
  /^(?:[@~]\/|#)[\w./*-]{1,512}$/.test(key) && !key.includes("..");
export function encode(state: State) {
  return JSON.stringify({ ...state, digest: hash(state) }, null, 2) + "\n";
}
// The checksum catches accidental changes. State is untrusted: the path
// comes from the inventory and every new value comes from the preset.
export function decode(text: string, target: string): State {
  if (text.length > 65536) throw Error();
  const { digest, ...s } = JSON.parse(text);
  const fingerprint = (v: unknown) =>
    typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
  if (
    digest !== hash(s) ||
    (s.version !== 1 && s.version !== 2) ||
    (s.version === 2 && (!s.paths || s.baseUrl !== undefined)) ||
    s.config !== target ||
    !fingerprint(s.extendsHash) ||
    !Array.isArray(s.packages) ||
    !s.packages.length ||
    !s.packages.every(
      (p: unknown) => typeof p === "string" && packageName(p),
    ) ||
    !(s.paths || s.baseUrl) ||
    (s.baseUrl !== undefined && !fingerprint(s.baseUrl)) ||
    (s.paths !== undefined &&
      (!record(s.paths) ||
        Object.keys(s.paths).length > 256 ||
        Object.entries(s.paths).some(
          ([k, v]) => !safeKey(k) || !fingerprint(v),
        )))
  )
    throw Error();
  return s as State;
}
export function baselineEdit(
  root: string,
  config: string,
  parents: unknown,
  packages: string[],
  add: Record<string, unknown>,
  partial = false,
): ConfigEdit {
  const target = config + suffix;
  if (readTarget(join(root, target)) !== undefined) throw Error();
  const state: State = {
    version: partial ? 2 : 1,
    config,
    packages: packages.sort(),
    extendsHash: hash(parents),
  };
  if (record(add.paths))
    state.paths = Object.fromEntries(
      Object.entries(add.paths).map(([key, value]) => [key, hash(value)]),
    );
  if (typeof add.baseUrl === "string") state.baseUrl = hash(add.baseUrl);
  const after = encode(state);
  decode(after, config);
  return {
    target,
    before: undefined,
    after,
    action: partial
      ? "Track matching aliases only: " + Object.keys(state.paths!).join(", ")
      : "Track inherited alias settings",
  };
}
