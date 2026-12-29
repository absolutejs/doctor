# Dispatch FCM

Use FCM 0.5.3 with Doctor 0.147.0 or later. The provider checks createFcmAdapter, its send method and validateFcmMessage. Keep the project ID aligned with the registered native route. Default credentials are supported. An explicit auth client needs getClient and overrides credentials. Keep private keys out of source. Synthetic fixtures need both auth and fetch. Live routes use the built-in transport.

Use Dispatch push with an explicit device. Dispatch 0.14 checks recipient preferences and suppresses opaque topic and condition audiences even if authorizeAudience would approve them. Offline validation accepts explicit topic names. The [0.5.2 runtime fix](https://github.com/absolutejs/dispatch-adapters/commit/f0b933e28fa5ad44cc54c7d9c9111ec895e633d3) rejects a destination that becomes empty after stripping the topic prefix. The regression failed before the fix and all 11 package tests passed afterward.

Omit validateOnly and leave absolutePushReceipt to Dispatch. Android and web push data overrides can obscure receipt information. The static size check only identifies obviously oversized literal fields. Use validateFcmMessage to check the encoded payload offline.

Run `bun tests/deep-audits.mjs dispatch-fcm`. The installed test uses Dispatch 0.14.6, google-auth-library 10.9.1, a fixture token source and a mocked HTTPS request. It checks direct and synthetic denial, audience suppression, reserved fields, UTF-8 size, string data conversion, receipt capture and rejection of a response from a different project. It cannot establish live credentials, device ownership or delivery.
