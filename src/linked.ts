import { factoryReview } from "./factoryReview.js";
import { unknown, type ImportedCall, type SourceLocation } from "./source.js";
const auth = "@absolutejs/auth",
  shared = "@absolutejs/linked-providers",
  git = "@absolutejs/git";
const offline = [
  "createLinkedProviderCredentialResolver",
  "createOAuthAccountLinkedProviderCredentialResolver",
  "createOAuthLinkedProviderCredentialResolver",
];
const factories = [
  "createScopedLinkedResolver",
  ...offline,
  "createCoordinatedOAuthLinkedProviderCredentialResolver",
  "createNeonOAuthLinkedProviderCredentialResolver",
  "createPostgresLinkedAccountStore",
  "createNeonLinkedAccountStore",
];
const rules = new Map<string, string[]>([
  [shared, ["createScopedLinkedResolver"]],
  [auth, factories],
  [auth + "/linked-providers", factories],
  ["@absolutejs/chat-slack", ["createSlackChatAdapter"]],
  ["@absolutejs/rag", ["createRAGLinkedConnectorSyncSource"]],
  ["@absolutejs/esign", ["linkedESignProvider"]],
]);
for (const [sub, client] of Object.entries({
  "github-app": "GitHubApp",
  gitlab: "GitLab",
  bitbucket: "Bitbucket",
  gitea: "Gitea",
  "azure-devops": "AzureDevOps",
}))
  rules.set(git + "/" + sub + "-user", ["create" + client + "UserClient"]);
export const linkedApis = (pkg: string) =>
  [...rules].filter(([from]) => from === pkg || from.startsWith(pkg + "/"));
export function inspectLinked(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (call.method || !rules.get(call.from)?.includes(call.name)) return;
  const {
    api,
    prod,
    errors,
    pending,
    warnings,
    finish,
    callback,
    text,
    get,
    required,
    object,
    limit,
  } = factoryReview(call, loc, pkg, production, "linked");
  const min =
    (
      {
        "@absolutejs/auth": "0.118.0",
        "@absolutejs/git": "0.32.0",
        "@absolutejs/chat-slack": "0.2.0",
        "@absolutejs/rag": "0.39.0",
      } as Record<string, string>
    )[pkg] ?? "0.1.0";
  if (!version || !Bun.semver.satisfies(version, ">=" + min))
    errors.add("Upgrade for scoped linked accounts");
  if (offline.includes(api)) {
    if (prod || get("synthetic") !== true)
      errors.add("Legacy resolution is limited to explicit offline fixtures");
    return finish();
  }
  if (api.endsWith("AccountStore")) {
    if (object("cipher")) {
      callback("cipher.encrypt");
      callback("cipher.decrypt");
    }
    if (api.startsWith("createNeon")) text("databaseUrl");
    else callback("query");
    return finish();
  }
  if (pkg !== auth && pkg !== shared) {
    const key = pkg === git ? "credentials" : "resolver";
    if (api === "linkedESignProvider") {
      if (prod && get("mode") === "synthetic")
        errors.add("Remove synthetic credentials");
      if (get("$self") !== unknown) errors.add("Supply a scoped resolver");
      for (const field of ["ownerRef", "provider"]) {
        const value = call.argumentLiteral?.(1, field);
        if (value === unknown) pending.add(field);
        else if (typeof value !== "string" || !value.trim())
          errors.add("Supply nonblank " + field);
      }
      const factory = call.argumentCallback?.(2);
      if (factory === unknown) pending.add("provider factory");
      else if (factory !== true) errors.add("Supply a provider factory");
      pending.add("scoped host resolver");
    } else if (object(key)) {
      if (prod && get(key + ".mode") !== "durable")
        errors.add("Require a durable scoped resolver");
      callback(key + ".resolveCredential");
      callback(key + ".getAccessToken");
    }
    return finish();
  }
  if (object("scope")) {
    for (const field of [
      "tenant",
      "grantId",
      "ownerRef",
      "bindingId",
      "connectorProvider",
      "externalAccountId",
      "purpose",
    ])
      text("scope." + field);
    const purpose = get("scope.purpose");
    if (
      typeof purpose === "string" &&
      ![
        "interactive_test",
        "agent_action",
        "background_sync",
        "backfill",
      ].includes(purpose)
    )
      errors.add("Unknown linked purpose");
    if (!call.isArray?.("scope.requiredScopes")) {
      if (get("scope.requiredScopes") === unknown)
        pending.add("scope.requiredScopes");
      else errors.add("Provide explicit scope.requiredScopes");
    }
  }
  callback("authorize");
  required("maxLeaseMs");
  limit("maxLeaseMs");
  if (get("allowNonExpiring") === true)
    warnings.add("Verify non-expiring provider terms");
  if (api.includes("OAuth")) required("providersConfiguration");
  if (api.startsWith("createNeon")) {
    text("databaseUrl");
    required("cipher");
  } else if (object("store")) {
    if (get("store.durable") !== true)
      errors.add("Use a durable transactional store");
    callback("store.read");
    callback("store.commit");
  }
  return finish();
}
