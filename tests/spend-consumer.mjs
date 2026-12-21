import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--ai",
  {
    "@absolutejs/ai": process.env.AI_SPEC ?? "0.13.0",
    "@absolutejs/billing": "0.27.0",
    elysia: "2.0.0-rc.1",
    "@absolutejs/sync": "4.0.0",
  },
  ({ check }) => {
    const missing = (rows) =>
      rows.some((row) => row.id === "@absolutejs/ai/spend");
    assert(missing(check("export const x=1")));
    assert(
      !missing(
        check(
          'import {withSpendRun} from "@absolutejs/billing/spend";withSpendRun(options,doWork)',
        ),
      ),
    );
    const rows = check(
      'import {withSpendRun} from "@absolutejs/billing/spend";withSpendRun({runId:"PRIVATE_MARKER"},async()=>{})',
      ["--billing"],
      1,
    );
    assert(
      rows.some((r) => r.status === "fail" && r.label.includes("withSpendRun")),
    );
  },
);
