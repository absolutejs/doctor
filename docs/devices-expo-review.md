# Devices Expo

Use the root adapter in the native app and the bridge entry in a WebView. A bridge host needs a device adapter and event emitter. The WebView transport needs request and subscription functions. Advertise only capabilities supplied by the host. A capability name cannot grant permission. Test origin controls, native configuration and permission prompts in the application.

The package checks 16 imports and 20 returned methods. Use a nonempty storage prefix. Pass native modules directly for capabilities with injectable bindings. Local notifications and documents take operation options on their methods. Push registration hooks belong on the factory. Pair backend registration with removal and keep raw push tokens on the native side.

Photo and document picks accept limits from 1 to 100. Transforms require positive width and height and accept integer quality from 0 through 100. Document writes use leaf names and positive byte limits. Check notification IDs, title, body, timestamps and data before scheduling. Location watchers need a callback and positive polling intervals.

## Verification

[Runtime 0.0.17](https://github.com/absolutejs/devices/commit/6ee66a2094d31f5e8d8f76b179d74018d3523f5a) closes an event subscription when loading queued restored operations fails. A failing regression left one listener active after the subscription promise rejected. Tests cover a rejected request, malformed queue, successful resubscription and cleanup.

The [0.0.17 build](https://github.com/absolutejs/devices/actions/runs/52467858142) matched the local archive with integrity `sha512-sbUTFEdVJjbjqPObEYvhq2rzfeCxaPxmnIFZM14mVmvEQFSO7XzwjB2i4jihjIsLb4t1jnDrYQegIinGGTlggg==`.

Replay the [provider release](provider-releases.md) with `bun tests/deep-audits.mjs devices-expo`. The [installed consumer](../tests/devices-expo-consumer.mjs) uses Devices 0.7.5 with an in-memory bridge. It also checks deduplication of queued and live events, repeat cleanup, storage and clipboard round trips, excluded capabilities and rejection of unknown requests. It does not start React Native or contact notification services.
