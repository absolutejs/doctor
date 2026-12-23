import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
const base = "@absolutejs/dispatch";
const rules = new Map<string, [number, string[]]>();
rules.set("@absolutejs/compliance", [
  14,
  ["createNotificationPreferences", "postgresNotificationStore"],
]);
rules.set(base, [
  11,
  [
    "createPostgresDispatchInbox",
    "createPostgresDispatchCapture",
    "createPostgresPushAcknowledgements",
    "recoverNativePush",
  ],
]);
for (const [vendor, minor] of [
  ["Sinch", 6],
  ["Twilio", 9],
  ["Telnyx", 6],
  ["Vonage", 5],
] as const) {
  const apis = [
    "create" + vendor + "WebhookHandler",
    "create" +
      vendor +
      "Webhook" +
      (vendor === "Sinch" ? "Intake" : "Processor"),
    "drain" + vendor + "WebhookInbox",
  ];
  if (vendor === "Twilio")
    apis.push(
      "importTwilioPending",
      "createTwilioEventStreamProcessor",
      "createTwilioEventStreamHandler",
      "drainTwilioEventStreamInbox",
      "createVerifiedTwilioAdapter",
    );
  rules.set(base + "-" + vendor.toLowerCase(), [minor, apis]);
}
rules.set(base + "-infobip", [
  4,
  ["createInfobipWebhookHandler", "drainInfobipWebhookInbox"],
]);
rules.set(base + "-aws-end-user-messaging", [
  4,
  [
    "createAwsEndUserMessagingEventHandler",
    "drainAwsEndUserMessagingEventInbox",
  ],
]);
rules.set(base + "-smsboosting", [
  4,
  ["createSmsBoostingReportHandler", "drainSmsBoostingReports"],
]);
rules.set(base + "-resend", [9, ["createVerifiedResendAdapter"]]);
rules.set(base + "-apns", [4, ["createApnsAdapter"]]);
rules.set(base + "-fcm", [4, ["createFcmAdapter", "validateFcmMessage"]]);
export function intakeApis(pkg: string): [string, string[]][] {
  const r = rules.get(pkg);
  return r ? [[pkg, r[1]]] : [];
}
export function inspectIntake(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  const rule = rules.get(pkg);
  if (
    !rule ||
    call.method ||
    call.from !== pkg ||
    !rule[1].includes(call.name) ||
    (version?.startsWith("0.") && Number(version.split(".")[1]) < rule[0])
  )
    return;
  const {
    api,
    get,
    text,
    callback,
    object,
    errors,
    prod,
    pending,
    finish,
    limit,
  } = factoryReview(call, loc, pkg, production, "dispatch-intake");
  if (api === "createNotificationPreferences") {
    object("store");
    callback("resolve");
    callback("verifyEvidence");
  } else if (api === "postgresNotificationStore") {
    callback("transaction");
  } else if (api === "createPostgresPushAcknowledgements") {
    object("runner");
    object("protection");
    callback("verifyDevice");
  } else if (api === "recoverNativePush") {
    for (const [i, key] of ["protection", "attempt", "store"].entries()) {
      if (call.argumentLiteral?.(i) !== unknown)
        errors.add("Supply verified " + key);
      else pending.add(key);
    }
  } else if (api === "validateFcmMessage") {
    text("to");
    if (
      get("metadata.validateOnly") !== absent &&
      get("metadata.validateOnly") !== unknown
    )
      errors.add("Remove validateOnly and call offline validation separately");
  } else if (api === "createApnsAdapter" || api === "createFcmAdapter") {
    const apple = api === "createApnsAdapter";
    for (const k of apple
      ? ["teamId", "bundleId", "privateKey", "keyId"]
      : ["projectId"])
      text(k);
    const fixture = get("synthetic") === true;
    if (fixture && prod)
      errors.add("Do not enable synthetic push in production");
    for (const key of apple ? ["transport", "clock"] : ["fetch", "origin"]) {
      if (get(key) === unknown && !call.objectLiteral?.("$self"))
        pending.add(key);
      else if (!fixture && get(key) !== absent)
        errors.add("Use built-in native push transport without " + key);
    }
    if (
      apple &&
      ![absent, unknown, "production", "sandbox"].includes(
        get("environment") as never,
      )
    )
      errors.add("Invalid APNs environment");
  } else if (api === "createPostgresDispatchCapture") {
    for (const [i, key] of ["runner", "codec"].entries()) {
      if (call.argumentLiteral?.(i) !== unknown)
        errors.add("Supply protected capture " + key);
      else pending.add(key);
    }
  } else if (api === "createPostgresDispatchInbox") {
    if (object("scope"))
      for (const k of ["tenant", "account", "stream", "provider"])
        text("scope." + k);
    object("runner");
    object("codec");
    callback("authorize");
    callback("verifyReview");
    if (
      Number(version?.split(".")[1]) >= 14 &&
      ["sinch", "twilio", "telnyx", "vonage"].includes(
        String(get("scope.provider")),
      )
    )
      callback("recordStop");
  } else if (api.startsWith("createVerified")) {
    text("account");
    object("capture");
    callback("credential");
    if (api.includes("Twilio")) text("serviceSid");
    if (prod && get("fixture") !== absent)
      errors.add("Remove offline provider fixtures from production");
  } else if (api === "importTwilioPending") {
    object("managed");
    object("client");
    callback("verifyPending");
    callback("audit");
    if (object("review")) {
      for (const k of ["actor", "reason", "evidence"]) text("review." + k);
      if (get("review.stoppedWriters") !== true)
        errors.add("Confirm stopped legacy writers");
    }
  } else {
    if (get("synthetic") === true) {
      if (prod || get("managed") !== absent)
        errors.add("Restrict synthetic callbacks to isolated tests");
    } else {
      object("managed");
      if (get("inbox") !== absent || get("store") !== absent)
        errors.add("Remove legacy inbox settings after cutover");
      if (api.startsWith("drain")) limit("limit");
      else if (/Infobip|AwsEnd|SmsBoosting/.test(api)) callback("verify");
    }
  }
  return finish();
}
