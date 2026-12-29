import { runDiagnostics, diagnose } from "@absolutejs/doctor";
import {
  readFileSync,
  writeFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  cpSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { minVersion, satisfies } from "semver";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const {
  contracts,
  examples,
  inventory,
  staged,
  providers: expectedProviders,
} = read("data.json");
const suite = mkdtempSync(join(tmpdir(), "doctor-pin-checks-"));
const root = join(suite, "consumer");
const pinData = read(join(staged, "pins.json"));
const pkg = (path) => "@absolutejs/" + path.split("/")[0];
function object(key, value) {
  return key.split(".").reduceRight((v, k) => "{" + k + ":" + v + "}", value);
}
const tests = contracts.map(([path, api, version, fields]) => {
  const key = Object.keys(fields)[0];
  assert.equal(pinData[pkg(path)].version, version);
  return [path, api, object(key, "null")];
});
tests.push(...examples.map(([path, api, , bad]) => [path, api, bad]));
tests.push(
  ["agent-exchange-microsoft", "createMicrosoftGraphOAuthProvider", "'common'"],
  ["agent-exchange-google", "GOOGLE_GMAIL_OAUTH_PROVIDER", ""],
  [
    "agent-exchange-destinations",
    "createAgentExchangeDestinationRegistry",
    "[{}]",
  ],
);
const tested = new Set();
let peers = 0,
  peerPackages = 0;
try {
  const deps = {};
  for (const { pkg: short, version } of inventory) {
    const name = pkg(short),
      dir = join(staged, "node_modules", name);
    const meta = read(join(dir, "package.json"));
    assert.equal(meta.name, name);
    assert.equal(meta.version, version);
    deps[name] = version;
    cpSync(dir, join(root, "node_modules", name), { recursive: true });
    const manifest = read(join(dir, meta.exports["./manifest.json"]));
    const ranges = {
      ...Object.fromEntries(
        (manifest.requires?.peers ?? []).map(({ name, range }) => [
          name,
          range,
        ]),
      ),
      ...meta.peerDependencies,
    };
    if (!Object.keys(ranges).length) continue;
    peerPackages++;
    for (const mode of ["missing", "supported", "incompatible"]) {
      const project = join(suite, "peers", short, mode);
      const target = join(project, "node_modules", name);
      cpSync(dir, target, { recursive: true });
      writeFileSync(
        join(project, "package.json"),
        JSON.stringify({ dependencies: { [name]: version } }),
      );
      const expected = {};
      for (const [peer, range] of Object.entries(ranges)) {
        const optional = meta.peerDependenciesMeta?.[peer]?.optional === true;
        if (mode === "missing") {
          expected[peer] = optional ? "skip" : "fail";
          continue;
        }
        const supported = mode === "supported";
        const version = supported
          ? minVersion(range)?.version
          : ["0.0.0", "9999.0.0", "0.0.0-alpha.0"].find(
              (v) => !satisfies(v, range),
            );
        assert(version, name + " " + peer + " " + range);
        const peerDir = join(project, "node_modules", peer);
        mkdirSync(peerDir, { recursive: true });
        writeFileSync(
          join(peerDir, "package.json"),
          JSON.stringify({ name: peer, version }),
        );
        expected[peer] = supported ? "ok" : optional ? "warn" : "fail";
      }
      const result = diagnose({ root: project, envKeys: [] });
      for (const [peer, status] of Object.entries(expected)) {
        const actual = result.checks.find(
          (c) => c.id === name + "/peer/" + peer,
        );
        assert.equal(
          actual?.status,
          status,
          short + " " + peer + " " + mode + " " + actual?.detail,
        );
        peers++;
      }
    }
  }
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ dependencies: deps }),
  );
  const metadata = diagnose({ root, envKeys: [] });
  assert.equal(
    metadata.checks.filter(
      (c) => c.id.endsWith("/manifest") && c.status === "ok",
    ).length,
    inventory.length,
  );
  for (const name of ["bvm", "angular-check", "vue-check", "doctor"]) {
    const row = metadata.checks.find(
      (c) => c.package === pkg(name) && c.id.includes("/cli/"),
    );
    assert.equal(row?.status, "ok", name);
    tested.add(pkg(name));
  }
  for (let i = 0; i < tests.length; i += 6) {
    const batch = tests.slice(i, i + 6);
    const packages = [...new Set(batch.map(([path]) => pkg(path)))];
    const code = batch
      .map(
        ([path, api, bad], j) =>
          `import {${api} as f${j}} from "@absolutejs/${path}";f${j}(${bad});`,
      )
      .join("\n");
    writeFileSync(
      join(root, "app.ts"),
      code + '\nthrow Error("NEVER_EXECUTE")',
    );
    const { checks } = await runDiagnostics({
      root,
      packages,
      envKeys: [],
      production: true,
    });
    assert(!JSON.stringify(checks).includes("PRIVATE_MARKER"));
    for (const [path, api] of batch) {
      const found = checks.filter(
        (c) =>
          c.package === pkg(path) &&
          c.source?.from === "@absolutejs/" + path &&
          c.source.factory === api,
      );
      assert(
        found.some((c) => c.status === "fail"),
        path + " " + api + " " + found.map((c) => c.status),
      );
      tested.add(pkg(path));
    }
  }
  const providers = metadata.packages.filter(
    (p) => p.provider?.state === "ready",
  );
  assert.deepEqual(providers.map((p) => p.name).sort(), expectedProviders);
  for (const p of providers) tested.add(p.name);
  assert.deepEqual([...tested].sort(), Object.keys(deps).sort());
  console.log(
    "Verified",
    inventory.length,
    "manifests,",
    tests.length,
    "broken calls, four CLIs and",
    peers,
    "peer outcomes for",
    peerPackages,
    "packages",
  );
} finally {
  rmSync(suite, { recursive: true, force: true });
}
