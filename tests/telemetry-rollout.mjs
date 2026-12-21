import { readFileSync } from "node:fs";
import { withConsumer } from "./consumer.mjs";
const versions = {
  telemetry: "0.5.0",
  metrics: "0.8.0",
  doctor: "0.49.0",
  "isolated-jsc": "0.16.1",
  "rate-limit": "0.10.2",
  runtime: "0.8.1",
  secrets: "0.12.1",
  router: "0.11.4",
  dispatch: "0.10.3",
  queue: "0.13.1",
  sync: "4.3.1",
};
const packages = Object.fromEntries(
  Object.entries(versions).map(([name, version]) => [
    "@absolutejs/" + name,
    process.env.TELEMETRY_PACK_DIR
      ? "file:" + process.env.TELEMETRY_PACK_DIR + "/" + name + ".tgz"
      : version,
  ]),
);
withConsumer(
  "--telemetry",
  {
    ...packages,
    "drizzle-orm": "1.0.0-rc.6",
    "@absolutejs/agency": "0.8.0",
    elysia: "2.0.0-rc.1",
    typebox: "1.4.8",
  },
  ({ root, run }) => {
    run(root, [
      "-e",
      readFileSync(
        new URL("./fixtures/telemetry.mjs", import.meta.url),
        "utf8",
      ),
    ]);
    console.log(
      "All eight installed consumers delivered spans to the test OTLP exporter.",
    );
  },
);
