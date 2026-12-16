import { packageFile, preset } from "./presets.js";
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
export type PresetUse = {
  file: string;
  base?: string;
  presetBase: boolean;
  paths?: Config["paths"];
  document: Record<string, unknown>;
};
// Keep source evidence private to the scanner. A provider cannot submit
// a config path, a replacement or a repair instruction over its protocol.
export const callPresets = new WeakMap<object, Set<PresetUse>>();
export function template(value: string) {
  return /^\$\{configDir\}(?:\/|$)/i.test(value);
}
export function expand(value: string, dir: string) {
  return join(dir, value.slice("${configDir}".length));
}
type Config = {
  file?: string;
  use?: PresetUse;
  consumer?: string;
  base?: string;
  presetBase?: boolean;
  paths?: { preset: boolean; dir: string; rules: Rule[] };
};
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

function configsFor(json: Set<string>) {
  const configs = new Map<string, Config | null>();

  let bytes = 0;
  const documents = new Map<string, Record<string, unknown>>();
  let requests = 0;
  function read(file: string) {
    const cached = documents.get(file);
    if (cached) return cached;
    const stat = lstatSync(file);
    if (
      !stat.isFile() ||
      stat.size > 256 * 1024 ||
      (bytes += stat.size) > 2 * 1024 * 1024
    )
      throw Error();
    const raw: unknown = Bun.JSONC.parse(readFileSync(file, "utf8"));
    if (!record(raw)) throw Error();
    documents.set(file, raw);
    return raw;
  }
  function load(file: string, depth = 0, boundary?: string, omit = ""): Config {
    if (++requests > 4096 || depth >= 12 || (!boundary && !json.has(file)))
      throw Error();
    const key = omit + "\0" + (boundary ?? "") + "\0" + file;
    if (configs.has(key)) {
      const known = configs.get(key);
      if (!known) throw Error();
      return known;
    }
    configs.set(key, null);
    const raw = read(file);
    const dir = dirname(file);
    let config: Config = {};
    if (raw.extends !== undefined) {
      const parents = Array.isArray(raw.extends) ? raw.extends : [raw.extends];
      if (parents.length > 12) throw Error();
      for (const parent of parents) {
        if (typeof parent !== "string" || !safe(parent)) throw Error();
        if (relativeImport(parent)) {
          const path = join(dir, parent);
          const next = boundary
            ? packageFile(boundary, path)
            : json.has(path)
              ? path
              : path + ".json";
          Object.assign(config, load(next, depth + 1, boundary));
        } else {
          const next = preset(dir, parent, read);
          Object.assign(config, load(next.file, depth + 1, next.boundary));
        }
      }
    }
    const options =
      raw.compilerOptions === undefined ? {} : raw.compilerOptions;
    if (!record(options)) throw Error();
    if (!omit.includes("base") && options.baseUrl !== undefined) {
      if (typeof options.baseUrl !== "string" || !safe(options.baseUrl))
        throw Error();
      config.presetBase = !!boundary;
      config.base = template(options.baseUrl)
        ? options.baseUrl
        : join(dir, options.baseUrl);
    }
    if (!omit.includes("paths") && options.paths !== undefined)
      config.paths = { preset: !!boundary, dir, rules: rules(options.paths) };
    configs.set(key, config);
    return config;
  }
  return { load, documents };
}

// Read the effective preset again as if the settings Doctor copied were
// absent. Keep local options that Doctor never owned in the resolution.
export function inheritedSettings(json: Set<string>) {
  const { load, documents } = configsFor(json);
  return (file: string, paths: boolean, base: boolean): PresetUse => {
    const config = load(
      file,
      0,
      undefined,
      (paths ? "paths" : "") + (base ? "base" : ""),
    );
    return {
      file,
      base:
        config.base && template(config.base)
          ? expand(config.base, dirname(file))
          : config.base,
      presetBase: !!config.presetBase,
      paths: config.paths,
      document: documents.get(file)!,
    };
  };
}

// Application files come only from the project walk. Package presets may
// contribute JSON settings, never additional application source.
// A child inherits the paths declaration's directory unless baseUrl overrides it.
export function projectModules(
  root: string,
  files: Map<string, string>,
  json: Set<string>,
  blocked: Set<string>,
  partial: () => void,
  invalidConfig: () => void,
) {
  const { load, documents } = configsFor(json);
  const byDir = new Map<string, Config | null>();
  let attempts = 0;
  // Expand configDir at the consuming project, never in the shared cache.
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
          found = { ...load(file), consumer: dir, file };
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
  return (
    file: string,
    from: string,
    inherited?: (use: PresetUse) => void,
  ): string | null | undefined => {
    if (!from || !safe(from)) return;
    const dir = dirname(file);
    if (relativeImport(from)) return candidate(join(dir, from)) ?? undefined;
    const config = nearest(dir);
    if (!config) return;
    const base =
      config.base && template(config.base)
        ? expand(config.base, config.consumer!)
        : config.base;
    const mark = () => {
      if (config.file && inherited)
        inherited(
          (config.use ??= {
            file: config.file,
            base,
            presetBase: !!config.presetBase,
            paths: config.paths,
            document: documents.get(config.file)!,
          }),
        );
    };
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
          const result = candidate(
            template(value)
              ? expand(value, config.consumer!)
              : join(base ?? paths.dir, value),
          );
          if (
            result &&
            (paths.preset || (!template(value) && config.presetBase))
          )
            mark();
          if (result !== null) return result;
        }
      }
    }
    if (base) {
      const rel = relative(root, base);
      if (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep)) {
        const result = candidate(join(base, from));
        if (result && config.presetBase) mark();
        return result;
      }
    }
    return null;
  };
}
