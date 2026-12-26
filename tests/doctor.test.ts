import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  mkdirSync,
  linkSync,
  readFileSync,
  existsSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import {
  diagnose,
  listPackages,
  DoctorError,
  type PackageInfo,
} from "../src/index.js";

let temp: string, root: string;
const queue = "@absolutejs/queue",
  custom = "@vendor/jobs";
const write = (file: string, content: unknown) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    typeof content === "string" ? content : JSON.stringify(content),
  );
};
const project = (data: object) => write(join(root, "package.json"), data);
const folder = (name: string) => join(temp, "node_modules", name);
const pkg = (name: string, props: object = {}) =>
  write(join(folder(name), "package.json"), {
    name,
    version: "1.0.0",
    ...props,
  });
function install(
  name: string,
  requires: object = {},
  extra: object = {},
  contract = 2,
) {
  pkg(name, {
    absolutejs: { manifestContract: contract },
    exports: { ".": "./boom.js", "./manifest.json": "./manifest.json" },
    ...extra,
  });
  write(
    join(folder(name), "boom.js"),
    "throw Error('entry point must never run')",
  );
  write(join(folder(name), "manifest.json"), {
    contract,
    identity: { name, category: "example", tagline: "Example package" },
    settings: { type: "object" },
    wiring: [],
    requires,
  });
}
function cli(...args: string[]) {
  const result = Bun.spawnSync(
    [process.execPath, join(import.meta.dir, "../src/cli.ts"), ...args],
    { cwd: root, env: { ...process.env, SECRET_KEY: "DO_NOT_LOG_THIS_VALUE" } },
  );
  return {
    code: result.exitCode,
    out: result.stdout.toString(),
    err: result.stderr.toString(),
  };
}
beforeEach(() => {
  temp = mkdtempSync(join(tmpdir(), "doctor-tests-"));
  root = join(temp, "apps", "web");
  project({
    dependencies: { [queue]: "*" },
    devDependencies: { [queue]: "*", [custom]: "*" },
    optionalDependencies: { absent: "*" },
  });
  install(queue);
});
afterEach(() => rmSync(temp, { force: true, recursive: true }));

test("hoisted packages, contract 1, duplicate declarations and transitive exclusion", () => {
  install(custom, {}, {}, 1);
  install("transitive");
  expect(listPackages({ root })).toEqual([
    { name: queue, version: "1.0.0", contract: 2, state: "ready" },
    { name: custom, version: "1.0.0", contract: 1, state: "ready" },
  ]);
  expect(diagnose({ root }).exitCode).toBe(0);
});
test("linked workspace with unexported package.json", () => {
  install("workspace");
  project({ dependencies: { workspace: "workspace:*" } });
  const parent = join(root, "node_modules");
  mkdirSync(parent);
  symlinkSync(folder("workspace"), join(parent, "workspace"), "junction");
  expect(listPackages({ root })[0]?.state).toBe("ready");
});
test("package peer ranges take precedence, missing optional peers skip", () => {
  const peers = [{ name: "elysia", range: ">= 1.4.26" }];
  install(
    queue,
    { peers },
    {
      peerDependencies: { elysia: "^2.0.0-rc.0", vue: "^3" },
      peerDependenciesMeta: { vue: { optional: true } },
    },
  );
  expect(diagnose({ root }).exitCode).toBe(1);
  pkg("elysia", { version: "1.4.27" });
  expect(diagnose({ root }).exitCode).toBe(1);
  pkg("elysia", { version: "2.0.0-rc.1" });
  expect(diagnose({ root }).checks.map((c) => c.status)).toEqual([
    "ok",
    "ok",
    "skip",
  ]);
  pkg("vue", { version: "2.0.0" });
  expect(diagnose({ root }).checks.at(-1)?.status).toBe("warn");
});
test("secret values never enter output, conditional keys and services stay unknown", () => {
  install(queue, {
    env: [
      { key: "SECRET_KEY", description: "Secret", secret: true },
      { key: "MISSING_KEY", description: "Unset" },
      { key: "OPTIONAL_KEY", description: "Optional", optional: true },
      { key: "CONDITIONAL", description: "Conditional", when: "auth.enabled" },
    ],
    services: [{ id: "postgres", description: "Store" }],
  });
  const report = diagnose({ root, envKeys: ["SECRET_KEY"] });
  expect(report.checks.map((c) => c.status)).toEqual([
    "ok",
    "ok",
    "warn",
    "skip",
    "skip",
    "skip",
  ]);
  for (const mode of [[], ["--json"]]) {
    const run = cli(...mode);
    expect(run.code).toBe(0);
    expect(run.out).toContain("SECRET_KEY");
    expect(run.out + run.err).not.toContain("DO_NOT_LOG_THIS_VALUE");
  }
});
test("manifest fixes scaffold only required missing unconditional keys", () => {
  install(queue, {
    env: [
      { key: "REPAIR_KEY", description: "Required" },
      { key: "OPTIONAL", description: "Optional", optional: true },
      { key: "CONDITIONAL", description: "Conditional", when: "enabled" },
    ],
  });
  const file = join(root, ".env.example");
  expect(
    JSON.parse(cli("--queue", "--fix", "--dry-run", "--json").out).repairs[0]
      .status,
  ).toBe("planned");
  expect(existsSync(file)).toBe(false);
  expect(cli("--queue", "--fix").out).toContain("APPLIED");
  expect(readFileSync(file, "utf8")).toBe("REPAIR_KEY=\n");
  expect(JSON.parse(cli("--queue", "--fix", "--json").out).repairs).toEqual([]);
}, 30000);
test("unsupported, malformed and escaped manifests stay isolated", () => {
  install(custom, {}, {}, 9);
  write(join(folder(queue), "manifest.json"), "{");
  expect(diagnose({ root }).checks.map((c) => c.status)).toEqual([
    "fail",
    "warn",
  ]);
  install(
    queue,
    {},
    { exports: { "./manifest.json": "./../other/manifest.json" } },
  );
  expect(diagnose({ root }).exitCode).toBe(1);
  install(queue, {}, { name: "impersonator" });
  expect(listPackages({ root })[0]?.state).toBe("invalid");
});
test("short official selectors and exact third-party selectors are independent", () => {
  install(custom, { peers: [{ name: "missing", range: "^1" }] });
  expect(cli("--queue").code).toBe(0);
  const run = cli("--package", custom, "--json");
  expect(run.code).toBe(1);
  expect(JSON.parse(run.out).packages.map((p: PackageInfo) => p.name)).toEqual([
    custom,
  ]);
  expect(cli("--jobs").code).toBe(2);
  expect(cli("--fix").code).toBe(1);
  expect(cli("--list", "--json").code).toBe(0);
  expect(
    JSON.parse(cli("--package", custom, "--queue", "--queue", "--json").out)
      .packages,
  ).toHaveLength(2);
}, 30000);
test("empty projects and invalid input", () => {
  project({});
  expect(diagnose({ root }).checks).toEqual([]);
  expect(cli().out).toContain("No installed");
  expect(() => diagnose({ root, packages: ["../queue"] })).toThrow(DoctorError);
  write(join(root, "package.json"), "invalid");
  expect(JSON.parse(cli("--json").out).exitCode).toBe(2);
}, 30000);

function extend(name: string, fields: object) {
  const file = join(folder(name), "manifest.json");
  write(file, { ...JSON.parse(readFileSync(file, "utf8")), ...fields });
}
const adapter = {
  contract: "queue/job-store",
  factory: "jobs",
  from: custom,
  title: "Jobs",
  wiring: { code: "jobs()", imports: [] },
  requires: {
    env: [
      {
        key: "ABS_TEST_ADAPTER_DATABASE_URL",
        description: "Secret",
        secret: true,
      },
      { key: "MAYBE", when: "x", description: "Conditional" },
    ],
    peers: [{ name: "driver", range: "^1" }],
    services: [{ id: "postgres", description: "db" }],
  },
};
const store = {
  description: "store",
  contract: "queue/job-store",
  configPath: "store",
  required: true,
};
test("focused host uses exact contracts of direct validated adapters without executing them", () => {
  install(custom);
  extend(queue, { slots: { store } });
  const slot = () =>
    diagnose({ root, packages: [queue] }).checks.find((c) =>
      c.id.endsWith("/slot/store"),
    );
  expect(slot()?.status).toBe("warn");
  expect(slot()?.proposal?.id).toBe("configure-adapter");
  extend(custom, { implements: [adapter] });
  expect(slot()?.adapter?.packages).toEqual([custom]);
  expect(slot()?.status).toBe("ok");
  expect(
    diagnose({ root, packages: [queue] }).checks.some(
      (c) => c.package === custom,
    ),
  ).toBe(false);
  extend(custom, { implements: [{ ...adapter, contract: "queue/other" }] });
  expect(slot()?.status).toBe("warn");
  extend(queue, { slots: { store: { ...store, known: [queue + "#memory"] } } });
  expect(slot()?.adapter?.builtIn).toBe(true);
  project({ dependencies: { [queue]: "*" } });
  extend(custom, { implements: [adapter] });
  expect(slot()?.adapter?.packages).toEqual([]);
});
test("adapter checks are advisory and only focused, unambiguous repairs add blank keys", () => {
  install(custom);
  extend(custom, { implements: [adapter] });
  const report = diagnose({ root, envKeys: [] });
  expect(report.exitCode).toBe(0);
  expect(
    report.checks
      .filter((c) => c.id.includes("/adapter/"))
      .map((c) => c.status),
  ).toEqual(["warn", "warn", "skip", "skip"]);
  expect(
    diagnose({ root, envKeys: ["ABS_TEST_ADAPTER_DATABASE_URL"] }).checks.find(
      (c) => c.label === "ABS_TEST_ADAPTER_DATABASE_URL",
    )?.status,
  ).toBe("ok");
  const file = join(root, ".env.example");
  expect(cli("--fix").code).toBe(0);
  expect(existsSync(file)).toBe(false);
  const args = ["--package", custom, "--fix", "--json"];
  expect(JSON.parse(cli(...args, "--dry-run").out).repairs[0].status).toBe(
    "planned",
  );
  expect(existsSync(file)).toBe(false);
  extend(custom, {
    implements: [adapter, { ...adapter, factory: "alternative" }],
  });
  expect(JSON.parse(cli(...args).out).repairs).toEqual([]);
  const ids = diagnose({ root }).checks.map((c) => c.id);
  expect(new Set(ids).size).toBe(ids.length);
  extend(custom, { implements: [adapter] });
  expect(cli(...args).code).toBe(0);
  expect(readFileSync(file, "utf8")).toBe("ABS_TEST_ADAPTER_DATABASE_URL=\n");
}, 30000);
test("Bun ranges are advisory and invalid text never appears in reports", () => {
  install(queue, {}, { engines: { bun: ">=999.0.0" } });
  expect(diagnose({ root }).checks.at(-1)?.proposal?.id).toBe("review-runtime");
  install(queue, {}, { engines: { bun: "bad\nsecret" } });
  expect(JSON.stringify(diagnose({ root }))).not.toContain("secret");
});

function wiring() {
  install(custom);
  extend(custom, {
    implements: [
      adapter,
      { ...adapter, contract: "mail/sink", factory: "mailer" },
    ],
  });
  extend(queue, {
    slots: { store },
    wiring: [
      {
        id: "jobs",
        title: "Jobs",
        server: {
          code: "const db = ${slot.store}; const engine = useJobs({store: db, ...${settings}});",
          imports: [{ from: queue, names: ["useJobs"] }],
        },
      },
    ],
  });
}
const imports =
  "import {useJobs as apply} from '@absolutejs/queue';import * as drivers from '@vendor/jobs';\n";
test("focused analysis follows renamed calls, namespaces and immutable options without evaluating source", () => {
  wiring();
  write(
    join(root, "src/main.tsx"),
    imports +
      "const store=drivers.jobs('DO_NOT_LOG'); const opts={store} as const; apply(opts);throw Error('NEVER');",
  );
  const focused = cli("--queue", "--json");
  expect(focused.code).toBe(0);
  expect(focused.out).not.toContain("DO_NOT_LOG");
  const report = JSON.parse(focused.out);
  expect(report.packages).toHaveLength(1);
  expect(report.checks.at(-1)).toMatchObject({
    status: "ok",
    source: {
      file: "src/main.tsx",
      line: 2,
      from: custom,
      factory: "jobs",
      kind: "slot",
      contract: "queue/job-store",
    },
  });
  expect(cli("--queue", "--metadata-only", "--json").out).not.toContain(
    '"source"',
  );
  expect(cli("--json").out).not.toContain('"source"');
  const all = JSON.parse(cli("--all", "--json").out);
  expect(
    all.checks.map((c: { source?: { kind: string } }) => c.source?.kind),
  ).toContain("factory");
}, 30000);
test("only provable contract conflicts fail, uncertain wiring stays unknown", () => {
  wiring();
  write(
    join(root, "main.ts"),
    imports +
      `
 // apply({store:drivers.mailer()})
 function nested(apply:any){apply({store:drivers.mailer()})}
 const opts={store:drivers.mailer()};opts.store=other;apply(opts);
 apply({store:drivers.mailer(),...overrides});
 apply({store:custom()});
 apply({...overrides,store:drivers.mailer()});
 `,
  );
  const result = cli("--queue", "--json");
  expect(result.code).toBe(1);
  const checks = JSON.parse(result.out).checks.filter(
    (c: { source?: unknown }) => c.source,
  );
  expect(checks.map((c: { status: string }) => c.status)).toEqual([
    "skip",
    "skip",
    "skip",
    "fail",
  ]);
  expect(checks.at(-1).proposal.id).toBe("review-adapter");
  expect(cli("--package", custom, "--json").code).toBe(0);
}, 30000);
test("array slots, incomplete files, exclusions and caps", () => {
  wiring();
  write(
    join(root, "src/ok.js"),
    imports + "apply({store:[drivers.jobs(),drivers.jobs()]})",
  );
  write(
    join(root, "ignored.test.js"),
    imports + "apply({store:drivers.mailer()})",
  );
  write(
    join(root, "tests/example.ts"),
    imports + "apply({store:drivers.mailer()})",
  );
  write(join(root, "src/bad.ts"), imports + "PRIVATE_MARKER ???");
  const out = cli("--queue", "--json");
  expect(out.code).toBe(0);
  expect(out.out).not.toContain("PRIVATE_MARKER");
  expect(
    JSON.parse(out.out).checks.filter((c: { source?: unknown }) => c.source),
  ).toHaveLength(2);
  expect(out.out).toContain("/source/partial");
  write(
    join(root, "src/ok.js"),
    imports + "apply({store:drivers.jobs()});".repeat(110),
  );
  expect(
    JSON.parse(cli("--queue", "--json").out).checks.filter(
      (c: { source?: unknown }) => c.source,
    ),
  ).toHaveLength(96);
}, 30000);
test("a nested version cannot inherit contracts from another installation", () => {
  wiring();
  write(join(root, "src/main.ts"), imports + "apply({store:drivers.mailer()})");
  write(join(root, "src/node_modules", custom, "package.json"), {
    name: custom,
    version: "2.0.0",
  });
  const run = cli("--queue", "--json");
  expect(run.code).toBe(0);
  expect(JSON.parse(run.out).checks.at(-1).status).toBe("skip");
});

test("trace host and factory re-exports and default options without executing modules", () => {
  wiring();
  write(
    join(root, "src/api/index.ts"),
    "export {useJobs as jobs} from '@absolutejs/queue';export {mailer as bad, jobs as good} from '@vendor/jobs'",
  );
  write(
    join(root, "src/driver.ts"),
    "import * as api from './api'; export const store=api.good('PRIVATE_MARKER');",
  );
  write(
    join(root, "src/options.ts"),
    "import {store as selected} from './driver.js';throw Error('PRIVATE_MARKER');export default {store:selected} as const",
  );
  write(
    join(root, "src/main.ts"),
    "import {jobs as apply,bad} from './api'; import opts from './options';\napply(opts);\napply({store:bad()})",
  );
  const run = cli("--queue", "--json");
  expect(run.code).toBe(1);
  expect(run.out).not.toContain("PRIVATE_MARKER");
  expect(
    JSON.parse(run.out).checks.filter((c: { source?: unknown }) => c.source),
  ).toMatchObject([
    { status: "ok", source: { file: "src/main.ts", line: 2, factory: "jobs" } },
    {
      status: "fail",
      source: { file: "src/main.ts", line: 3, factory: "mailer" },
    },
  ]);
});

test("cross-module cycles, mutations, ambiguous names, type imports and excluded files stay unknown", () => {
  wiring();
  write(join(root, "a.ts"), "export {opts} from './b'");
  write(join(root, "b.ts"), "export {opts} from './a'");
  const code =
    "import {mailer} from '@vendor/jobs';export const opts={store:mailer()};";
  for (const file of ["amb.ts", "amb.js", "tests/config.ts", "types.ts"])
    write(join(root, file), code);
  write(join(root, "changed.ts"), code + "opts.store=other;");
  write(
    join(root, "src/main.ts"),
    imports +
      "import {opts as a} from '../a'; import {opts as b} from '../amb';import {opts as c} from '../changed';import {opts as d} from '../tests/config'; import type {opts as e} from '../types';import {opts as f} from '../types';f.store=custom;apply(a);apply(b);apply(c);apply(d);apply(e);apply(f);",
  );
  const run = cli("--queue", "--json");
  expect(run.code).toBe(0);
  expect(
    JSON.parse(run.out)
      .checks.filter((c: { source?: unknown }) => c.source)
      .map((c: { status: string }) => c.status),
  ).toEqual(Array(6).fill("skip"));
});
test("resolve packages at the real import site across modules", () => {
  wiring();
  write(join(root, "sub/node_modules", custom, "package.json"), {
    name: custom,
    version: "2.0.0",
  });
  write(
    join(root, "sub/factory.ts"),
    "export {mailer as make} from '@vendor/jobs'",
  );
  write(
    join(root, "app.ts"),
    imports + "import {make} from './sub/factory';apply({store:make()})",
  );
  expect(JSON.parse(cli("--queue", "--json").out).checks.at(-1).status).toBe(
    "skip",
  );
});
test("relative imports never load excluded, linked or out-of-root modules", () => {
  wiring();
  write(
    join(temp, "external.ts"),
    "import {mailer} from '@vendor/jobs';export default {store:mailer()};",
  );
  if (process.platform !== "win32")
    symlinkSync(join(temp, "external.ts"), join(root, "linked.ts"));
  write(
    join(root, "app.ts"),
    imports +
      "import a from '../external';import b from './linked';apply(a);apply(b);",
  );
  const result = cli("--queue", "--json");
  expect(result.code).toBe(0);
  expect(
    JSON.parse(result.out)
      .checks.filter((c: { source?: unknown }) => c.source)
      .map((c: { status: string }) => c.status),
  ).toEqual(["skip", "skip"]);
});

test("JSONC paths choose exact and longest matches and follow re-exports with ordered fallbacks", () => {
  wiring();
  write(
    join(root, "tsconfig.json"),
    `{
 // These aliases are relative to src.
 "compilerOptions":{"baseUrl":"./src","paths":{
 "@/*":["wrong/*"], "@/config/*":["missing/*","config/*"],
 "@/config/api":["api"], "stores/*/redis":["adapters/*"],
 }},
 }`,
  );
  write(
    join(root, "src/api/index.ts"),
    "export {useJobs as start} from '@absolutejs/queue'",
  );
  write(join(root, "src/config/api.ts"), "export const start=()=>{}");
  write(
    join(root, "src/wrong/config/options.ts"),
    "import {mailer} from '@vendor/jobs';export default {store:mailer()}",
  );
  write(
    join(root, "src/config/options.ts"),
    "import {db} from 'stores/main/redis';export default {store:db()}",
  );
  write(
    join(root, "src/adapters/main.ts"),
    "export {jobs as db} from '@vendor/jobs'",
  );
  write(
    join(root, "src/main.ts"),
    "import {start} from '@/config/api';import opts from '@/config/options';\nstart(opts)",
  );
  const run = cli("--queue", "--json");
  expect(JSON.parse(run.out).checks.at(-1)).toMatchObject({
    status: "ok",
    source: { file: "src/main.ts", line: 2, factory: "jobs" },
  });
});

test("resolve each import from the nearest config including inherited paths and baseUrl", () => {
  wiring();
  write(join(root, "tsconfig.json"), {
    compilerOptions: { baseUrl: "src", paths: { "~/*": ["./*"] } },
  });
  write(join(root, "configs/base.json"), {
    compilerOptions: { paths: { "~/*": ["../providers/*"] } },
  });
  write(join(root, "configs/first.json"), {
    compilerOptions: { paths: { "~/*": ["../src/*"] } },
  });
  write(join(root, "src/feature/tsconfig.json"), {
    extends: ["../../configs/first", "../../configs/base"],
  });
  write(join(root, "src/feature/index.ts"), "export {driver} from '~/db'");
  write(
    join(root, "providers/db.ts"),
    "export {mailer as driver} from '@vendor/jobs'",
  );
  write(join(root, "src/db.ts"), "export {jobs as driver} from '@vendor/jobs'");
  write(
    join(root, "app.ts"),
    imports +
      "import {driver} from 'feature';import {driver as ok} from '~/db'; apply({store:driver()});apply({store:ok()})",
  );
  const run = cli("--queue", "--json");
  expect(run.code).toBe(1);
  expect(
    JSON.parse(run.out).checks.filter((c: { source?: unknown }) => c.source),
  ).toMatchObject([
    { status: "fail", source: { factory: "mailer" } },
    { status: "ok", source: { factory: "jobs" } },
  ]);
});

test("a local alias can shadow a real package without borrowing its manifest", () => {
  wiring();
  write(join(root, "jsconfig.json"), {
    compilerOptions: { paths: { [custom]: ["./local.js"] } },
  });
  write(join(root, "local.js"), "export const mailer=()=>null");
  write(join(root, "app.js"), imports + "apply({store:drivers.mailer()})");
  expect(JSON.parse(cli("--queue", "--json").out).checks.at(-1).status).toBe(
    "skip",
  );
});

test("ambiguous, excluded and escaping aliases do not fall through to a conflicting factory", () => {
  wiring();
  const body = "export {mailer as make} from '@vendor/jobs'";
  for (const name of [
    "drivers.ts",
    "drivers.js",
    "tests/config.ts",
    "fallback.ts",
    "../outside.ts",
  ])
    write(join(root, name), body);
  write(join(root, "tsconfig.json"), {
    compilerOptions: {
      paths: {
        "@a": ["./drivers", "./fallback"],
        "@b": ["./tests/config", "./fallback"],
        "@c": ["../outside", "./fallback"],
      },
    },
  });
  write(
    join(root, "app.ts"),
    imports +
      ["a", "b", "c"]
        .map(
          (n) =>
            "import {make as " +
            n +
            "} from '@" +
            n +
            "';apply({store:" +
            n +
            "()});",
        )
        .join(""),
  );
  const result = cli("--queue", "--json");
  expect(result.code).toBe(0);
  expect(
    JSON.parse(result.out)
      .checks.filter((c: { source?: unknown }) => c.source)
      .map((c: { status: string }) => c.status),
  ).toEqual(["skip", "skip", "skip"]);
});

test("cyclic, malformed and linked configs warn without leaking config text", () => {
  wiring();
  write(join(root, "main.ts"), imports + "apply({store:drivers.mailer()})");
  const path = join(root, "tsconfig.json");
  const check = () => {
    const result = cli("--queue", "--json");
    expect(result.code).toBe(0);
    expect(result.out).toContain("/source/partial");
    expect(result.out).toContain("tsconfig.json");
    expect(result.out).not.toContain("PRIVATE_MARKER");
    expect(cli("--queue", "--metadata-only", "--json").out).not.toContain(
      "/source/partial",
    );
  };
  write(path, { extends: "./base" });
  write(join(root, "base.json"), { extends: "./tsconfig" });
  check();
  write(path, "{PRIVATE_MARKER");
  check();
  if (process.platform !== "win32") {
    rmSync(path);
    write(join(temp, "outside.json"), {});
    symlinkSync(join(temp, "outside.json"), path);
    check();
  }
}, 30000);

test("hoisted package exports and relative preset chains use the consumer configDir per app", () => {
  wiring();
  const name = "@workspace/settings";
  pkg(name, {
    exports: {
      "./profiles/*": {
        import: "./wrong.json",
        require: "./profiles/*.json",
        default: "./wrong.json",
      },
    },
  });
  write(join(folder(name), "profiles/bun.json"), { extends: "../base" });
  write(join(folder(name), "base.json"), {
    compilerOptions: { paths: { "@/*": ["${configDir}/src/*"] } },
  });
  for (const [app, fn] of [
    ["one", "jobs"],
    ["two", "mailer"],
  ] as const) {
    write(join(root, app, "tsconfig.json"), {
      extends: name + "/profiles/bun",
    });
    write(
      join(root, app, "src/plugin.ts"),
      "export {useJobs as apply} from '@absolutejs/queue';export {" +
        fn +
        " as make} from '@vendor/jobs'",
    );
    write(
      join(root, app, "main.ts"),
      "import {apply,make} from '@/plugin';apply({store:make()})",
    );
  }
  const result = cli("--queue", "--json");
  const checks = JSON.parse(result.out).checks;
  expect(checks.filter((c: { source?: unknown }) => c.source)).toMatchObject([
    { status: "ok", source: { file: "one/main.ts" } },
    { status: "fail", source: { file: "two/main.ts" } },
  ]);
  expect(checks.at(-1)).toMatchObject({
    status: "warn",
    label: "Inherited aliases",
  });
  expect(result.out).not.toContain("/source/partial");
});

test("installed defaults, tsconfig fields, nested dependencies and local overrides", () => {
  wiring();
  pkg("shared", { tsconfig: "./settings.json" });
  pkg("base");
  write(join(folder("base"), "tsconfig.json"), {
    compilerOptions: { paths: { "#db": ["./wrong"] } },
  });
  const inner = join(folder("shared"), "node_modules/base");
  write(join(inner, "package.json"), { name: "base", version: "2.0.0" });
  write(join(inner, "tsconfig.json"), {
    compilerOptions: { paths: { "#db": ["./db"] } },
  });
  write(join(folder("shared"), "settings.json"), { extends: "base" });
  write(join(root, "tsconfig.json"), {
    extends: "shared",
    compilerOptions: { baseUrl: "src" },
  });
  write(join(root, "src/db.ts"), "export {jobs as make} from '@vendor/jobs'");
  write(
    join(root, "src/wrong.ts"),
    "export {mailer as make} from '@vendor/jobs'",
  );
  write(
    join(root, "app.ts"),
    imports + "import {make} from '#db';apply({store:make()})",
  );
  const run = () => cli("--queue", "--json");
  expect(run().out).toContain("/source/preset");
  write(join(root, "tsconfig.json"), {
    extends: ["shared", "./override.json"],
    compilerOptions: { baseUrl: "src" },
  });
  write(join(root, "override.json"), {
    compilerOptions: { paths: { "#db": ["./wrong"] } },
  });
  const result = run();
  expect(result.code).toBe(1);
  expect(result.out).not.toContain("/source/preset");
});

test("linked workspace presets support explicit JSON subpaths without importing code", () => {
  wiring();
  const name = "@team/tsconfig",
    dir = join(temp, "packages/tsconfig");
  write(join(dir, "package.json"), { name, main: "index.js" });
  write(join(dir, "index.js"), "throw Error('PRIVATE_MARKER')");
  write(join(dir, "server.json"), {
    compilerOptions: { baseUrl: "${configDir}/src", paths: { "~/*": ["./*"] } },
  });
  mkdirSync(dirname(folder(name)), { recursive: true });
  symlinkSync(
    dir,
    folder(name),
    process.platform === "win32" ? "junction" : "dir",
  );
  write(join(root, "tsconfig.json"), { extends: name + "/server.json" });
  write(
    join(root, "src/options.ts"),
    "import {jobs} from '@vendor/jobs';export default {store:jobs()};",
  );
  write(
    join(root, "main.ts"),
    imports + "import opts from '~/options';apply(opts)",
  );
  const result = cli("--queue", "--json");
  expect(result.out).not.toContain("PRIVATE_MARKER");
  expect(
    JSON.parse(result.out).checks.find((c: { source?: unknown }) => c.source),
  ).toMatchObject({ status: "ok", source: { factory: "jobs" } });
});

test("blocked exports, escapes, missing packages and preset cycles stay incomplete", () => {
  wiring();
  pkg("private-config", { exports: { ".": "./public.json" } });
  write(join(folder("private-config"), "hidden.json"), {});
  pkg("escape", { tsconfig: "../outside.json" });
  write(join(temp, "node_modules/outside.json"), {});
  pkg("loop");
  write(join(folder("loop"), "tsconfig.json"), { extends: "loop" });
  const specs = ["private-config/hidden.json", "escape", "loop", "missing"];
  if (process.platform !== "win32") {
    pkg("linked");
    symlinkSync(
      join(temp, "node_modules/outside.json"),
      join(folder("linked"), "tsconfig.json"),
    );
    specs.push("linked");
  }
  for (const spec of specs) {
    write(join(root, "tsconfig.json"), { extends: spec });
    write(join(root, "main.ts"), imports + "apply({store:drivers.mailer()})");
    const run = cli("--queue", "--json");
    expect(run.code).toBe(0);
    expect(run.out).toContain("/source/partial");
  }
}, 20000);

function repairFixture() {
  wiring();
  pkg("@team/config");
  const path = join(folder("@team/config"), "tsconfig.json");
  const config = join(root, "tsconfig.json");
  const paths = {
    "@/*": ["${configDir}/src/*"],
    "~/other": ["${configDir}/missing", "${configDir}/src/other"],
  };
  write(path, { compilerOptions: { paths } });
  write(
    config,
    '{\r\n  // PRIVATE_MARKER\r\n  "extends": "@team/config",\r\n  "compilerOptions": {\r\n    "strict": true, // keep\r\n  },\r\n}\r\n',
  );
  write(
    join(root, "app.ts"),
    imports + "import {opts} from '@/settings';apply(opts)",
  );
  write(
    join(root, "src/settings.ts"),
    "import {jobs} from '@vendor/jobs';export const opts={store:jobs()};",
  );
  write(join(root, "src/other.ts"), "export const value=42;");
  return { config, path, paths };
}
test("focused repair previews the entire table and preserves JSONC, local fields and the original preset", () => {
  const { config, path } = repairFixture();
  const original = readFileSync(config, "utf8"),
    preset = readFileSync(path, "utf8");
  const args = ["--queue", "--fix", "--json"];
  expect(cli("--fix", "--json").out).not.toContain("compilerOptions");
  const preview = cli(...args, "--dry-run");
  expect(readFileSync(config, "utf8")).toBe(original);
  expect(preview.out).not.toContain("PRIVATE_MARKER");
  expect(JSON.parse(preview.out).repairs).toContainEqual(
    expect.objectContaining({
      status: "planned",
      target: "tsconfig.json",
      action: expect.stringContaining("~/other"),
    }),
  );
  const applied = cli(...args);
  expect(applied.code).toBe(0);
  expect(applied.out).not.toContain("/source/preset");
  const after = readFileSync(config, "utf8");
  expect(after).toContain("// PRIVATE_MARKER\r\n");
  expect(after).toContain('"strict": true, // keep\r\n');
  expect(after.replaceAll("\r\n", "")).not.toContain("\n");
  expect(Bun.JSONC.parse(after)).toEqual({
    extends: "@team/config",
    compilerOptions: {
      strict: true,
      paths: { "@/*": ["./src/*"], "~/other": ["./missing", "./src/other"] },
    },
  });
  expect(readFileSync(path, "utf8")).toBe(preset);
  expect(cli(...args).out).not.toContain("Add compilerOptions");
  expect(readFileSync(config, "utf8")).toBe(after);
  write(
    join(root, "probe.ts"),
    "import {value} from '~/other';console.log(value)",
  );
  const probe = Bun.spawnSync([process.execPath, "probe.ts"], { cwd: root });
  expect(probe.stdout.toString().trim()).toBe("42");
}, 30000);
test("materialize inherited baseUrl and paths in the app, without editing unrelated configs", () => {
  const { config, path } = repairFixture();
  write(path, {
    compilerOptions: { baseUrl: "${configDir}/src", paths: { "@/*": ["./*"] } },
  });
  write(config, { extends: "@team/config" });
  write(join(root, "other/tsconfig.json"), { extends: "@team/config" });
  const result = cli("--queue", "--fix", "--json");
  expect(result.code).toBe(0);
  expect(Bun.JSONC.parse(readFileSync(config, "utf8"))).toMatchObject({
    compilerOptions: { baseUrl: "src", paths: { "@/*": ["./*"] } },
  });
  expect(
    JSON.parse(readFileSync(join(root, "other/tsconfig.json"), "utf8")),
  ).toEqual({ extends: "@team/config" });
});
test("unsafe siblings, duplicate keys and hard links prevent materialization", () => {
  const { config, path, paths } = repairFixture();
  const run = () => {
    const original = readFileSync(config, "utf8");
    const result = cli("--queue", "--fix", "--json");
    expect(JSON.parse(result.out).repairs).toContainEqual(
      expect.objectContaining({ status: "skipped", target: "tsconfig.json" }),
    );
    expect(readFileSync(config, "utf8")).toBe(original);
  };
  write(path, {
    compilerOptions: { paths: { ...paths, "*": ["${configDir}/overrides/*"] } },
  });
  run();
  write(path, {
    compilerOptions: {
      paths: { ...paths, "~/unsafe": ["../outside"] },
    },
  });
  run();
  write(path, { compilerOptions: { paths } });
  write(
    config,
    '{"extends":"@team/config","compilerOptions":{},"compilerOptions":{}}',
  );
  run();
  write(config, { extends: "@team/config" });
  linkSync(config, join(root, "backup"));
  run();
}, 20000);

test("drift is read-only by default, focused, previewable and reconciled per alias", () => {
  const { config, path, paths } = repairFixture();
  const state = config + ".doctor.json";
  const args = ["--queue", "--fix", "--json"];
  expect(cli(...args, "--dry-run").out).toContain("Track inherited");
  expect(existsSync(state)).toBe(false);
  expect(cli(...args).code).toBe(0);
  const initial = readFileSync(state, "utf8");
  expect(initial).not.toContain("PRIVATE_MARKER");
  const local = readFileSync(config, "utf8").replace('"./missing"', '"./mine"');
  write(config, local);
  write(
    join(root, "replacement/settings.ts"),
    readFileSync(join(root, "src/settings.ts"), "utf8"),
  );
  write(path, {
    compilerOptions: {
      paths: {
        ...paths,
        "@/*": ["${configDir}/replacement/*"],
        "~/other": ["${configDir}/theirs"],
        "#extra": ["${configDir}/src/other"],
      },
    },
  });
  expect(cli("--queue", "--json").out).toContain("Preset drift");
  expect(cli("--all", "--json").out).toContain("Preset drift");
  expect(cli("--queue", "--metadata-only", "--json").out).not.toContain(
    "Preset drift",
  );
  expect(cli("--fix", "--json").out).not.toContain("Preset drift");
  expect(cli("--package", custom, "--fix", "--json").out).not.toContain(
    "Preset drift",
  );
  const preview = cli(...args, "--dry-run");
  expect(preview.out).toContain("Update @/*");
  expect(preview.out).toContain("Add #extra");
  expect(preview.out).toContain("local change");
  expect(preview.out).not.toContain("PRIVATE_MARKER");
  expect(readFileSync(config, "utf8")).toBe(local);
  expect(readFileSync(state, "utf8")).toBe(initial);
  const applied = cli(...args);
  expect(applied.code).toBe(0);
  expect(applied.out).toContain("applied");
  const after = readFileSync(config, "utf8");
  expect(after).toContain("// keep\r\n");
  expect(after).toContain("PRIVATE_MARKER");
  expect(Bun.JSONC.parse(after)).toMatchObject({
    compilerOptions: {
      paths: {
        "@/*": ["./replacement/*"],
        "~/other": ["./mine", "./src/other"],
        "#extra": ["./src/other"],
      },
    },
  });
  expect(cli(...args).out).not.toContain("applied");
  expect(readFileSync(config, "utf8")).toBe(after);
}, 30000);

test("remove unused aliases, retain possible uses and never recreate a local deletion", () => {
  const { config, path, paths } = repairFixture();
  const apply = () => cli("--queue", "--fix", "--json");
  expect(apply().code).toBe(0);
  write(path, {
    compilerOptions: {
      paths: { "@/*": paths["@/*"], "#new": ["${configDir}/src/new"] },
    },
  });
  expect(apply().out).toContain("Remove ~/other");
  const obj: any = Bun.JSONC.parse(readFileSync(config, "utf8"));
  expect(obj.compilerOptions.paths["~/other"]).toBeUndefined();
  delete obj.compilerOptions.paths["#new"];
  write(config, obj);
  write(path, {
    compilerOptions: { paths: { "#new": ["${configDir}/src/changed"] } },
  });
  const run = apply();
  expect(run.out).toContain("possibly in use");
  expect(run.out).toContain("local change");
  expect(JSON.parse(readFileSync(config, "utf8"))).toEqual(obj);
}, 20000);

test("failed post-update wiring restores config and baseline, and corrupt tracking cannot write", () => {
  const { config, path, paths } = repairFixture();
  const state = config + ".doctor.json",
    args = ["--queue", "--fix", "--json"];
  expect(cli(...args).code).toBe(0);
  const before = readFileSync(config, "utf8"),
    snapshot = readFileSync(state, "utf8");
  write(path, {
    compilerOptions: { paths: { ...paths, "@/*": ["${configDir}/broken/*"] } },
  });
  const run = cli(...args);
  expect(run.code).toBe(2);
  expect(run.out).toContain("reverted");
  expect(readFileSync(config, "utf8")).toBe(before);
  expect(readFileSync(state, "utf8")).toBe(snapshot);
  write(state, "{PRIVATE_MARKER");
  const invalid = cli(...args);
  expect(invalid.out).toContain("skipped");
  expect(invalid.out).not.toContain("PRIVATE_MARKER");
  expect(readFileSync(config, "utf8")).toBe(before);
}, 30000);

test("tracking an older matching config requires explicit focused opt-in", () => {
  const { config } = repairFixture();
  const state = config + ".doctor.json";
  const args = ["--queue", "--fix", "--json"];
  expect(cli(...args).code).toBe(0);
  rmSync(state);
  const original = readFileSync(config, "utf8");
  expect(cli("--track-aliases", "--fix").code).toBe(2);
  expect(cli(...args).code).toBe(0);
  expect(existsSync(state)).toBe(false);
  write(
    config,
    original
      .replace('"./missing"', '"./local"')
      .replace("./src/*", "./local/*"),
  );
  expect(cli(...args, "--track-aliases").out).toContain("skipped");
  expect(existsSync(state)).toBe(false);
  write(config, original);
  expect(cli(...args, "--track-aliases", "--dry-run").out).toContain("planned");
  expect(existsSync(state)).toBe(false);
  expect(cli(...args, "--track-aliases").code).toBe(0);
  expect(existsSync(state)).toBe(true);
  expect(readFileSync(config, "utf8")).toBe(original);
}, 30000);

test("partial adoption tracks only matching keys and never fills local gaps", () => {
  const { config, path, paths } = repairFixture();
  const args = ["--queue", "--fix", "--json"];
  const state = config + ".doctor.json";
  const customPaths = {
    "@/*": ["./src/*"],
    "~/other": ["./custom"],
    "#local": ["./mine"],
  };
  write(config, {
    extends: "@team/config",
    compilerOptions: { paths: customPaths },
  });
  write(path, {
    compilerOptions: {
      paths: { ...paths, "#missing": ["${configDir}/src/other"] },
    },
  });
  const before = readFileSync(config, "utf8");
  expect(cli(...args, "--track-aliases", "--dry-run").out).toContain(
    "Track matching aliases only: @/*",
  );
  expect(existsSync(state)).toBe(false);
  expect(cli(...args, "--track-aliases").code).toBe(0);
  expect(readFileSync(config, "utf8")).toEqual(before);
  expect(Object.keys(JSON.parse(readFileSync(state, "utf8")).paths)).toEqual([
    "@/*",
  ]);
  write(
    join(root, "next/settings.ts"),
    readFileSync(join(root, "src/settings.ts"), "utf8"),
  );
  write(path, {
    compilerOptions: {
      paths: {
        "@/*": ["${configDir}/next/*"],
        "~/other": ["${configDir}/changed"],
        "#missing": ["${configDir}/changed"],
        "#extra": ["${configDir}/new"],
      },
    },
  });
  expect(cli(...args).out).toContain("Update @/*");
  expect(
    JSON.parse(readFileSync(config, "utf8")).compilerOptions.paths,
  ).toEqual({ ...customPaths, "@/*": ["./next/*"] });
  expect(cli(...args).out).not.toContain("applied");
}, 30000);

test("removal guards follow assembled imports, include tests and preserve unknown loads", () => {
  const { config, path, paths } = repairFixture();
  const args = ["--queue", "--fix", "--json"];
  expect(cli(...args).code).toBe(0);
  write(path, { compilerOptions: { paths: { "@/*": paths["@/*"] } } });
  const before = readFileSync(config, "utf8");
  const file = join(root, "tests/only.test.ts");
  for (const code of [
    "const p='~' as const; import(p+'/other')",
    "const p='~/'; require.resolve(p + name)",
    "const p='~'; import(\u0060\u0024{p}/\u0024{name}\u0060)",
    "import('\\x7e/other')",
    "import(runtimeName)",
    "let path='./safe'; require(path)",
    "const x = ;",
    "import.meta.resolve(specifier)",
  ]) {
    write(file, code);
    expect(cli(...args).out).toContain("possibly in use");
    expect(readFileSync(config, "utf8")).toEqual(before);
  }
  write(file, "const p='./local/'; import(p+name)");
  expect(cli(...args).out).toContain("Remove ~/other");
}, 30000);

function explicitBindings(contract = 1) {
  install(custom);
  extend(custom, {
    implements: [
      adapter,
      { ...adapter, contract: "mail/sink", factory: "mailer" },
    ],
  });
  install(
    queue,
    {
      env: [
        {
          key: "ABS_PROVIDER_KEY",
          when: "providers.service",
          description: "private",
          secret: true,
        },
      ],
    },
    {
      absolutejs: {
        manifestContract: 2,
        doctorWiring: {
          contract,
          calls: { ".": ["configure"], "./server": ["configure"] },
          environment: { providers: "fromEnv" },
        },
      },
      exports: {
        ".": "./boom.js",
        "./server": "./boom.js",
        "./manifest.json": "./manifest.json",
      },
    },
  );
  extend(queue, {
    slots: {
      store,
      transport: {
        ...store,
        contract: "mail/sink",
        configPath: "transport",
        required: false,
      },
    },
    settings: {
      type: "object",
      properties: {
        size: { type: "integer", minimum: 1 },
        enabled: { type: "boolean" },
      },
    },
  });
}
const hostImports =
  "import {configure as configureHost} from '@absolutejs/queue/server'; import {fromEnv as select} from '@absolutejs/queue'; import * as d from '@vendor/jobs';";
test("explicit host bindings cover subpaths, optional slots, literal limits and selected environment keys", async () => {
  explicitBindings();
  write(
    join(root, "app.ts"),
    hostImports +
      "const list={service:{}};configureHost({store:d.jobs(),transport:d.mailer(),size:0,enabled:'PRIVATE_MARKER',providers:select(list)});throw Error('NEVER')",
  );
  const { runDiagnostics } = await import("../src/index.js");
  const inspect = (envKeys: string[]) =>
    runDiagnostics({ root, packages: [queue], envKeys });
  const report = await inspect([]);
  expect(
    report.checks.filter((c) => c.source?.kind === "slot").map((c) => c.status),
  ).toEqual(["ok", "ok"]);
  expect(
    report.checks
      .filter((c) => c.id.includes("/setting/"))
      .map((c) => c.status),
  ).toEqual(["warn", "warn"]);
  const key = queue + "/env/ABS_PROVIDER_KEY";
  expect(report.checks.find((c) => c.id === key)?.status).toBe("warn");
  expect(
    (await inspect(["ABS_PROVIDER_KEY"])).checks.find((c) => c.id === key)
      ?.status,
  ).toBe("ok");
  expect(JSON.stringify(report)).not.toContain("PRIVATE_MARKER");
  for (const options of [{ metadataOnly: true, packages: [queue] }, {}]) {
    const result = await runDiagnostics({ root, ...options, envKeys: [] });
    expect(result.checks.find((c) => c.id === key)?.status).toBe("skip");
    expect(result.checks.some((c) => c.source)).toBe(false);
  }
  write(
    join(root, "app.ts"),
    hostImports + "configureHost({transport:d.jobs(),size:1,enabled:true})",
  );
  const mismatch = await inspect([]);
  expect(mismatch.exitCode).toBe(1);
  expect(
    mismatch.checks.find((c) => c.source?.slot === "transport")?.status,
  ).toBe("fail");
  expect(
    mismatch.checks.some(
      (c) => c.id.endsWith("/store/default") && c.status === "warn",
    ),
  ).toBe(true);
  expect(mismatch.checks.some((c) => c.id.includes("/setting/"))).toBe(false);
});
test("dynamic and manual selections, custom environments and unsupported binding versions stay unverified", async () => {
  explicitBindings();
  const { runDiagnostics } = await import("../src/index.js");
  for (const expression of [
    "select({service:{}},customEnv)",
    "select(dynamic)",
    "select({other:{}})",
    "{service:{credentials:'PRIVATE_MARKER'}}",
    "unrelated({service:{}})",
    "select({...providers})",
  ]) {
    write(
      join(root, "app.ts"),
      hostImports +
        "configureHost({store:custom,providers:" +
        expression +
        "})",
    );
    const report = await runDiagnostics({ root, all: true, envKeys: [] });
    expect(
      report.checks.find((c) => c.label === "ABS_PROVIDER_KEY")?.status,
    ).toBe("skip");
    expect(JSON.stringify(report)).not.toContain("PRIVATE_MARKER");
  }
  explicitBindings(2);
  write(
    join(root, "app.ts"),
    hostImports +
      "configureHost({providers:select({service:{}}),transport:d.jobs()})",
  );
  const report = await runDiagnostics({ root, packages: [queue] });
  expect(
    report.checks.find((c) => c.label === "ABS_PROVIDER_KEY")?.status,
  ).toBe("skip");
  expect(report.checks.some((c) => c.source)).toBe(false);
});

test("self references count only as explicitly opted-in built-in factories", async () => {
  explicitBindings();
  extend(queue, {
    slots: {
      store: { ...store, known: [queue + "#owned", custom + "#mailer"] },
    },
  });
  const file = join(folder(queue), "package.json");
  const metadata = JSON.parse(readFileSync(file, "utf8"));
  const { runDiagnostics } = await import("../src/index.js");
  write(
    join(root, "index.ts"),
    "import {configure,owned} from '@absolutejs/queue';configure({store:owned(db)})",
  );
  const inspect = async () =>
    (await runDiagnostics({ root, packages: [queue] })).checks.find(
      (c) => c.source?.kind === "slot",
    );
  expect((await inspect())?.status).toBe("skip");
  metadata.absolutejs.doctorWiring.builtInFactories = true;
  write(file, metadata);
  expect((await inspect())?.status).toBe("ok");
  write(
    join(root, "index.ts"),
    hostImports + "configureHost({store:d.mailer()})",
  );
  expect((await inspect())?.status).toBe("fail");
});

function selfFixture() {
  const rule = {
    path: "./store",
    name: "build",
    slot: "store",
    strings: ["bucket"],
    clients: ["client"],
    envFallback: { ACCESS: ["token", "api"] },
  };
  const metadata = {
    manifestContract: 2,
    doctorWiring: { contract: 1, self: [rule] },
  };
  install(
    queue,
    {},
    {
      absolutejs: metadata,
      exports: {
        ".": "./boom.js",
        "./store": "./boom.js",
        "./manifest.json": "./manifest.json",
      },
      peerDependencies: { driver: "^1" },
      peerDependenciesMeta: { driver: { optional: true } },
    },
  );
  extend(queue, {
    slots: { store: { ...store, configPath: "$self" } },
    implements: [
      {
        ...adapter,
        factory: "build",
        from: queue + "/store",
        requires: {
          env: [{ key: "ACCESS", description: "Default token", secret: true }],
          peers: [{ name: "driver", range: "^1" }],
        },
        settings: {
          type: "object",
          properties: {
            mode: { type: "integer", minimum: 0 },
            level: { anyOf: [{ const: "one" }, { const: "two" }] },
          },
        },
      },
    ],
  });
  return metadata;
}
test("self factories scope optional peers and fallback keys without running the app", async () => {
  selfFixture();
  const { runDiagnostics } = await import("../src/index.js");
  const inspect = (extra: object = {}) =>
    runDiagnostics({ root, packages: [queue], envKeys: [], ...extra });
  const source = (body: string) =>
    write(
      join(root, "main.ts"),
      "import {build as selected} from '@absolutejs/queue/store';" +
        body +
        ";throw Error('NEVER')",
    );
  const state = (report: Awaited<ReturnType<typeof inspect>>, suffix: string) =>
    report.checks.find((c) => c.id.endsWith("/" + suffix))?.status;
  source(
    "const opts={bucket:'PRIVATE_MARKER',client:client(),level:'PRIVATE_MARKER',mode:-1};selected(opts)",
  );
  for (const report of [
    await inspect({ metadataOnly: true }),
    await inspect({ packages: [] }),
  ]) {
    expect(state(report, "peer/driver")).toBe("skip");
    expect(state(report, "env/ACCESS")).toBe("skip");
    expect(report.checks.some((c) => c.source)).toBe(false);
  }
  const missing = await inspect();
  expect(missing.exitCode).toBe(1);
  expect(state(missing, "peer/driver")).toBe("fail");
  expect(state(missing, "env/ACCESS")).toBe("warn");
  expect(state(missing, "setting/mode")).toBe("warn");
  expect(state(missing, "setting/level")).toBe("warn");
  expect(
    missing.checks.filter((c) => c.id.endsWith("peer/driver")),
  ).toHaveLength(1);
  expect(JSON.stringify(missing)).not.toContain("PRIVATE_MARKER");
  expect(missing.checks.find((c) => c.source)?.source).toMatchObject({
    kind: "slot",
    slot: "store",
    factory: "build",
  });
  pkg("driver", { version: "2.0.0" });
  expect(state(await inspect(), "peer/driver")).toBe("fail");
  pkg("driver");
  expect(state(await inspect({ envKeys: ["ACCESS"] }), "env/ACCESS")).toBe(
    "ok",
  );
  source(
    "selected({client:db,bucket:'ok',token:'PRIVATE_MARKER',mode:0,level:'one'})",
  );
  const valid = await inspect({ packages: [], all: true });
  expect(valid.exitCode).toBe(0);
  expect(state(valid, "env/ACCESS")).toBe("skip");
  expect(valid.checks.some((c) => c.id.includes("/setting/"))).toBe(false);
  expect(JSON.stringify(valid)).not.toContain("PRIVATE_MARKER");
  source("selected({bucket:'  ',client:null})");
  const bad = await inspect();
  expect(bad.exitCode).toBe(1);
  expect(bad.checks.find((c) => c.source)?.detail).toContain("client needs");
  source("selected({...unknown})");
  const dynamic = await inspect();
  expect(dynamic.exitCode).toBe(0);
  expect(state(dynamic, "env/ACCESS")).toBe("skip");
  expect(dynamic.checks.find((c) => c.source)?.status).toBe("skip");
  source("selected()");
  expect((await inspect()).exitCode).toBe(1);
  source("void 0");
  expect(state(await inspect(), "peer/driver")).toBe("ok");
}, 15000);

test("self rules reject undeclared slots, other packages, duplicates and unsupported contracts", async () => {
  const metadata = selfFixture();
  const file = join(folder(queue), "package.json");
  const original = JSON.parse(readFileSync(file, "utf8"));
  write(
    join(root, "app.ts"),
    "import {build} from '@absolutejs/queue/store';build({})",
  );
  const rule = metadata.doctorWiring.self[0]!;
  const { runDiagnostics } = await import("../src/index.js");
  for (const self of [
    [rule, rule],
    [{ ...rule, path: "../other" }],
    [{ ...rule, slot: "invalid" }],
    [{ ...rule, name: "bad\nname" }],
    [{ ...rule, strings: "invalid" }],
  ]) {
    write(file, {
      ...original,
      absolutejs: { manifestContract: 2, doctorWiring: { contract: 1, self } },
    });
    const report = await runDiagnostics({
      root,
      packages: [queue],
      envKeys: [],
    });
    expect(report.checks.some((c) => c.source?.kind === "slot")).toBe(false);
  }
});

test("standalone host checks external constructors separately from required inputs", async () => {
  const { runDiagnostics } = await import("../src/index.js");
  const absolutejs = (options: object) => ({
    manifestContract: 2,
    doctorWiring: { contract: 1, ...options },
  });
  install(
    queue,
    {},
    {
      absolutejs: absolutejs({
        standaloneSlots: ["store"],
        calls: { ".": ["start"] },
        inputs: { start: { store: "backend" } },
      }),
    },
  );
  extend(queue, { slots: { store: { ...store, configPath: "$self" } } });
  install(
    custom,
    {},
    {
      absolutejs: absolutejs({
        self: [
          {
            name: "jobs",
            path: ".",
            strings: ["token"],
            alternativeLists: { token: "tokens" },
            optionalCallbacks: ["send"],
          },
        ],
      }),
    },
  );
  extend(custom, {
    implements: [
      {
        ...adapter,
        requires: {
          env: [{ key: "ACCESS", secret: true, description: "Credential" }],
        },
      },
    ],
  });
  const inspect = async (code: string, options: object = {}) => {
    write(
      join(root, "main.ts"),
      "import {jobs as make} from '@vendor/jobs';import {start} from '@absolutejs/queue';" +
        code +
        ";throw Error('NEVER')",
    );
    const r = await runDiagnostics({
      root,
      packages: [queue],
      envKeys: [],
      ...options,
    });
    expect(JSON.stringify(r)).not.toContain("PRIVATE_MARKER");
    return r.checks;
  };
  const valid = await inspect(
    "const backend=make({tokens:['PRIVATE_MARKER'],send:async()=>{}});start({backend})",
  );
  expect(valid.filter((c) => c.source).map((c) => c.status)).toEqual([
    "ok",
    "ok",
  ]);
  expect(valid.some((c) => c.id.endsWith("/env/ACCESS"))).toBe(false);
  for (const code of [
    "make(null)",
    "make({tokens:[]})",
    "make({token:'',tokens:[' ']})",
    "make({token:'ok',send:1})",
    "start()",
    "start({backend:null})",
    "start({backend:[]})",
    "start({backend:1})",
  ]) {
    expect((await inspect(code)).some((c) => c.status === "fail")).toBe(true);
  }
  for (const code of [
    "make({tokens:dynamic})",
    "make({...dynamic})",
    "start({backend:custom()})",
  ]) {
    expect((await inspect(code)).find((c) => c.source)?.status).toBe("skip");
  }
  const read = "make({token:process.env.ACCESS})";
  expect(
    (await inspect(read)).find((c) => c.id.endsWith("/env/ACCESS"))?.status,
  ).toBe("warn");
  expect(
    (await inspect(read, { envKeys: ["ACCESS"] })).find((c) =>
      c.id.endsWith("/env/ACCESS"),
    )?.status,
  ).toBe("ok");
  expect(
    (await inspect("function f(process){" + read + "}")).some((c) =>
      c.id.endsWith("/env/ACCESS"),
    ),
  ).toBe(false);
  expect(
    (await inspect(read, { metadataOnly: true })).some((c) => c.source),
  ).toBe(false);
  expect(
    (
      await inspect("make({token:'ok',tokens:[]})", { all: true, packages: [] })
    ).filter((c) => c.source),
  ).toHaveLength(1);
  extend(custom, { implements: [{ ...adapter, contract: "wrong/contract" }] });
  expect(
    (await inspect("start({backend:make({token:'ok'})})")).find((c) => c.source)
      ?.status,
  ).toBe("fail");
}, 20000);

test("production framework review stays in the framework host and read-only", async () => {
  const { parseDoctorArgs } = await import("../src/index.js");
  const flags = ["--framework-only", "--production"];
  expect(parseDoctorArgs(flags, "framework")).toMatchObject({
    production: true,
    includeFramework: true,
    frameworkOnly: true,
    packages: [],
  });
  expect(() => parseDoctorArgs(flags, "standalone")).toThrow();
  for (const flag of [
    "--fix",
    "--types",
    "--metadata-only",
    "--all",
    "--list",
    "--deploy",
  ])
    expect(() => parseDoctorArgs([...flags, flag], "framework")).toThrow();
});

test("production review is opt-in, scoped, bounded and read-only", async () => {
  const { parseDoctorArgs, runDiagnostics } = await import("../src/index.js");
  for (const host of ["standalone", "framework"] as const) {
    expect(parseDoctorArgs(["--production", "--queue"], host).production).toBe(
      true,
    );
    expect(parseDoctorArgs(["--all", "--production"], host).production).toBe(
      true,
    );
    for (const args of [
      [],
      ["--queue", "--metadata-only"],
      ["--queue", "--build"],
      ["--queue", "--list"],
    ])
      expect(() => parseDoctorArgs(["--production", ...args], host)).toThrow();
  }
  install(
    queue,
    {},
    {
      absolutejs: {
        manifestContract: 2,
        doctorWiring: {
          contract: 1,
          calls: { ".": ["start"] },
          inputs: { start: { store: "backend" } },
          productionFlags: { start: ["unsafe", "unsafe", "bad-field", 7] },
          self: [
            { path: ".", name: "memory", slot: "store", ephemeral: true },
            {
              path: ".",
              name: "dbStore",
              slot: "store",
              clients: ["db"],
              migrationExport: "dbSchema",
            },
            {
              path: ".",
              name: "other",
              slot: "store",
              ephemeral: "yes",
              migrationExport: "PRIVATE_MARKER()",
            },
          ],
        },
      },
    },
  );
  extend(queue, {
    slots: {
      store: { ...store, known: [queue + "#memory"], configPath: "$self" },
    },
  });
  const setup =
    "import {memory as temp,start,dbStore,other} from '@absolutejs/queue';";
  const src = join(root, "main.ts");
  write(join(root, "tests", "sample.ts"), setup + "temp()");
  write(join(root, "other.spec.ts"), setup + "temp()");
  const inspect = async (code: string, extra: object = {}) => {
    write(src, setup + code + ";throw Error('NEVER')");
    const report = await runDiagnostics({
      root,
      packages: [queue],
      production: true,
      ...extra,
    });
    expect(JSON.stringify(report)).not.toContain("PRIVATE_MARKER");
    return report;
  };
  const code = "start({unsafe:true,backend:temp()})";
  for (const mode of [
    { production: false },
    { metadataOnly: true },
    { packages: [] },
  ]) {
    expect(
      (await inspect(code, mode)).checks.some((c) => c.status === "warn"),
    ).toBe(false);
  }
  for (const branch of [
    "if(process.env.NODE_ENV!=='production'){" + code + "}",
    "Bun.env.NODE_ENV==='development'&&temp()",
    "'production'===process.env.NODE_ENV || temp()",
    "process.env.NODE_ENV==='production'?other():temp()",
  ])
    expect(
      (await inspect(branch)).checks.some((c) => c.status === "warn"),
    ).toBe(false);
  for (const branch of [
    "if(process.env.NODE_ENV==='production')temp()",
    "function f(process){if(process.env.NODE_ENV!=='production')temp()}",
    "if(dynamic)temp()",
    "process.env.NODE_ENV!=='production'||temp()",
    "Bun.env.NODE_ENV==='production'?temp():other()",
  ])
    expect(
      (await inspect(branch)).checks.some((c) => c.status === "warn"),
    ).toBe(true);
  const review = await inspect(code);
  expect(review.exitCode).toBe(0);
  const warnings = review.checks.filter((c) => c.status === "warn");
  expect(warnings).toHaveLength(2);
  expect(warnings.some((c) => c.source?.factory === "memory")).toBe(true);
  expect(warnings.every((c) => !c.proposal)).toBe(true);
  expect(
    (await inspect("start({unsafe:false,backend:other()})")).checks.some(
      (c) => c.status === "warn",
    ),
  ).toBe(false);
  const dynamic = await inspect("dbStore({db:make()})");
  expect(dynamic.checks.find((c) => c.source)?.detail).toContain("dbSchema");
  expect(dynamic.checks.find((c) => c.source)?.status).toBe("skip");
  for (const value of ["[]", "undefined", "null", "'PRIVATE_MARKER'"])
    expect((await inspect("dbStore({db:" + value + "})")).exitCode).toBe(1);
  expect(
    (await inspect("function f(undefined){dbStore({db:undefined})}")).exitCode,
  ).toBe(0);
}, 20000);

test("only declared receiver methods accept adapter values through module aliases", async () => {
  const { runDiagnostics } = await import("../src/index.js");
  install(
    queue,
    {},
    {
      absolutejs: {
        manifestContract: 2,
        doctorWiring: {
          contract: 1,
          calls: { ".": ["make"] },
          methods: {
            make: {
              attach: { slot: "store", argument: 1, fields: true },
              bad: { slot: "store", argument: -1 },
            },
          },
        },
      },
    },
  );
  extend(queue, { slots: { store: { ...store, configPath: "$self" } } });
  install(custom);
  extend(custom, {
    implements: [
      {
        ...adapter,
        requires: {},
        wiring: { code: "jobs", imports: [{ from: custom, names: ["jobs"] }] },
      },
    ],
  });
  write(
    join(root, "api.ts"),
    "export {jobs as value} from '@vendor/jobs';import {make} from '@absolutejs/queue';export const engine=make({})",
  );
  write(
    join(root, "index.ts"),
    "import {engine as e,value} from './api';const alias=e;alias.attach('PRIVATE_MARKER',{a:value,b:value()});e.bad();other.attach();{const e=unknown();e.attach()}",
  );
  const r = await runDiagnostics({ root, packages: [queue], envKeys: [] });
  expect(JSON.stringify(r)).not.toContain("PRIVATE_MARKER");
  expect(
    r.checks.filter((c) => c.source?.slot === "store").map((c) => c.status),
  ).toEqual(["ok", "fail"]);

  write(
    join(root, "index.ts"),
    "import {jobs as sink} from '@vendor/jobs';sink(event)",
  );
  const result = await runDiagnostics({
    root,
    packages: [custom],
    envKeys: [],
  });
  expect(
    result.checks
      .filter((c) => c.source?.factory === "jobs")
      .map((c) => c.status),
  ).toEqual(["skip"]);
});

test("fresh local evidence for one declared package only", async () => {
  const { parseDoctorArgs, runDiagnostics } = await import("../src/index.js");
  const flags = ["--queue", "--evidence", "report.json"];
  for (const host of ["framework", "standalone"] as const) {
    expect(parseDoctorArgs(flags, host).evidence).toBe("report.json");
    for (const arg of [
      "--fix",
      "--metadata-only",
      "--all",
      "--list",
      "--build",
      "--evidence",
      "--another",
    ])
      expect(() => parseDoctorArgs([...flags, arg], host)).toThrow();
  }
  const read = async () =>
    (
      await runDiagnostics({ root, packages: [queue], evidence: "report.json" })
    ).checks.find((c) => c.id.endsWith("/evidence/roundtrip"));
  const file = join(root, "report.json");
  const data = {
    kind: "replica-roundtrip",
    package: queue,
    contract: 1,
    observedAt: Date.now(),
    expected: 1,
    received: 1,
    remoteRuntimes: 1,
    unexpected: 0,
    duplicates: 0,
    outcome: "complete",
  };
  write(file, data);
  expect((await read())?.status).toBe("fail");
  install(
    queue,
    {},
    {
      absolutejs: {
        manifestContract: 2,
        doctorWiring: { contract: 1, evidence: "replica-roundtrip" },
      },
    },
  );
  expect((await read())?.status).toBe("ok");
  for (const change of [
    { observedAt: 0 },
    { outcome: "PRIVATE_MARKER" },
    { received: -1 },
    { duplicates: 1 },
    { unexpected: 1 },
    { contract: 2 },
  ]) {
    write(file, { ...data, ...change });
    const check = await read();
    expect(check?.status).toBe("fail");
    expect(JSON.stringify(check)).not.toContain("PRIVATE_MARKER");
  }
  write(file, "{");
  expect((await read())?.status).toBe("fail");
});
test("pipeline checks use the declared options argument and ignore unknown spreads", async () => {
  const { runDiagnostics } = await import("../src/index.js");
  install(
    queue,
    {},
    {
      absolutejs: {
        manifestContract: 2,
        doctorWiring: {
          contract: 1,
          calls: { ".": ["load"] },
          optionsArgument: { load: 1 },
          pipeline: {
            slot: "store",
            callbacks: ["search", "extract"],
            alternatives: [["extract", "search"]],
            capability: "read",
          },
        },
      },
    },
  );
  extend(queue, { slots: { store: { ...store, required: false } } });
  const status = async (args: string) => {
    write(
      join(root, "main.ts"),
      "import {load} from '@absolutejs/queue';load(" + args + ")",
    );
    return (await runDiagnostics({ root, packages: [queue] })).checks.find(
      (c) => c.id.endsWith("/pipeline"),
    )?.status;
  };
  expect(await status("{search:1},{}")).toBe("warn");
  expect(await status("{},{search:1}")).toBe("fail");
  expect(await status("{},{...deps}")).toBe("skip");
  expect(await status("{},{search:()=>[],extract:()=>1}")).toBe("ok");
});

test("committed delivery requires every ready client, independent readback and cleanup", async () => {
  const { runDiagnostics } = await import("../src/index.js");
  const report = {
    contract: 1,
    package: queue,
    kind: "committed-delivery",
    outcome: "complete",
    observedAt: Date.now(),
    ready: 2,
    expected: 2,
    delivered: 2,
    committed: true,
    cleanup: "verified",
  };
  const read = async (change: object) => {
    write(join(root, "delivery.json"), { ...report, ...change });
    const result = await runDiagnostics({
      root,
      packages: [queue],
      evidence: "delivery.json",
    });
    expect(JSON.stringify(result)).not.toContain("PRIVATE_MARKER");
    return result.checks.find((c) => c.id.endsWith("/evidence/delivery"))
      ?.status;
  };
  install(
    queue,
    {},
    {
      absolutejs: {
        manifestContract: 2,
        doctorWiring: {
          contract: 1,
          evidence: "replica-roundtrip",
          deliveryEvidence: "committed-delivery",
        },
      },
    },
  );
  expect(await read({})).toBe("ok");
  for (const change of [
    { cleanup: "unverified" },
    { cleanup: "unnecessary" },
    { outcome: "aborted" },
    { outcome: "timeout" },
    { outcome: "PRIVATE_MARKER" },
    { expected: 0 },
    { expected: 33 },
    { delivered: 1 },
    { delivered: -1 },
    { ready: 1 },
    { committed: false },
    { observedAt: 0 },
    { committed: "true" },
    { cleanup: "PRIVATE_MARKER" },
  ]) {
    expect(await read(change)).toBe("fail");
  }
});

test("managed observability checks compare aliases across files without running code or printing credentials", () => {
  const name = "@absolutejs/observability";
  install(name);
  project({ dependencies: { [name]: "*" } });
  write(
    join(root, "client.ts"),
    "import {createManagedObservability as start} from '@absolutejs/observability'; start({project:'6756f6d7-8e09-4ef9-b445-ed07092748ac', maskAllInputs:false});throw Error('not executed')",
  );
  write(
    join(root, "server.ts"),
    "import {createManagedObservabilityRelay as server} from '@absolutejs/observability/elysia';server({project:'874e7e96-fd31-4182-af85-534661c9ba6d',token:'PRIVATE_VALUE',endpoint:'https://example.invalid'});",
  );
  const scan = cli("--observability", "--production", "--json");
  expect(scan.code).toBe(1);
  expect(scan.out).toContain("No declared relay matches");
  expect(scan.out).toContain("Enable input masking");
  expect(scan.out).not.toContain("PRIVATE_VALUE");
  expect(scan.out).not.toContain("6756f6d7");
  expect(cli("--observability", "--metadata-only", "--json").code).toBe(0);
  expect(cli("--json").code).toBe(0);
  write(
    join(root, "server.ts"),
    "import {createManagedObservabilityRelay} from '@absolutejs/observability/elysia';createManagedObservabilityRelay(settings)",
  );
  expect(cli("--observability", "--json").out).toContain(
    "Dynamic relay configuration",
  );
}, 30000);
test("metrics registration and protected dashboards use resolved imports", () => {
  const name = "@absolutejs/metrics";
  install(name);
  project({ dependencies: { [name]: "*" } });
  write(
    join(root, "server.ts"),
    "import {metricsPlugin,createMetricsRegistry} from '@absolutejs/metrics';const registry=createMetricsRegistry();registry.register('worker',false);metricsPlugin({registry,computeDashboard:true});",
  );
  const result = cli("--metrics", "--production", "--json");
  expect(result.code).toBe(1);
  expect(result.out).toContain("callable metrics collector");
  expect(result.out).toContain("authorize");
  write(
    join(root, "server.ts"),
    "import {metricsPlugin,createMetricsRegistry} from '@absolutejs/metrics';const registry=createMetricsRegistry();registry.register('worker',()=>[]);metricsPlugin({registry,computeDashboard:true,authorize:()=>false});",
  );
  expect(cli("--metrics", "--production", "--json").code).toBe(0);
}, 30000);

test("renewal worker reports reject leaked fields and alert on stalled collection", async () => {
  const { runDiagnostics } = await import("../src/index.js");
  const name = "@absolutejs/commerce";
  project({ dependencies: { [name]: "*" } });
  install(
    name,
    {},
    {
      absolutejs: {
        manifestContract: 2,
        doctorWiring: {
          contract: 1,
          evidence: "checkout-reconciliation",
          renewalEvidence: "renewal-worker",
        },
      },
    },
  );
  const read = async (change: object) => {
    write(join(root, "worker.json"), {
      contract: 1,
      package: name,
      kind: "renewal-worker",
      observedAt: Date.now(),
      stalled: false,
      incomplete: false,
      reviews: 0,
      overdue: 0,
      windows: 0,
      expired: 0,
      ...change,
    });
    const result = await runDiagnostics({
      root,
      packages: [name],
      evidence: "worker.json",
    });
    expect(JSON.stringify(result)).not.toContain("PRIVATE_MARKER");
    return result.checks.find((c) => c.id.endsWith("/evidence/renewal-worker"));
  };
  expect((await read({}))?.status).toBe("ok");
  expect((await read({ windows: 1 }))?.status).toBe("warn");
  for (const change of [
    { stalled: true },
    { overdue: 3 },
    { expired: 1 },
    { incomplete: true },
    { reviews: 1 },
    { ownerKey: "PRIVATE_MARKER" },
    { observedAt: 0 },
    { windows: -1 },
  ]) {
    expect((await read(change))?.status).toBe("fail");
  }
  expect((await read({ expired: 1, windows: 1 }))?.detail).toContain("Restore");
});

test("duplicate Runtime installations break nominal cancellation even with matching versions", async () => {
  const { runDiagnostics } = await import("../src/index.js");
  const runtime = "@absolutejs/agent-runtime",
    execution = "@absolutejs/execution",
    agent = "@absolutejs/agent";
  project({
    dependencies: {
      [runtime]: "0.4.0",
      [execution]: "0.17.1",
      [agent]: "0.45.0",
    },
  });
  install(runtime, {}, { version: "0.4.0" });
  install(execution, {}, { version: "0.17.1" });
  install(agent, {}, { version: "0.45.0" });
  const split = async () =>
    (await runDiagnostics({ root, packages: [agent] })).checks.find(
      (c) => c.label === "Shared Agent Runtime",
    );
  expect(await split()).toBeUndefined();
  write(join(folder(agent), "node_modules", runtime, "package.json"), {
    name: runtime,
    version: "0.4.0",
  });
  expect((await split())?.status).toBe("fail");
});
test("Sandbox actions under Agent reject unsafe process fields and never disclose arguments", async () => {
  const { runDiagnostics } = await import("../src/index.js");
  const name = "@absolutejs/agent";
  project({ dependencies: { [name]: "0.46.0" } });
  install(name, {}, { version: "0.46.0" });
  write(
    join(root, "main.ts"),
    `import {createAgentSandbox} from "@absolutejs/agent/sandbox"
 const broker=createAgentSandbox(opts)
 broker.execute({grant:{capabilities:[{id:"same",kind:"http",origins:["https://*.example.org"]},{id:"same",kind:"process",argumentPrefixes:[]}]},action:{kind:"process",credentials:{key:"PRIVATE_MARKER"}}})`,
  );
  const check = (
    await runDiagnostics({ root, packages: [name], production: true })
  ).checks.find((c) => c.label === "createAgentSandbox.execute");
  expect(check?.status).toBe("fail");
  expect(check?.detail).toContain("process credentials");
  expect(check?.detail).toContain("unique capability");
  expect(JSON.stringify(check)).not.toContain("PRIVATE_MARKER");
});

test("browser health is optional and incompatible versions are visible", () => {
  const name = "@absolutejs/browser-session",
    peer = "@absolutejs/health";
  project({ dependencies: { [name]: "0.2.5" } });
  install(
    name,
    {},
    {
      version: "0.2.5",
      peerDependencies: { [peer]: ">=0.6.0 <0.8.0" },
      peerDependenciesMeta: { [peer]: { optional: true } },
    },
  );
  const status = () => diagnose({ root }).checks.at(-1)?.status;
  expect(status()).toBe("skip");
  pkg(peer, { version: "0.7.0" });
  expect(status()).toBe("ok");
  pkg(peer, { version: "0.8.0" });
  expect(status()).toBe("warn");
});
test("Ubuntu adapter requires compatible vulnerability and OSV packages", () => {
  const name = "@absolutejs/vulnerabilities-ubuntu",
    feed = "@absolutejs/vulnerabilities",
    osv = "@absolutejs/vulnerabilities-osv";
  project({ dependencies: { [name]: "0.1.10" } });
  install(
    name,
    {},
    {
      version: "0.1.10",
      peerDependencies: { [feed]: ">=0.14.0 <0.18.0", [osv]: ">=0.1.8 <0.2.0" },
    },
  );
  pkg(feed, { version: "0.17.10" });
  expect(diagnose({ root }).exitCode).toBe(1);
  pkg(osv, { version: "0.1.14" });
  expect(diagnose({ root }).exitCode).toBe(0);
  pkg(osv, { version: "0.2.0" });
  expect(diagnose({ root }).exitCode).toBe(1);
});
