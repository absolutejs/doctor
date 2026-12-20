import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--attest",
  {
    "@absolutejs/attest": process.env.ATTEST_SPEC ?? "0.3.0",
    "@absolutejs/compliance": "0.13.0",
  },
  ({ check, root, run }) => {
    const prefix = `import {defineGithubWorkflowIdentity as identity,githubWorkflowIdentityFromEnvironment as env,createImageVerificationCommands as image} from "@absolutejs/attest"
import {issueReleaseReceipt as issue} from "@absolutejs/attest/compliance"
`;
    const config = `{issuer:'https://token.actions.githubusercontent.com',ref:'refs/heads/main',repository:'org/web',sha:'${"a".repeat(40)}',workflowPath:'.github/workflows/test.yml'}`;
    const bad =
      prefix +
      `
identity(${config.replace("https://token.actions.githubusercontent.com", "PRIVATE_MARKER")})
env({GITHUB_REPOSITORY:'org/web',GITHUB_REF:'refs/heads/main',GITHUB_SHA:'${"a".repeat(40)}',GITHUB_WORKFLOW_REF:'org/web/.github/workflows/test.yml@refs/heads/dev'})
image({identity:${config},imageReference:'org/web:latest'})
issue({policy:{kind:'historical'},target:{}})
`;
    const rows = check(bad, ["--attest"], 1);
    assert.equal(
      rows.filter((row) => row.status === "fail").length,
      4,
      JSON.stringify(rows),
    );
    assert(
      !check(bad, ["--attest", "--metadata-only"]).some((row) =>
        row.detail.includes("Check issuer"),
      ),
    );
    const good = check(
      prefix +
        `identity(${config})
identity(settings)
`,
    );
    assert(good.some((row) => row.detail.includes("Static Attest")));
    assert(good.some((row) => row.detail.includes("Dynamic Attest")));
    run(root, [
      "-e",
      'import {issueReleaseReceipt} from "@absolutejs/attest/compliance";if(typeof issueReleaseReceipt!=="function")throw Error()',
    ]);
  },
);
