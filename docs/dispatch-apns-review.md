# Dispatch APNs

The 0.5.3 provider checks both createApnsAdapter and createApnsProviderToken with Doctor 0.147.0 or later. Use the registered bundle, team and key identifiers and load the signing key from protected configuration. Supply issuedAt in Unix seconds. Confirm the environment matches the device route. A synthetic transport needs a send function and belongs in test wiring.

Use protected Dispatch push operations. Calling the returned adapter's send directly bypasses the expected caller and is rejected. Choose priority 5 or 10 and leave the request ID to Dispatch. Static inspection cannot establish key validity, registration ownership, receipt authenticity or delivery.

Run `bun tests/deep-audits.mjs dispatch-apns` for the published archive. The installed consumer uses Dispatch 0.14.5, an ephemeral P-256 key, fixture authorization and a mocked HTTP/2 connection. It checks denial of direct and synthetic dispatcher sends, then exercises protected sends, ID echo, token reuse and disposal. Invalid priorities, oversized UTF-8 payloads and supplied IDs must produce no requests. No Apple account or live device is involved.
