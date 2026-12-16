import { lstatSync, readFileSync } from "node:fs";
import { dirname, join, relative, isAbsolute, sep } from "node:path";

const extensions = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".cts",
  ".mjs",
  ".cjs",
];
const relativeImport = (from: string) => /^\.\.?\//.test(from);
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const safe = (v: string) =>
  v.length <= 512 &&
  !/[\\:\0?]/.test(v) &&
  !isAbsolute(v) &&
  !v
    .replace(/^(?:\.\.?\/)+/, "")
    .split("/")
    .includes("..");
type Rule = {
  prefix: string;
  suffix: string;
  exact: boolean;
  targets: string[];
};
type Config = { base?: string; paths?: { dir: string; rules: Rule[] } };
function rules(paths: unknown): Rule[] {
  if (!record(paths) || Object.keys(paths).length > 256) throw Error();
  return Object.entries(paths)
    .map(([key, targets]) => {
      const [prefix, suffix, ...rest] = key.split("*");
      if (
        !key ||
        key.length > 512 ||
        rest.length ||
        !Array.isArray(targets) ||
        !targets.length ||
        targets.length > 16 ||
        !targets.every(
          (t) =>
            typeof t === "string" &&
            t.length &&
            safe(t) &&
            t.split("*").length <= 2,
        )
      )
        throw Error();
      return {
        prefix: prefix!,
        suffix: suffix ?? "",
        exact: suffix === undefined,
        targets,
      };
    })
    .sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) || b.prefix.length - a.prefix.length,
    );
}

// Configs are read only from regular JSON files inventoried by the project walk.
// A child inherits the paths declaration's directory unless baseUrl overrides it.
export function projectModules(
  root: string,
  files: Map<string, string>,
  json: Set<string>,
  blocked: Set<string>,
  partial: () => void,
  invalidConfig: () => void,
) {
  const configs = new Map<string, Config | null>();
  const byDir = new Map<string, Config | null>();
  let bytes = 0,
    attempts = 0;
  function load(file: string, depth = 0): Config {
    if (depth >= 12 || !json.has(file)) throw Error();
    if (configs.has(file)) {
      const known = configs.get(file);
      if (!known) throw Error();
      return known;
    }
    configs.set(file, null); // also breaks extends cycles
    const stat = lstatSync(file);
    if (
      !stat.isFile() ||
      stat.size > 256 * 1024 ||
      (bytes += stat.size) > 2 * 1024 * 1024
    )
      throw Error();
    const raw: unknown = Bun.JSONC.parse(readFileSync(file, "utf8"));
    if (!record(raw)) throw Error();
    const dir = dirname(file);
    let config: Config = {};
    if (raw.extends !== undefined) {
      const parents = Array.isArray(raw.extends) ? raw.extends : [raw.extends];
      if (parents.length > 12) throw Error();
      for (const parent of parents) {
        if (
          typeof parent !== "string" ||
          !relativeImport(parent) ||
          !safe(parent)
        )
          throw Error();
        const path = join(dir, parent);
        Object.assign(
          config,
          load(json.has(path) ? path : path + ".json", depth + 1),
        );
      }
    }
    const options =
      raw.compilerOptions === undefined ? {} : raw.compilerOptions;
    if (!record(options)) throw Error();
    if (options.baseUrl !== undefined) {
      if (typeof options.baseUrl !== "string" || !safe(options.baseUrl))
        throw Error();
      config.base = join(dir, options.baseUrl);
    }
    if (options.paths !== undefined)
      config.paths = { dir, rules: rules(options.paths) };
    configs.set(file, config);
    return config;
  }
  function nearest(dir: string): Config | null {
    const visited: string[] = [];
    let found: Config | null = {};
    for (;;) {
      if (byDir.has(dir)) {
        found = byDir.get(dir)!;
        break;
      }
      visited.push(dir);
      const file = ["tsconfig.json", "jsconfig.json"]
        .map((n) => join(dir, n))
        .find((f) => json.has(f) || blocked.has(f));
      if (file) {
        try {
          found = load(file);
        } catch {
          invalidConfig();
          found = null;
        }
        break;
      }
      if (dir === root || dirname(dir) === dir) break;
      dir = dirname(dir);
    }
    for (const d of visited) byDir.set(d, found);
    return found;
  }
  // null means no local match. undefined means ambiguous or excluded, so a
  // fallback must not silently select another module or an installed package.
  function candidate(base: string): string | null | undefined {
    if (++attempts > 200000) {
      partial();
      return;
    }
    const rel = relative(root, base);
    if (isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep)) return;
    if (files.has(base)) return base;
    if (
      json.has(base) ||
      json.has(base + ".json") ||
      json.has(join(base, "package.json"))
    )
      return;
    if (blocked.has(base)) return;
    const candidates = /\.[cm]?js$/.test(base)
      ? [base.slice(0, -2) + "ts", base.slice(0, -2) + "tsx"]
      : extensions.flatMap((ext) => [base + ext, join(base, "index" + ext)]);
    let found: string | null = null;
    for (const path of candidates) {
      if (blocked.has(path)) return;
      if (files.has(path)) {
        if (found) return;
        found = path;
      }
    }
    if (!found && blocked.size) {
      for (
        let d = dirname(base);
        d !== root && dirname(d) !== d;
        d = dirname(d)
      )
        if (blocked.has(d)) return;
    }
    return found;
  }
  return (file: string, from: string): string | null | undefined => {
    if (!from || !safe(from)) return;
    const dir = dirname(file);
    if (relativeImport(from)) return candidate(join(dir, from)) ?? undefined;
    const config = nearest(dir);
    if (!config) return;
    const paths = config.paths;
    if (paths) {
      const rule = paths.rules.find((r) =>
        r.exact
          ? from === r.prefix
          : from.length >= r.prefix.length + r.suffix.length &&
            from.startsWith(r.prefix) &&
            from.endsWith(r.suffix),
      );
      if (rule) {
        const capture = from.slice(
          rule.prefix.length,
          from.length - rule.suffix.length,
        );
        for (const target of rule.targets) {
          const value = target.replace("*", () => capture);
          if (!safe(value)) return;
          const result = candidate(join(config.base ?? paths.dir, value));
          if (result !== null) return result;
        }
      }
    }
    if (config.base) return candidate(join(config.base, from));
    return null;
  };
}
