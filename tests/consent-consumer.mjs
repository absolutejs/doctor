import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--consent",
  { "@absolutejs/consent": process.env.CONSENT_SPEC ?? "0.3.0" },
  ({ check, root, run }) => {
    const prefix = `import {createConsentStore as store,guardConsent,resolveRegion} from "@absolutejs/consent"
 import {clientIpFromHeaders,resolveRequestRegion,createDbIpCountryResolver} from "@absolutejs/consent/server"
 `;
    const bad =
      prefix +
      `
 store({categories:[],region})
 store({categories:['a','a'],region})
 store({categories:['a'],region,gpcCategories:['b']})
 const s=store({categories:['a'],region,gpc:'PRIVATE_MARKER'})
 s.applyRemote({decidedAt:-1,choices:{a:'yes'}})
 guardConsent({store:s,category:'',start:3})
 clientIpFromHeaders(headers,{trustedProxyHops:0.2})
 resolveRequestRegion(headers,{trustedProxyHops:-1})
 createDbIpCountryResolver({cacheDir:'',refreshAfterMs:0})
 resolveRegion({rules:{allowTimeZoneOptOut:1}})
 `;
    const rows = check(bad, ["--consent"], 1);
    assert.equal(
      rows.filter((r) => r.status === "fail").length,
      10,
      JSON.stringify(rows),
    );
    assert(
      !check(bad, ["--consent", "--metadata-only"]).some((r) =>
        r.detail.includes("trustedProxyHops"),
      ),
    );
    const good = check(
      prefix +
        `
 store({categories:['analytics'],region:{country:'US',source:'country',regime:'opt-out'}})
 store(config)
 resolveRequestRegion(headers,{trustedHeader:'x-real-ip'})
 resolveRegion({rules:{optOutCountries:['US'],fallback:'opt-in',allowTimeZoneOptOut:true}})
 `,
    );
    for (const text of [
      "Static Consent",
      "Dynamic Consent",
      "Verify that the edge",
      "Time zone inference",
    ])
      assert(
        good.some((r) => r.detail.includes(text)),
        JSON.stringify(good),
      );
    check(
      "function createConsentStore(){};createConsentStore({categories:[]})",
    );
    run(root, [
      "--no-env-file",
      "-e",
      `import {createConsentStore,guardConsent} from '@absolutejs/consent'
 import {resolveRequestRegion} from '@absolutejs/consent/server'
 const region=resolveRequestRegion(new Headers({'Sec-GPC':'1'}),{timeZone:'America/New_York'})
 const store=createConsentStore({region,gpc:region.gpc,categories:['a'],storage:null})
 store.acceptAll()
 if(region.regime!=='opt-in'||store.getState().choices.a||typeof guardConsent!=='function')throw Error('consent contract failed')`,
    ]);
  },
);
