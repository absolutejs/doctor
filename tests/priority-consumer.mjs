import { withConsumer } from "./consumer.mjs";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import coverage from "../docs/coverage.json" with { type: "json" };
const services = [
  "arazzo",
  "attach",
  "audience-audiense",
  "audit-elysia",
  "calendar",
  "commerce-operations",
  "commerce-wishes",
  "insights",
  "performance",
  "product-analytics",
  "search",
  "support",
  "tour",
  "vulnerabilities",
  "vulnerabilities-witness",
];
const pins = Object.fromEntries(
  [...services, "audience", "audit", "health", "commerce"].map((pkg) => {
    const name = "@absolutejs/" + pkg;
    return [name, coverage.find((row) => row.name === name).version];
  }),
);
withConsumer(
  "--calendar",
  {
    ...pins,
    pg: "8.16.3",
    elysia: "2.0.0-rc.0",
    "drizzle-orm": "1.0.0-rc.6",
    vue: "3.5.40",
    "vue-router": "4.6.4",
    "@opentelemetry/api": "1.9.0",
  },
  ({ root, run }) => {
    copyFileSync(
      join(import.meta.dir, "fixtures/priority.mjs"),
      join(root, "priority.mjs"),
    );
    const result = run(root, ["priority.mjs"]);
    for (const pkg of services)
      if (!result.split("\n").includes(pkg))
        throw Error("Missing exercise for " + pkg);
    console.log(
      "Verified offline behavior for",
      services.length,
      "priority packages",
    );
  },
);
