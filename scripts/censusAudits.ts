import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import inventory from "../docs/census-exports.json";
import coverage from "../docs/coverage.json";
import reviewed from "../docs/census-audit.json";
import { contracts } from "../src/censusContracts.js";
import { censusApis } from "../src/censusChecks.js";

const exchange = new Map([
  ["agent-exchange-google", "GOOGLE_GMAIL_OAUTH_PROVIDER"],
  ["agent-exchange-microsoft", "createMicrosoftGraphOAuthProvider"],
  ["agent-exchange-destinations", "createAgentExchangeDestinationRegistry"],
]);
type Row = {
  name: string;
  version: string;
  source: string[];
  provider: number | null;
  command?: string;
  integrity?: string;
  peers?: number;
};
export function censusEvidence(row: Row) {
  const name = row.name.slice(12);
  const item = inventory.find((i) => i.pkg === name);
  if (!item) return;
  const rules = contracts.filter(([path]) => path.split("/")[0] === name);
  const custom = censusApis(row.name).flatMap(([path, names]) =>
    names.map((api) => path.slice(row.name.length) + "#" + api),
  );
  const prior = exchange.get(name);
  const targets = [
    ...rules.map(([path, api]) => path.slice(name.length) + "#" + api),
    ...custom,
    ...(prior ? ["#" + prior] : []),
  ];
  const fields = rules.reduce((n, r) => n + Object.keys(r[3]).length, 0);
  const handler = rules.length
    ? "censusContracts.ts#L" + (contracts.indexOf(rules[0]!) + 5)
    : custom.length
      ? "censusChecks.ts"
      : prior
        ? "exchange.ts"
        : row.command
          ? "installedCommands.ts"
          : undefined;
  const links = [
    "[Scope](census-audit.md)",
    handler && "[Rules](../src/" + handler + ")",
    row.command && custom.length && "[CLI](../src/installedCommands.ts)",
    "[Test](../tests/" +
      (row.provider || row.command
        ? "census-runtime-consumer.mjs"
        : "census-consumer.mjs") +
      ")",
  ]
    .filter(Boolean)
    .join(" · ");
  const scope = [
    fields && fields + " option checks",
    ...targets.map((t) => "`" + t + "`"),
    row.provider && "Installed provider",
    row.command && "Installed " + row.command,
  ]
    .filter(Boolean)
    .join(", ");
  const signature = createHash("sha256")
    .update(
      JSON.stringify([
        row.version,
        row.integrity,
        row.source,
        row.provider,
        row.command,
        row.peers,
        item,
        rules,
        targets,
      ]),
    )
    .digest("hex");
  const valid =
    !!scope &&
    item.version === row.version &&
    rules.every((r) => r[2] === row.version);
  return {
    signature,
    verified: valid && (reviewed as Record<string, string>)[name] === signature,
    links,
    scope,
    valid,
  };
}
// Refresh only after rerunning the packed fixtures and reviewing the diff.
if (import.meta.main) {
  if (process.argv[2] !== "--record")
    throw Error("Use --record after verification");
  const entries = inventory.map(({ pkg }) => {
    const evidence = censusEvidence(
      coverage.find((r) => r.name === "@absolutejs/" + pkg)!,
    );
    if (!evidence?.valid) throw Error("Missing evidence for " + pkg);
    return [pkg, evidence.signature];
  });
  writeFileSync(
    new URL("../docs/census-audit.json", import.meta.url),
    JSON.stringify(Object.fromEntries(entries), null, 2) + "\n",
  );
}
