import { lstatSync, realpathSync } from "node:fs";
import { join, relative, isAbsolute, sep } from "node:path";
import { installation } from "./installation.js";

type Data = Record<string, unknown>;
type Read = (file: string) => Data;
const record = (v: unknown): v is Data =>
  !!v && typeof v === "object" && !Array.isArray(v);

// TypeScript resolves extends in require mode. Only accept an explicit
// JSON target. Never import code or fall back through a private export.
function exportTarget(map: unknown, key: string) {
  let target = map;
  let capture = "";
  if (record(map) && Object.keys(map).some((k) => k.startsWith("."))) {
    if (Object.hasOwn(map, key)) target = map[key];
    else {
      let best = -1,
        length = 0;
      target = undefined;
      for (const pattern of Object.keys(map)) {
        const [prefix, suffix, ...extra] = pattern.split("*");
        if (
          !prefix ||
          suffix === undefined ||
          extra.length ||
          key.length <= prefix.length + suffix.length ||
          !key.startsWith(prefix) ||
          !key.endsWith(suffix)
        )
          continue;
        if (
          prefix.length < best ||
          (prefix.length === best && pattern.length <= length)
        )
          continue;
        best = prefix.length;
        length = pattern.length;
        target = map[pattern];
        capture = key.slice(best, key.length - suffix.length);
      }
    }
  } else if (key !== ".") throw Error();
  for (let i = 0; i < 8 && record(target); i++) {
    const condition = Object.keys(target).find((k) =>
      ["node", "require", "types", "default"].includes(k),
    );
    if (!condition) throw Error();
    target = target[condition];
  }
  if (
    typeof target !== "string" ||
    !target.startsWith("./") ||
    !target.endsWith(".json")
  )
    throw Error();
  return target.replaceAll("*", () => capture);
}

// A workspace package itself may be linked. After resolving that link,
// all configuration files, including relative parents, stay in its directory.
export function packageFile(
  boundary: string,
  base: string,
  allowDirectory = false,
) {
  const rel = relative(boundary, base);
  if (
    !rel ||
    isAbsolute(rel) ||
    rel === ".." ||
    rel.startsWith(".." + sep) ||
    rel.split(sep).includes("node_modules")
  )
    throw Error();
  const candidates = base.endsWith(".json")
    ? [base]
    : [
        base + ".json",
        ...(allowDirectory ? [join(base, "tsconfig.json")] : []),
      ];
  for (const file of candidates) {
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile() || realpathSync(file) !== file) throw Error();
    return file;
  }
  throw Error();
}

export function preset(dir: string, spec: string, read: Read) {
  const parts = spec.split("/");
  const name = parts.splice(0, spec.startsWith("@") ? 2 : 1).join("/");
  if (parts.some((p) => !/^[-_a-z0-9][._a-z0-9-]*$/i.test(p))) throw Error();
  const boundary = installation(dir, name);
  if (!boundary) throw Error();
  const meta = read(packageFile(boundary, join(boundary, "package.json")));
  if (meta.name !== name) throw Error();
  let path: unknown = parts.length
    ? parts.join("/")
    : (meta.tsconfig ?? "tsconfig.json");
  if (meta.exports !== undefined && meta.exports !== null)
    path = exportTarget(
      meta.exports,
      parts.length ? "./" + parts.join("/") : ".",
    );
  if (
    typeof path !== "string" ||
    path.length > 512 ||
    !path ||
    isAbsolute(path) ||
    /[\\:\0?#%]/.test(path) ||
    path.split("/").includes("..")
  )
    throw Error();
  return { boundary, file: packageFile(boundary, join(boundary, path), true) };
}
