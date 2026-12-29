import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
// Read inert declarations only. The archive extractor checks each census digest.
const base = process.argv[2];
if (!base)
  throw Error(
    "Pass the verified package directory from integrationArchives.py",
  );
const census =
  process.argv.includes("--remaining") ||
  process.argv.includes("--provider-inventory");
const providerInventory = process.argv.includes("--provider-inventory");
const data = [];
const returned = {};
const pins = JSON.parse(fs.readFileSync(base + "/pins.json"));
const signatures = [];
function shape(checker, type, node) {
  if (
    !type ||
    type.getCallSignatures().length ||
    !(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.UnionOrIntersection))
  )
    return;
  const kinds = {};
  for (const prop of type.getProperties()) {
    const name = prop.getName();
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) continue;
    let t = checker.getTypeOfSymbolAtLocation(prop, node);
    const values = (t.isUnion() ? t.types : [t]).filter(
      (v) => !(v.flags & ts.TypeFlags.Undefined),
    );
    if (!values.length) continue;
    const kind = values.every((v) => v.flags & ts.TypeFlags.StringLiteral)
      ? values.map((v) => v.value)
      : values.every((v) => v.flags & ts.TypeFlags.StringLike)
        ? "string"
        : values.every((v) => v.flags & ts.TypeFlags.NumberLike)
          ? "number"
          : values.every((v) => v.flags & ts.TypeFlags.BooleanLike)
            ? "boolean"
            : values.every((v) => v.getCallSignatures().length)
              ? "function"
              : undefined;
    if (kind) kinds[name] = kind;
  }
  return Object.keys(kinds).length ? kinds : undefined;
}
for (const { name, version } of pins) {
  const pkg = name.slice(12),
    dir = base + "/" + pkg,
    info = JSON.parse(fs.readFileSync(dir + "/package.json"));
  if (info.version !== version) throw Error(pkg);
  const entries = [],
    unresolved = [];
  for (const [sub, value] of Object.entries(
    info.exports ?? { ".": { types: info.types } },
  )) {
    if (sub.startsWith("./manifest")) continue;
    const types =
      value?.types ??
      value?.import?.types ??
      (sub === "." ? info.types : undefined);
    if (
      typeof types !== "string" ||
      !path.resolve(dir, types).startsWith(path.resolve(dir) + path.sep) ||
      !fs.existsSync(path.join(dir, types))
    ) {
      unresolved.push(sub);
      continue;
    }
    entries.push([sub, path.join(dir, types)]);
  }
  const options = {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.ESNext,
    noLib: true,
    strictNullChecks: census,
    types: [],
    skipLibCheck: true,
  };
  // Published declarations may expose a factory through ReturnType or Readonly.
  // Only the provider inventory needs these helpers. Keep the historical
  // census unchanged and allow no ambient packages or other library files.
  const helpers = path.join(
    path.dirname(ts.getDefaultLibFilePath(options)),
    "lib.es5.d.ts",
  );
  const host = ts.createCompilerHost(options);
  const inside = (file) =>
    path.resolve(file).startsWith(path.resolve(dir) + path.sep);
  const readable = (file) =>
    inside(file) || (providerInventory && path.resolve(file) === helpers);
  host.fileExists = (file) => readable(file) && ts.sys.fileExists(file);
  host.readFile = (file) =>
    readable(file) ? ts.sys.readFile(file) : undefined;
  const program = ts.createProgram(
    [...entries.map((e) => e[1]), ...(providerInventory ? [helpers] : [])],
    options,
    host,
  );
  const checker = program.getTypeChecker();
  const apis = {};
  for (const [sub, file] of entries) {
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) {
      unresolved.push(sub);
      continue;
    }
    apis[sub] = checker
      .getExportsOfModule(module)
      .filter((sym) => {
        const target =
          sym.flags & ts.SymbolFlags.Alias
            ? checker.getAliasedSymbol(sym)
            : sym;
        if (!(target.flags & ts.SymbolFlags.Value)) return false;
        const type = checker.getTypeOfSymbolAtLocation(target, source);
        if (providerInventory && type.getCallSignatures().length) {
          const methods = new Set();
          for (const sig of type.getCallSignatures()) {
            // Source review follows awaited factory calls, including Replay players.
            // Retain direct methods on custom thenables as well.
            const direct = checker.getReturnTypeOfSignature(sig);
            const awaited = checker.getAwaitedType(direct);
            for (const result of new Set([direct, awaited])) {
              if (!result) continue;
              for (const prop of result.getProperties()) {
                // Computed symbols carry build-specific IDs and cannot be called by source name.
                if (prop.name.startsWith("__@")) continue;
                // Exclude built-in array/string/promise methods.
                if (
                  !prop.declarations?.some((d) =>
                    inside(d.getSourceFile().fileName),
                  )
                )
                  continue;
                const member = checker.getNonNullableType(
                  checker.getTypeOfSymbolAtLocation(prop, source),
                );
                if (member.getCallSignatures().length) methods.add(prop.name);
              }
            }
          }
          returned[pkg + sub.slice(1) + "#" + sym.name] = [...methods].sort();
        }
        if (census && type.getCallSignatures().length === 1) {
          const sig = type.getCallSignatures()[0];
          const param = sig.parameters[0];
          if (param && !sig.declaration?.parameters[0]?.dotDotDotToken) {
            const t = checker.getNonNullableType(
              checker.getTypeOfSymbolAtLocation(param, source),
            );
            const fields = shape(checker, t, source);
            if (fields) signatures.push({ pkg, sub, api: sym.name, fields });
          }
        }
        return (
          type.getCallSignatures().length ||
          type.getConstructSignatures().length
        );
      })
      .map((s) => s.name)
      .sort();
  }
  data.push({ pkg, version, apis, unresolved });
}
if (providerInventory) {
  const reviews = JSON.parse(fs.readFileSync("docs/completeness.json", "utf8"));
  const releases = JSON.parse(
    fs.readFileSync("docs/provider-releases.json", "utf8"),
  );
  const baseline = new Map(
    JSON.parse(fs.readFileSync("docs/census-exports.json", "utf8")).map(
      ({ pkg, apis }) => [pkg, apis],
    ),
  );
  const inventory = reviews
    .filter((r) => r.guide === "census-providers.md")
    .map((review) => {
      const name = review.pin.split("@")[0];
      const item = data.find((row) => row.pkg === name);
      if (
        !item ||
        item.version !== releases[name].version ||
        pins.find((p) => p.name === "@absolutejs/" + name)?.integrity !==
          releases[name].integrity
      )
        throw Error("Missing provider declarations for " + name);
      const methods = {};
      const added = [];
      for (const target of review.imports) {
        if (!Object.hasOwn(returned, target)) throw Error("Missing " + target);
        if (returned[target].length) methods[target] = returned[target];
        const [entry, fn] = target.split("#");
        if (
          review.deepGuide &&
          !baseline.get(name)?.["." + entry.slice(name.length)]?.includes(fn)
        )
          added.push(target);
      }
      return {
        pkg: name,
        version: item.version,
        callables: Object.values(item.apis).flat().length,
        unresolved: item.unresolved.filter((k) => k !== "./diagnostics"),
        methods,
        ...(added.length ? { additionalImports: added } : {}),
      };
    });
  fs.writeFileSync(
    "docs/provider-inventory.json",
    JSON.stringify(inventory, null, 2) + "\n",
  );
  process.exit(0);
}
fs.writeFileSync(
  census ? "docs/census-exports.json" : "docs/integration-exports.json",
  JSON.stringify(data, null, 2) + "\n",
);

if (census) {
  // Cross-package types, nested objects and explicit intersections that depend
  // on external declarations cannot be inferred by the isolated compiler host.
  const overrides = {
    "agent-exchange-broker:createTokenConfinedBroker": {
      now: "function",
      "credentials.resolve": "function",
      "store.available": "function",
      "store.revoke": "function",
    },
    "stock-images-pexels:createPexelsProvider": {
      apiKey: "string",
      timeoutMs: "number",
      transport: "function",
      singleAttempt: "boolean",
      synthetic: "boolean",
    },
    "cli:defineConfig": {
      "secrets.resolve": "function",
      "secrets.rotate": "function",
      "secrets.fingerprint": "function",
      "secretAdapter.fetch": "function",
      "secretAdapter.list": "function",
      "secretAdapter.put": "function",
    },
  };
  const selection = JSON.parse(
    fs.readFileSync("scripts/censusSelection.json", "utf8"),
  );
  const output = [
    "// Generated by scripts/integrationExports.mjs --remaining from verified declarations.",
    'export type Field = "string"|"boolean"|"number"|"function"|readonly string[];',
    "export type Contract = readonly [path:string, api:string, version:string, fields:Readonly<Record<string,Field>>];",
    "export const contracts: readonly Contract[] = [",
  ];
  for (const [pkg, keys] of Object.entries(selection)) {
    const entry = data.find((row) => row.pkg === pkg);
    for (const key of keys) {
      const [suffix, api] = key.split(":");
      const sub = "." + suffix;
      if (!entry?.apis[sub]?.includes(api))
        throw Error("Unknown API " + pkg + key);
      const match = signatures.find(
        (row) => row.pkg === pkg && row.sub === sub && row.api === api,
      );
      const fields = overrides[pkg + key] ?? match?.fields;
      if (!fields) throw Error("Missing contract " + pkg + key);
      output.push(
        "  " + JSON.stringify([pkg + suffix, api, entry.version, fields]) + ",",
      );
    }
  }
  fs.writeFileSync("src/censusContracts.ts", output.join("\n") + "\n];\n");
}
