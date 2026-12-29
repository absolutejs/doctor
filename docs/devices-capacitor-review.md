# Devices Capacitor

Install the plugin matching each capability subpath. Pass native bindings directly to capability factories except push notifications, which takes a `bindings` option alongside the registration hooks. The root adapter accepts its own bindings and capability objects. Use distinct nonempty prefixes for storage and the vault. Provide a callback for `withLock` and keep changes to the locked key inside it.

Check that push permission is granted. Route registration tokens directly to a trusted backend. Pair registration with removal on sign-out. The registration timeout defaults to 15 seconds. Push delivery and token validity require a device test.

The package checks 15 factory imports and 24 returned methods. Camera transforms need positive integer width and height, with quality from 0 through 100. Use leaf names for document writes, positive byte limits and credential-free HTTP(S) share URLs. Allow zero for location maximum age and use positive timeouts and watch intervals. Local notifications need a positive signed 32-bit ID, nonblank title and body, and a valid timestamp when scheduled.

## Verification

[Runtime 0.8.6](https://github.com/absolutejs/devices/commit/7cf9a4fe5d5f88dc9b3bb538a16a06749a840198) removes a registration error listener that finishes attaching after timeout and disable. The regression failed before the change. The [build](https://github.com/absolutejs/devices/actions/runs/52466891456) matched the local archive with integrity `sha512-rDCBytYGKCf02ahg3d5KViTNycHEIH/9S/C0QObcl3SBS8nZ+zKDhNRh103RiGXDSyGNCj3lRPseicQKgv1ofw==`.

Replay the [separate provider release](provider-releases.md) with `bun tests/deep-audits.mjs devices-capacitor`. The [installed consumer](../tests/devices-capacitor-consumer.mjs) checks timeout cleanup, retry, iOS token routing, backend removal before native unregistration and lease release on failure. The fixture uses injected plugins. It cannot verify Keychain, Keystore, real device permissions, native project configuration or backend behavior.
