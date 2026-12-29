import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const versions = {
  apns: "0.5.0",
  fcm: "0.5.0",
  "push-postgres": "0.7.0",
  "aws-end-user-messaging": "0.5.0",
  infobip: "0.5.0",
  postmark: "0.3.0",
  resend: "0.10.0",
  sinch: "0.7.0",
  smsboosting: "0.5.0",
  telnyx: "0.7.0",
  twilio: "0.10.0",
  vonage: "0.6.0",
  "whatsapp-cloud": "0.3.0",
};
const names = {
  apns: ["createApnsAdapter"],
  "aws-end-user-messaging": ["createAwsEndUserMessagingAdapter"],
  fcm: ["createFcmAdapter"],
  infobip: ["createInfobipAdapter"],
  postmark: ["createPostmarkAdapter"],
  "push-postgres": [
    "createPostgresPushSubscriptionStore",
    "createPostgresPushFanoutClaimStore",
  ],
  resend: [
    "createResendAdapter",
    "createResendEffectAdapterDriver",
    "createResendEffectQueryDriver",
  ],
  sinch: ["createSinchAdapter"],
  smsboosting: ["createSmsBoostingAdapter"],
  telnyx: ["createTelnyxAdapter"],
  twilio: ["createTwilioAdapter"],
  vonage: ["createVonageAdapter"],
  "whatsapp-cloud": ["createWhatsAppCloudAdapter"],
};
const spec = (name, v) =>
  process.env.DISPATCH_PACKS
    ? "file:" + join(process.env.DISPATCH_PACKS, name + ".tgz")
    : v;
const adapters = Object.fromEntries(
  Object.entries(versions).map(([name, v]) => [
    "@absolutejs/dispatch-" + name,
    spec("dispatch-" + name, v),
  ]),
);
withConsumer(
  "--dispatch",
  {
    ...adapters,
    "web-push": "3.6.7",
    "@absolutejs/devices-capacitor": spec("devices-capacitor", "0.8.4"),
    "@absolutejs/devices-expo": spec("devices-expo", "0.0.15"),
    "@absolutejs/devices": spec("devices", "0.7.4"),
    "@absolutejs/auth": spec("auth", "0.119.0"),
    elysia: "2.0.0-rc.1",
    "@absolutejs/pwa": spec("pwa", "0.21.0"),
    "@absolutejs/sync": "4.0.0",
    "@absolutejs/sync-pack-notifications": spec(
      "sync-pack-notifications",
      "0.5.4",
    ),
    "google-auth-library": "10.9.1",
    postmark: "5.1.0",
    "@absolutejs/execution": "0.15.0",
    resend: "6.18.0",
    "@sinch/sdk-core": "1.5.0",
    telnyx: "7.12.0",
    twilio: "6.0.2",
    "@vonage/server-sdk": "3.29.0",
    "@absolutejs/dispatch":
      process.env.DISPATCH_SPEC ?? spec("dispatch", "0.14.6"),
    "@absolutejs/compliance": spec("compliance", "0.14.0"),
  },
  ({ root, check, run }) => {
    if (!process.env.DISPATCH_PACKS || process.env.DISPATCH_SPEC) {
      run(root, [
        "-e",
        readFileSync(
          new URL("./dispatch-runtime.mjs", import.meta.url),
          "utf8",
        ),
      ]);
    }
    const missing = check(
      'import {createNotificationPreferences} from "@absolutejs/compliance";createNotificationPreferences({store,verifyEvidence:false})',
      ["--package", "@absolutejs/compliance", "--production"],
      1,
    );
    assert(missing.some((c) => c.detail.includes("verifyEvidence")));
    const findings = check(
      "import {createWebPush,pushServiceWorker} from '@absolutejs/pwa';createWebPush({subject:'s',privateKey:'private-fixture',publicKey:'pub',origins:['https://bad.example/path']});pushServiceWorker({resubscribe:{}})",
      ["--package", "@absolutejs/pwa"],
      1,
    );
    assert(findings.some((c) => c.detail.includes("HTTPS push origins")));
    assert(findings.some((c) => c.detail.includes("background registration")));
    assert(!JSON.stringify(findings).includes("private-fixture"));
    for (const [name, api, path, expr] of [
      ["auth", "pushRoutes", "", "{config:{registrar:{},tenant:'host'}}"],
      [
        "devices-expo",
        "createExpoPushNotificationsCapability",
        "/push-notifications",
        "{onRegistration:false}",
      ],
      [
        "devices-capacitor",
        "createCapacitorPushNotificationsCapability",
        "/push-notifications",
        "{onUnregistration:false}",
      ],
      ["pwa", "recoverPushInstallation", "/client", "true"],
      [
        "dispatch",
        "createPushLifecycle",
        "",
        "{store,adapterFor:()=>route,protection:{native:{verifyRegistration:()=>true,capture}}}",
      ],
    ]) {
      const pkg = "@absolutejs/" + name;
      const checks = check(
        "import {" +
          api +
          "} from '" +
          pkg +
          path +
          "';" +
          api +
          "(" +
          expr +
          ")",
        ["--package", pkg],
        1,
      );
      assert(
        checks.some((c) => c.source?.api === api && c.status === "fail"),
        api,
      );
    }
    const prefix =
      "import {createDispatcher,createPushLifecycle,memoryPushSubscriptionStore} from '@absolutejs/dispatch';" +
      Object.entries(names)
        .map(
          ([d, n]) =>
            "import {" +
            n.join(",") +
            "} from '@absolutejs/dispatch-" +
            d +
            "';",
        )
        .join("\n");
    const scan = (body, exit = 0, flags = ["--dispatch"]) =>
      check(prefix + "\n" + body, flags, exit).filter((c) => c.source);
    for (const [vendor, api, argument] of [
      ["", "createPostgresDispatchInbox", "{scope:{tenant:'',account:'x'}}"],
      ["", "createPostgresDispatchCapture", "runner"],
      [
        "",
        "createPostgresPushAcknowledgements",
        "{runner,protection,verifyDevice:false}",
      ],
      [
        "-apns",
        "createApnsAdapter",
        "{bundleId:'app',teamId:'team',keyId:'key',privateKey:'fixture',transport:custom}",
      ],
      [
        "-fcm",
        "createFcmAdapter",
        "{projectId:'test',synthetic:true,fetch:offline}",
      ],
      [
        "-fcm",
        "createFcmAdapter",
        "{projectId:'test',origin:'https://example.invalid'}",
      ],
      ["-twilio", "drainTwilioWebhookInbox", "{synthetic:true}"],
      ["-twilio", "importTwilioPending", "{review:{stoppedWriters:false}}"],
      ["-twilio", "createVerifiedTwilioAdapter", "{account:'x'}"],
      ["-resend", "createVerifiedResendAdapter", "{fixture:{}}"],
      ["-infobip", "createInfobipWebhookHandler", "{inbox:memory}"],
    ]) {
      const missing = check(
        'import {createNotificationPreferences} from "@absolutejs/compliance";createNotificationPreferences({store,verifyEvidence:false})',
        ["--package", "@absolutejs/compliance", "--production"],
        1,
      );
      assert(missing.some((c) => c.detail.includes("verifyEvidence")));
      const findings = check(
        "import {" +
          api +
          "} from '@absolutejs/dispatch" +
          vendor +
          "';" +
          api +
          "(" +
          argument +
          ")",
        ["--dispatch" + vendor, "--production"],
        1,
      );
      assert(
        findings.some((c) => c.source?.api === api && c.status === "fail"),
        api,
      );
    }
    const opts =
      "{bundleId:'x',keyId:'k',privateKey:'PRIVATE_MARKER',teamId:'a',projectId:'p',appId:'x',apiKey:'PRIVATE_MARKER',baseUrl:'https://example.invalid',client:custom,account:'x',password:'PRIVATE_MARKER',accountId:'x',messagingProfileId:'p',webhookUrl:'https://example.invalid',accountSid:'x',messagingServiceSid:'y',statusCallbackUrl:'https://example.invalid',accessToken:'PRIVATE_MARKER',phoneNumberId:'1234',graphVersion:'v22.0'}";
    for (const [d, apis] of Object.entries(names)) {
      const flags = ["--dispatch-" + d];
      const good = scan(
        apis
          .map(
            (n) =>
              n +
              "(" +
              (n === "createResendEffectAdapterDriver"
                ? "protection,()=>client"
                : n.includes("Effect")
                  ? "()=>client"
                  : d === "push-postgres"
                    ? "runner"
                    : opts) +
              ")",
          )
          .join(";"),
        0,
        flags,
      );
      const bad = scan(apis.map((n) => n + "()").join(";"), 1, flags);
      for (const api of apis) {
        const c = good.find((c) => c.source.api === api);
        assert(c && c.status !== "fail", api + JSON.stringify(good));
        assert.equal(
          bad.find((c) => c.source.api === api)?.status,
          "fail",
          api,
        );
      }
    }
    const invalid = scan(
      "createDispatcher({messagingFailover:{backups:[],idempotency:{scope:' ',store:null}}});createPushLifecycle({store:null,adapterFor:false,maxAttempts:0});createTwilioAdapter({..." +
        opts +
        ",validityPeriod:36001,statusCallbackUrl:'http://example.invalid'});",
      1,
    );
    for (const text of [
      "primary",
      "backup",
      "scope",
      "maxAttempts",
      "adapterFor",
      "HTTPS",
      "36000",
    ])
      assert(
        JSON.stringify(invalid).includes(text),
        text + JSON.stringify(invalid),
      );
    assert(
      scan(
        "createDispatcher({protection, email:createResendAdapter({client:custom})})",
      ).length,
    );
    assert(
      scan(
        "createPushLifecycle({adapterFor:()=>a,store:memoryPushSubscriptionStore()})",
        1,
        ["--dispatch", "--production"],
      ).some((c) => c.status === "fail" && c.detail.includes("protection")),
    );
    assert(scan("createDispatcher(settings)").some((c) => c.status === "skip"));
    assert.equal(
      scan("createDispatcher({})", 0, ["--dispatch", "--metadata-only"]).length,
      0,
    );
    assert(
      scan("createDispatcher({email:adapter,synthetic:true})", 1, [
        "--dispatch",
        "--production",
      ]).some((c) => c.detail.includes("Synthetic")),
    );
    assert(
      scan("createDispatcher({email:adapter,protection:{}})", 1).some((c) =>
        c.detail.includes("verifyAcceptance"),
      ),
    );
    const inbox = (body, exit = 0) =>
      check(
        "import {createNotificationsPack,createPersistentNotificationsPack as persistent} from '@absolutejs/sync-pack-notifications';" +
          body,
        ["--sync-pack-notifications", "--production"],
        exit,
      ).filter((c) => c.source);
    assert(inbox("createNotificationsPack()").some((c) => c.status === "warn"));
    assert(
      inbox(
        "persistent({table:'a',preferencesTable:'a',kinds:[],store:{}})",
        1,
      ).some(
        (c) =>
          c.detail.includes("savePreferences") &&
          c.detail.includes("canRead") &&
          c.detail.includes("distinct"),
      ),
    );
    assert(
      inbox(
        "persistent({table:'a',preferencesTable:'b',kinds:['alert'],getActorId:()=>id,canRead:()=>true,store:{get:()=>row,list:()=>[],markRead:()=>{},preferences:()=>prefs,savePreferences:()=>prefs}})",
      ).some((c) => c.status === "ok"),
    );
    for (const routes of [
      "[{}]",
      "[{adapter:main}]",
      "[null]",
      "[{adapter:a},{adapter:a}]",
    ]) {
      const bad = scan(
        "const main=custom(),a=backup();createDispatcher({messaging:main,messagingFailover:{backups:" +
          routes +
          "}})",
        1,
      );
      assert(bad.some((c) => c.detail.includes("distinct")));
    }
    const report = {
      package: "@absolutejs/dispatch",
      contract: 1,
      kind: "dispatch-readiness",
      checks: 3,
      providers: 1,
      pending: 0,
      failures: 0,
      webhookFailures: 0,
      targeted: 2,
      delivered: 2,
      indeterminate: 0,
      skipped: 0,
      retired: 0,
      failed: 0,
      retries: 0,
      secret: "PRIVATE_MARKER",
    };
    function evidence(changes, status, detail) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({ ...report, observedAt: Date.now(), ...changes }),
      );
      const c = check(
        "",
        ["--dispatch", "--evidence", "report.json"],
        status === "fail" ? 1 : 0,
      ).find((c) => c.id.endsWith("/evidence/dispatch-readiness"));
      assert.equal(c?.status, status);
      assert(c.detail.includes(detail), c.detail);
    }
    evidence({ delivered: 1, suppressed: 1 }, "warn", "suppressed");
    assert(
      scan("createDispatcher({email:adapter,protection:{}})", 1).some((c) =>
        c.detail.includes("preferences.verify"),
      ),
    );
    const packed = JSON.parse(
      run(root, [
        "-e",
        `
     import {inspectDispatchReadiness} from "@absolutejs/dispatch";
     console.log(JSON.stringify(inspectDispatchReadiness({
       observedAt:Date.now(),
       providers:[{ready:false,checks:[{id:"signed-webhooks",status:"fail",detail:"PRIVATE_MARKER"}]}]
     })));
    `,
      ]),
    );
    assert(!JSON.stringify(packed).includes("PRIVATE_MARKER"));
    evidence(packed, "fail", "signed callbacks");
    evidence({}, "ok", "accepted");
    evidence({ accepted: 2, delivered: 0 }, "ok", "accepted");
    evidence({ pending: 1 }, "warn", "pending");
    evidence({ failures: 1, webhookFailures: 1 }, "fail", "signed callbacks");
    evidence({ indeterminate: 1, delivered: 1 }, "fail", "Reconcile");
    evidence({ delivered: 3 }, "fail", "valid local report");
    evidence({ webhookFailures: 1 }, "fail", "valid local report");
    evidence({ observedAt: 1 }, "fail", "expired");
    if (process.env.DISPATCH_TEST_DATABASE_URL) {
      run(root, [
        "-e",
        readFileSync(
          new URL("./web-push-postgres.mjs", import.meta.url),
          "utf8",
        ),
      ]);
    }
    console.log("Dispatch host, readiness and 13 adapter packages passed");
  },
);
