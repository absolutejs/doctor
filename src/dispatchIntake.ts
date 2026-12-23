import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
const base = "@absolutejs/dispatch";
const rules = new Map<string, [number, string[]]>();
rules.set(base, [
  11,
  ["createPostgresDispatchInbox", "createPostgresDispatchCapture"],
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
  if (api === "createPostgresDispatchCapture") {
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
