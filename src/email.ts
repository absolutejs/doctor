import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
const email = "@absolutejs/email",
  rag = "@absolutejs/rag";
const rules = new Map<string, string[]>([
  [
    email,
    [
      "createGmailClient",
      "createMicrosoftGraphEmailClient",
      "fetchImapMessages",
      "createImapVerificationMessageLookup",
      "fetchResendReceivedEmail",
      "resolveResendInboundEmail",
      "sendGmailMessage",
      "ingestEmailWebhook",
      "createPostgresEmailPageStore",
      "createInMemoryEmailSyncStateStore",
      "parseMicrosoftGraphWebhook",
      "parseGmailPubSubWebhook",
      "parseResendInboundWebhook",
    ],
  ],
  [
    email + "/mailbox",
    [
      "createGmailMailboxReader",
      "createGraphMailboxReader",
      "createIMAPMailboxReader",
    ],
  ],
  [email + "/verification/imap", ["createImapVerificationMessageLookup"]],
  [
    rag,
    [
      "createRAGGmailEmailSyncClient",
      "createRAGGraphEmailSyncClient",
      "createRAGIMAPEmailSyncClient",
      "createRAGLinkedGmailEmailSyncClient",
      "createRAGLinkedGmailEmailSyncSource",
    ],
  ],
]);
export const emailApis = (pkg: string) =>
  [...rules].filter(([from]) => from === pkg || from.startsWith(pkg + "/"));
export function inspectEmail(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (call.method || !rules.get(call.from)?.includes(call.name)) return;
  const { api, prod, errors, pending, warnings, finish, callback, text, get } =
    factoryReview(call, loc, pkg, production, "email");
  const min = pkg === rag ? "0.38.0" : "0.15.0";
  if (!version || !Bun.semver.satisfies(version, ">=" + min))
    errors.add("Upgrade for scoped email delivery and synchronization");
  if (api.startsWith("parse")) {
    warnings.add(
      "Untrusted event parser. Authenticate the original POST with ingestEmailWebhook before dispatch",
    );
    return finish();
  }
  if (api === "createInMemoryEmailSyncStateStore") {
    if (prod || get("synthetic") !== true)
      errors.add("Memory checkpoints are for explicit synthetic fixtures only");
    return finish();
  }
  if (api === "createPostgresEmailPageStore") {
    for (const key of [
      "runner.transaction",
      "codec.seal",
      "codec.open",
      "authorize",
      "accept",
    ])
      callback(key);
    return finish();
  }
  if (api.includes("LinkedGmail")) {
    if (!version || !Bun.semver.satisfies(version, ">=0.39.0"))
      errors.add("Upgrade RAG for scoped linked accounts");
    if (prod && get("resolver.mode") === "synthetic")
      errors.add("Remove synthetic credentials");
    text("ownerRef");
    text("tenant");
    callback("authorize");
    if (get("bindingId") === absent) text("externalAccountId");
    else text("bindingId");
    for (const key of ["resolveCredential", "getAccessToken", "reportFailure"])
      callback("resolver." + key);
    return finish();
  }
  const send = api === "sendGmailMessage",
    hook = api === "ingestEmailWebhook";
  const index = send || hook ? 1 : 0;
  const field = (key: string) => call.argumentField?.(index, key);
  function check(key: string, expected?: string | true) {
    const value = field(key)?.literal;
    if (value === unknown) pending.add(key);
    else if (
      expected !== undefined
        ? value !== expected
        : typeof value !== "string" || !value.trim()
    )
      errors.add("Check " + key);
  }
  function fn(key: string) {
    const f = field(key)?.callback;
    if (f === unknown) pending.add(key);
    else if (f !== true) errors.add("Provide a function for " + key);
  }
  if (send || hook) {
    check("ledger.durable", true);
    fn("ledger.execute");
    if (send) fn("approve");
  }
  if (hook) {
    fn("authorize");
    fn("handle");
    check("owner.tenant");
    check("owner.mailbox");
    const provider = field("owner.provider")?.literal;
    if (provider === unknown) pending.add("owner.provider");
    else if (
      provider === "resend" ||
      provider === "microsoft" ||
      provider === "gmail"
    ) {
      check("binding.provider", provider);
      if (provider === "resend") {
        check("binding.secret");
        check("binding.recipient");
      } else {
        check("binding.audience");
        check("binding.subscription");
        fn("binding.keys");
        for (const key of provider === "gmail"
          ? ["serviceAccount", "accountEmail"]
          : ["directoryId", "clientState"])
          check("binding." + key);
      }
    } else errors.add("Use a supported webhook provider");
    return finish();
  }
  const target = api === "createImapVerificationMessageLookup" ? "config." : "";
  const access =
    send ||
    api.includes("MailboxReader") ||
    api.includes("SyncClient") ||
    api.includes("Imap")
      ? target + "access."
      : "";
  const provider = api.includes("Resend")
    ? "resend"
    : /Graph|Microsoft/.test(api)
      ? "microsoft"
      : /imap/i.test(api)
        ? "imap"
        : "gmail";
  check(access + "provider", provider);
  check(access + "tenant");
  check(access + "mailbox");
  fn(access + "authorize");
  fn(access + "lease");
  for (const key of ["accessToken", "password", "auth.pass"]) {
    const value = field(target + key)?.literal;
    if (value !== absent && value !== undefined && value !== unknown)
      errors.add("Remove raw mailbox credentials");
  }
  if (provider === "imap" && field(target + "secure")?.literal === false)
    errors.add("Use TLS for IMAP");
  return finish();
}
