import installations from "../tests/provider-installations.json";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import audits from "../docs/completeness.json";
import coverage from "../docs/coverage.json";
import releases from "../docs/provider-releases.json";
import integrations from "../docs/integration-exports.json";
import cases from "../tests/provider-cases.json";

export const providerTable = join(
  import.meta.dir,
  "../docs/provider-releases.md",
);
type Release = {
  version: string;
  integrity: string;
  repository?: string;
  commit?: string;
  run?: number;
  tag?: string;
  localMatch?: boolean;
  provenance?: boolean;
  platforms?: Record<string, { integrity: string; sha256: string }>;
};
const published: Record<string, Release> = releases;
const pins = new Map(
  audits.map(({ pin }) => pin.split("@") as [string, string]),
);
const original = new Map(coverage.map((row) => [row.name.slice(12), row]));
const names = [...pins.keys()].sort();
const updated = names.filter((name) => !original.get(name)?.provider);
if (Object.keys(published).some((name) => !pins.has(name)))
  throw Error("Unexpected release");
if (
  JSON.stringify(
    [...Object.keys(cases), ...Object.keys(installations)].sort(),
  ) !== JSON.stringify(updated)
)
  throw Error("Provider cases differ from migration inventory");
const rows = names.map((name) => {
  const release = published[name];
  const audit = pins.get(name);
  const prior = original.get(name);
  const label = "| " + name + " | " + audit + " | ";
  if (!release) return label + "Pending | — |";
  const {
    version,
    integrity,
    repository,
    tag,
    commit,
    run,
    localMatch,
    provenance,
  } = release;
  if (
    !/^sha512-[A-Za-z0-9+/]{86}==$/.test(integrity) ||
    !/^\d+\.\d+\.\d+(-[\w.-]+)?$/.test(version)
  )
    throw Error(name);
  let evidence = "At review pin";
  if (prior?.provider) {
    if (version !== audit || integrity !== prior.integrity) throw Error(name);
  } else {
    if (
      !tag ||
      !/^[a-z]+$/.test(tag) ||
      !repository ||
      !/^[\w.-]+$/.test(repository) ||
      !commit ||
      !/^[a-f0-9]{40}$/.test(commit) ||
      !run ||
      !Number.isSafeInteger(run) ||
      typeof localMatch !== "boolean" ||
      typeof provenance !== "boolean"
    )
      throw Error("Incomplete evidence for " + name);
    const repo = "https://github.com/absolutejs/" + repository;
    const native = name === "bvm" || name === "vue-check";
    if (native) {
      const assets = release.platforms;
      if (!assets || Object.keys(assets).length !== 6)
        throw Error("Missing native assets for " + name);
      for (const os of ["darwin", "linux", "windows"])
        for (const arch of ["x64", "arm64"]) {
          const asset = assets[name + "-" + os + "-" + arch];
          if (
            !asset ||
            !/^sha512-[A-Za-z0-9+/]{86}==$/.test(asset.integrity) ||
            !/^[a-f0-9]{64}$/.test(asset.sha256)
          )
            throw Error("Invalid native evidence for " + name);
        }
    }
    evidence =
      "[source](" +
      repo +
      "/commit/" +
      commit +
      ") · [build](" +
      repo +
      "/actions/runs/" +
      run +
      ")" +
      (native
        ? " · [six binaries](" + repo + "/releases/tag/v" + version + ")"
        : "") +
      (localMatch ? "" : " · local archive differs") +
      (provenance ? "" : " · no npm provenance");
  }
  return (
    label +
    "[" +
    version +
    "](https://www.npmjs.com/package/@absolutejs/" +
    name +
    "/v/" +
    version +
    ")" +
    (tag ? " · " + tag : "") +
    " | " +
    evidence +
    " |"
  );
});
const count = names.filter((name) => published[name]).length;
export const providerReport = [
  "# Package-owned Doctor releases",
  "",
  "**" +
    count +
    " of " +
    names.length +
    " inventoried packages have a verified provider release.** This includes " +
    updated.filter((name) => published[name]).length +
    " of the " +
    updated.length +
    " packages that previously relied on Doctor at their review pins. Voice and its 17 adapters are included in the review pins.",
  "",
  `The [original integration group](integration-exports.json) has ${integrations.filter(({ pkg }) => published[pkg]).length} of ${integrations.length} verified provider releases. The [Voice consumer suite](../tests/voice-providers-consumer.mjs) covers the host and all 17 adapters.`,
  "",
  "Use Doctor 0.147.0 or later for the shared static source reader. Each migrated package exports its own checks through `./diagnostics`. Doctor retains shared and compatibility checks for existing installations. The CLI installation fixtures check the shipped files and repeat the check after removing a required file.",
  "",
  "For deep-audit status see the [queue](completeness.md#deep-audit-queue). The [review inventory](completeness.md) records the original scope, versions and limits. A release here confirms provider availability. It does not extend a full API review to intervening package changes or verify live services. The [coverage table](coverage.md) preserves the earlier snapshots.",
  "",
  "The [release index](provider-releases.json) pins npm archive integrity. For workflow publications we compare the linked CI archive with npm byte for byte. BVM and Vue Check use native release scripts. Each npm platform binary was compared to the release SHA-256 list. BVM signs that list with its release key. Exceptions to local build equality and missing npm provenance are marked below. Run `bun run build` and `bun tests/provider-releases-consumer.mjs` to exercise these pinned providers with offline examples after downloading the archives. Append a short package name for one provider. The test executes reviewed provider code in the Doctor worker and never runs install scripts.",
  "",
  "BVM 0.1.8 used the repository root LICENSE as specified in scripts/release.sh. The first local pack used npm/bvm/LICENSE. Repacking with the root license reproduced the npm archive byte for byte. Run `bun tests/provider-native.mjs` to check the BVM signature and compare both packages’ platform binaries against the release lists.",
  "",
  "For the framework, [PR 550](https://github.com/absolutejs/absolutejs/pull/550) carries the signed source commit. The release receipt is in Git note `refs/notes/npm-package-3648bbb0b53587957dd2634d7a8cea9cb7454d5b` in that repository. The squash merge has the same Git tree. CI rebuilt the archive on main. The signature was checked against the npm bytes.",
  "",
  "| Package under @absolutejs | Review pin | Provider release | Evidence |",
  "| --- | --- | --- | --- |",
  ...rows,
  "",
].join("\n");
export const censusGuide = join(import.meta.dir, "../docs/census-providers.md");
export const censusTable = [
  "| Package | Provider version | Reviewed calls or files | Specific checks |",
  "| --- | --- | --- | --- |",
  ...audits
    .filter((record) => record.guide === "census-providers.md")
    .map((record) => {
      const name = record.pin.split("@")[0]!;
      const version = published[name]!.version;
      const calls =
        record.imports
          .map((path) => "`" + path.slice(name.length) + "`")
          .join(", ") ||
        (record.command ? "`" + record.command + "`" : "Installed provider");
      return (
        "| [" +
        name +
        "](" +
        record.handler +
        ") | " +
        version +
        " | " +
        calls +
        " | " +
        record.scope +
        " |"
      );
    }),
  "",
].join("\n");

if (import.meta.main) {
  const guide = readFileSync(censusGuide, "utf8");
  const start = guide.indexOf("| Package |");
  if (start < 0) throw Error("Missing census table");
  if (process.argv.includes("--check")) {
    if (
      readFileSync(providerTable, "utf8") !== providerReport ||
      guide.slice(start) !== censusTable
    )
      throw Error(
        "Run bun scripts/providerReleases.ts to refresh the provider tables",
      );
  } else {
    writeFileSync(providerTable, providerReport);
    writeFileSync(censusGuide, guide.slice(0, start) + censusTable);
  }
}
