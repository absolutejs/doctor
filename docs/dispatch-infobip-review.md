# Dispatch Infobip

The 0.5.3 provider reviews createInfobipAdapter, createInfobipOperationsClient, createInfobipWebhookHandler and drainInfobipWebhookInbox with Doctor 0.147.0 or later.

- A bare tenant hostname defaults to HTTPS. The runtime only keeps the origin. Keep credentials out of the URL and load the API key from protected configuration. Check delivery and seen URLs separately.
- Use a protected Dispatch operation. Provide a sender on the message or in defaultSenders for its transport. A channelNames override for that route or nonempty Infobip extensions block protected sends.
- Supply request objects to createBrand, createCampaign and requestNumber. Pass nonblank resource IDs to inspectBrand, inspectCampaign and registerCampaign.
- Return the authenticated account from managed verification. Bind the inbox to the infobip provider, tenant, account and stream. Inline effects need onEvent. Drain in batches of 1 to 500. Synthetic inboxes belong in offline tests.

## Callback regression

The separate [0.5.2 runtime fix](https://github.com/absolutejs/dispatch-adapters/actions/runs/52474107341) preserves numeric epoch milliseconds, including zero. An event with a seen timestamp alone now maps to read. Explicit status takes precedence. The raw provider status and existing deduplication key remain unchanged. The original code failed both the seen-only and inbound timestamp tests. The corrected package passed 16 tests.

Run `bun tests/deep-audits.mjs dispatch-infobip`. An installed consumer uses Dispatch 0.14.6 and offline HTTP responses. It checks validation and send order, protected overrides, registration methods and URL encoding, mismatched accounts, atomic rejection of malformed batches and draining seen and inbound events. The fixtures cannot prove real sender ownership, callback authenticity, registration approval, durable storage or delivery.
