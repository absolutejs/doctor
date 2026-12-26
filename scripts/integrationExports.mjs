import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
// Read inert declarations only. The archive extractor checks each census digest.
const base = process.argv[2];
if (!base)
  throw Error(
    "Pass the verified package directory from integrationArchives.py",
  );
const census = process.argv.includes("--remaining");
const data = [];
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
for (const { name, version } of JSON.parse(
  fs.readFileSync(base + "/pins.json"),
)) {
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
  const host = ts.createCompilerHost(options);
  const inside = (file) =>
    path.resolve(file).startsWith(path.resolve(dir) + path.sep);
  host.fileExists = (file) => inside(file) && ts.sys.fileExists(file);
  host.readFile = (file) => (inside(file) ? ts.sys.readFile(file) : undefined);
  const program = ts.createProgram(
    entries.map((e) => e[1]),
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
