import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
const deps = {
  "@absolutejs/http": process.env.HTTP_SPEC ?? "0.1.0",
  "@absolutejs/rate-limit": process.env.RATE_SPEC ?? "0.10.1",
};
withConsumer("--http", deps, ({ check }) => {
  const http =
    'import {createAbsoluteHttpClient as client,createAbsoluteHttpTransport as transport,installAbsoluteHttpTransport as install} from "@absolutejs/http";import {createSsrHttpTransport as ssr} from "@absolutejs/http/ssr";import {withAbsoluteHttpTransport as scope} from "@absolutejs/http/bun";';
  const rate =
    'import {fixedWindow,gcra as quota,combined,tokenBucket,memoryStore} from "@absolutejs/rate-limit/core";import {rateLimit as guard} from "@absolutejs/rate-limit/elysia";';
  const broken =
    http +
    'client({timeoutMs:0,maxResponseBytes:-1});transport({origin:"https://PRIVATE_MARKER.invalid/path",runtime:"broken"});const request=ssr({origin:"https://app.example"});install(request);install(transport({runtime:"ssr",origin:"https://app.example"}));';
  const failed = check(broken, ["--http", "--production"], 1);
  for (const key of [
    "timeoutMs",
    "maxResponseBytes",
    "origin",
    "runtime",
    "request-scoped",
  ])
    assert(
      failed.some((r) => r.status === "fail" && r.detail.includes(key)),
      key + JSON.stringify(failed),
    );
  assert(
    !check(broken, ["--http", "--metadata-only"]).some(
      (r) => r.source?.api === "createAbsoluteHttpClient",
    ),
  );
  assert.equal(
    failed.filter(
      (r) =>
        r.status === "fail" && r.source?.api === "installAbsoluteHttpTransport",
    ).length,
    2,
  );
  const good = check(
    http +
      'const t=ssr({origin:"https://app.example"});client({timeoutMs:20,maxResponseBytes:500,transport:t});scope(t,()=>1)',
    ["--http", "--production"],
  );
  for (const name of [
    "createSsrHttpTransport",
    "createAbsoluteHttpClient",
    "withAbsoluteHttpTransport",
  ])
    assert(
      good.some((r) => r.status === "ok" && r.source?.api === name),
      JSON.stringify(good),
    );
  const flags = ["--rate-limit", "--production"];
  const bad = check(
    rate +
      'quota({requestsPerPeriod:0,periodMs:1,burst:-2});guard({key:"authorization",trustedProxies:1,ipv6Prefix:129,cost:-1});combined({algorithms:[]});memoryStore({maxKeys:0});tokenBucket({refillPerSecond:-1,capacity:0});guard({trustedProxyCidrs:["PRIVATE_MARKER/0"]})',
    flags,
    1,
  );
  for (const key of [
    "burst",
    "cost",
    "trustedProxyCidrs",
    "ipv6Prefix",
    "capacity",
    "algorithm",
    "maxKeys",
    "credential",
  ])
    assert(
      bad.some((r) => r.status === "fail" && r.detail.includes(key)),
      key + JSON.stringify(bad),
    );
  const valid = check(
    rate +
      'fixedWindow({requestsPerPeriod:2,periodMs:10});const a=quota({requestsPerPeriod:2,periodMs:1000});guard({algorithm:a,key:"ip",trustedProxies:2,trustedProxyCidrs:["10.0.0.0/8","fd00::/8"]});',
    flags,
  );
  assert(
    valid.some((r) => r.source?.api === "fixedWindow" && r.status === "ok"),
  );
  assert(valid.some((r) => r.source?.api === "gcra" && r.status === "ok"));
  assert(
    valid.some((r) => r.source?.api === "rateLimit" && r.status === "warn"),
  );
  const opaque = check(http + "function make(origin){return ssr({origin})}", [
    "--http",
    "--production",
  ]);
  assert(
    opaque.some(
      (r) => r.source?.api === "createSsrHttpTransport" && r.status === "warn",
    ),
  );
  console.log("HTTP and Rate Limit packed diagnostics passed");
});
