import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const pwa = "@absolutejs/pwa",
  auth = "@absolutejs/auth";
const apis = new Map([
  [pwa, ["createWebPush", "pushServiceWorker"]],
  [
    pwa + "/client",
    [
      "configurePwaPush",
      "recoverPushInstallation",
      "subscribeToPush",
      "unsubscribeFromPush",
    ],
  ],
  [auth, ["auth", "createAuthApplications", "pushRoutes", "nativePushRoutes"]],
  [
    "@absolutejs/devices-expo/push-notifications",
    ["createExpoPushNotificationsCapability"],
  ],
  [
    "@absolutejs/devices-capacitor/push-notifications",
    ["createCapacitorPushNotificationsCapability"],
  ],
]);
export const webPushApis = (pkg: string) =>
  [...apis].filter(([id]) => id === pkg || id.startsWith(pkg + "/"));
export function inspectWebPush(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (call.method || !apis.get(call.from)?.includes(call.name)) return;
  const {
    api,
    errors,
    warnings,
    pending,
    finish,
    get,
    text,
    callback,
    object,
    limit,
    prod,
  } = factoryReview(call, loc, pkg, production, "web-push");
  const older = (min: number) =>
    version?.startsWith("0.") && Number(version.split(".")[1]) < min;
  if (pkg === auth) {
    const root = api.endsWith("Routes")
      ? "config"
      : get("push") !== absent
        ? "push"
        : "nativePush";
    if (get(root) === absent || get(root) === false) return;
    if (older(119))
      warnings.add("Upgrade Auth for revision-checked installations");
    else if (object(root)) {
      callback(root + ".route");
      object(root + ".registrar");
      if (get(root + ".tenant") === absent)
        errors.add("Provide server-owned tenant");
    }
  } else if (pkg !== pwa) {
    for (const name of ["onRegistration", "onUnregistration"]) {
      if (get(name) === absent) {
        if (prod) warnings.add("Wire " + name + " to a verified backend");
      } else callback(name);
    }
  } else if (older(20))
    warnings.add(
      "Upgrade PWA and review legacy subscriptions before enabling push",
    );
  else if (api === "createWebPush") {
    for (const key of ["subject", "publicKey", "privateKey"]) text(key);
    limit("timeoutMs");
    const timeout = get("timeoutMs");
    if (typeof timeout === "number" && timeout > 60000)
      errors.add("Bound timeoutMs to 60000");
    const origins = call.members?.("origins", "list");
    if (
      !origins &&
      get("origins") === unknown &&
      !call.objectLiteral?.("origins")
    )
      pending.add("origins");
    else if (!origins?.length) errors.add("Provide exact HTTPS push origins");
    for (const item of origins ?? []) {
      const v = item.literal("$self");
      if (v === unknown) {
        pending.add("origins");
        continue;
      }
      try {
        const url = new URL(String(v));
        if (url.protocol !== "https:" || url.origin !== v) throw Error();
      } catch {
        errors.add("Use exact HTTPS push origins");
      }
    }
  } else if (api === "pushServiceWorker") {
    if (get("resubscribe") !== absent && get("resubscribe") !== unknown)
      errors.add("Require foreground re-enrollment");
    if (call.objectLiteral?.("resubscribe"))
      errors.add("Remove automatic background registration");
    if (get("actionRoutes") !== absent) {
      const routes = call.members?.("actionRoutes", "registry");
      if (!routes) pending.add("actionRoutes");
      for (const route of routes ?? []) {
        const path = route.literal("$self");
        if (path === unknown) pending.add("actionRoutes");
        else if (typeof path !== "string" || !/^\/(?![\/\\])/.test(path))
          errors.add("Only root-relative action routes are supported");
      }
      if (prod)
        warnings.add(
          "Verify each action against live server permissions and the accepted revision",
        );
    }
  } else if (api === "configurePwaPush") {
    text("applicationServerKey");
    const path = get("endpoint");
    if (path === unknown) pending.add("endpoint");
    else if (
      path !== absent &&
      (typeof path !== "string" || !/^\/(?![\/\\])/.test(path))
    )
      warnings.add("Confirm the registration endpoint is same-origin");
  } else if (api === "recoverPushInstallation") {
    const verified = call.argumentCallback?.(0);
    if (verified === unknown) pending.add("verified removal");
    else if (!verified || verified === absent)
      errors.add("Require independent removal verification");
  } else
    errors.add(
      "Use the Devices capability for verified enrollment and removal",
    );
  return finish();
}
