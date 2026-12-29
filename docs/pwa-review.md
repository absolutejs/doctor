# PWA audit

Run `bun tests/deep-audits.mjs pwa` for 114 source examples and an installed worker and browser fixture. Use `bun tests/deep-audits.mjs --runtime-fixes pwa` to replay the earlier install patch.

## Integration checks

- Supply a manifest name, short name and icons. Check shortcut destinations, share target parameters and display mode. Keep service worker action routes root-relative. Restrict offline caching to public assets and precache a fallback page.
- Enable sync in the generated worker before provisioning the client. Keep registration, push, sync, identity and release probes on the same origin. Absolute origins need host review. Provide a public application server key for push registration.
- Configure exact HTTPS push origins or a supported wildcard subdomain. Keep the private key outside source. Bind a current, enabled Web Push registration and use the Dispatch store and protection callbacks. Send to a tenant and a user, device, topic or list of subscription IDs.
- Initialize install handling at boot and call the prompt from a user gesture. Supply a release ID for release polling. Check delay and timeout ranges and provide a busy-state veto for unsaved application work.

## Release evidence

[Runtime 0.21.4](https://github.com/absolutejs/pwa/pull/13) consumes the deferred install event before waiting on browser promises. Concurrent calls cannot reuse it. Installation cannot clear a pending choice, a replacement keeps its own choice, and a rejected prompt stays consumed.

[Provider 0.21.5](https://github.com/absolutejs/pwa/pull/14) covers 15 imports and four sender methods. Both builds passed 73 tests. The installed fixture runs the generated script with a synthetic worker global, checks event registration and activation, verifies server-side fallbacks and dispatch refusal, and replays all four install cases. It does not perform a real browser installation, persist a browser cache, request permission or send push messages.
