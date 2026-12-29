import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

// Test the shipped client, browser, Elysia relay and CLI with an isolated receiver.
// Install Chromium for Playwright 1.59.1 before running this opt-in acceptance test.
const cwd = mkdtempSync(join(tmpdir(), "absolute-observation-"));
const project = "6756f6d7-8e09-4ef9-b445-ed07092748ac";
const token = "TEST_ONLY_CREDENTIAL";
const seen = [];
let reject = false;
let server;
const sink = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const data = await request.json();
    const path = new URL(request.url).pathname;
    if (request.headers.get("authorization") !== "Bearer " + token)
      return new Response(null, { status: 401 });
    if (path === "/errors/ingest") {
      for (const event of data.events)
        if (event.message.startsWith("abs-probe-"))
          seen.push(["event", event.replayId]);
    } else if (path === "/replays/ingest") {
      seen.push(["replay", data.manifest.replayId]);
    } else return new Response(null, { status: 404 });
    return Response.json({ ok: !reject }, { status: reject ? 503 : 200 });
  },
});
try {
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      private: true,
      dependencies: {
        "@absolutejs/absolute": process.env.ABSOLUTE_SPEC ?? "0.20.0-beta.548",
        "@absolutejs/observability": process.env.OBSERVABILITY_SPEC ?? "0.8.4",
        elysia: "2.0.0-rc.1",
        rrweb: "2.1.1",
        playwright: "1.59.1",
      },
    }),
  );
  const install = Bun.spawnSync(
    [process.execPath, "install", "--ignore-scripts", "--omit=optional"],
    { cwd },
  );
  assert.equal(install.exitCode, 0, install.stderr.toString().slice(-300));
  const req = createRequire(join(cwd, "package.json"));
  const { createManagedObservabilityRelay } = req(
    "@absolutejs/observability/elysia",
  );
  const relay = createManagedObservabilityRelay({
    project,
    token,
    endpoint: sink.url.origin,
    fetch: async (url, options) => {
      if (new URL(url).origin !== sink.url.origin)
        throw Error("Unexpected upstream origin");
      return fetch(url, options);
    },
  });
  writeFileSync(
    join(cwd, "absolute.config.ts"),
    "export default {doctor:{browser:{observability:{path:'/',ready:'#ready'}}}}",
  );
  const client = join(cwd, "client.ts");
  writeFileSync(
    client,
    `import {createManagedObservability} from "@absolutejs/observability";
createManagedObservability({project:"${project}",remoteSettings:false,signals:false,vitals:false,maxBatch:1,flushIntervalMs:300});document.body.id='ready';`,
  );
  const bundle = await Bun.build({
    entrypoints: [client],
    target: "browser",
    minify: true,
  });
  assert(bundle.success);
  const code = await bundle.outputs[0].text();
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/")
        return new Response(
          '<!doctype html><body>Probe fixture<script type="module" src="/app.js"></script></body>',
          { headers: { "content-type": "text/html" } },
        );
      if (path === "/app.js")
        return new Response(code, {
          headers: { "content-type": "application/javascript" },
        });
      return relay.handle(request);
    },
  });
  async function run(live, exit) {
    const child = Bun.spawn(
      [
        process.execPath,
        "node_modules/@absolutejs/absolute/dist/cli/index.js",
        "doctor",
        "--json",
        "--browser",
        server.url.origin,
        "--scenario",
        "observability",
        ...(live ? ["--probe-observability"] : []),
      ],
      {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          TELEMETRY_OFF: "1",
        },
      },
    );
    const [status, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    for (const marker of [
      token,
      project,
      "abs-probe-",
      ...seen.map((row) => row[1]).filter(Boolean),
    ])
      assert(!out.includes(marker) && !err.includes(marker));
    assert.equal(status, exit, out.slice(-1200) + err.slice(-300));
    const result = JSON.parse(out).checks.find(
      (c) => c.label === "observability / Observability probe",
    );
    if (live) assert.equal(result?.status, exit === 0 ? "ok" : "fail");
    else assert.equal(result, undefined);
  }
  await run(false, 0);
  assert.equal(seen.length, 0);
  await run(true, 0);
  const id = seen.find(([kind]) => kind === "event")?.[1];
  assert(
    id && seen.some(([kind, replay]) => kind === "replay" && replay === id),
  );
  console.log(
    "Matched authenticated error and masked replay on the local receiver",
  );
  if (!process.env.SKIP_REJECTED_OBSERVATION) {
    reject = true;
    await run(true, 1);
    console.log("Rejected uploads failed the probe");
  }
} finally {
  server?.stop(true);
  sink.stop(true);
  rmSync(cwd, { recursive: true, force: true });
}
