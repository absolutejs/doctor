import { withConsumer } from "./consumer.mjs";
import { scans, extensions } from "./exchangeExtensionCases.ts";
import { writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import inventory from "../docs/coverage.json";
const peers = [
  "agent-exchange",
  "a2a",
  "secure-messaging",
  "e2ee-webcrypto",
  "e2ee",
  "auth",
];
const pins = Object.fromEntries(
  [
    ...extensions,
    ...inventory
      .filter((row) => peers.includes(row.name.slice(12)))
      .map((row) => ({ ...row, pkg: row.name.slice(12) })),
  ].map((row) => ["@absolutejs/" + row.pkg, row.version]),
);
withConsumer(
  "--agent-exchange",
  { ...pins, "drizzle-orm": "1.0.0-rc.6", elysia: "2.0.0-rc.1" },
  ({ root, run }) => {
    writeFileSync(join(root, "scans.json"), JSON.stringify(scans));
    copyFileSync(
      join(import.meta.dir, "exchange-extensions-runtime.mjs"),
      join(root, "exercise.mjs"),
    );
    console.log(run(root, ["exercise.mjs"]).trim());
  },
);
