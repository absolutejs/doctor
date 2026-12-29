# Dispatch WhatsApp Cloud

WhatsApp Cloud 0.3.3 provides Doctor checks for three entry points and the returned send method. Use Doctor 0.147.0 or later.

- Use a numeric phone number ID and an explicit Graph version such as `v27.0`. Keep the access token, subscription verification token and app secret in private configuration. Doctor flags literal production credentials and never prints their values.
- Send through Dispatch authorization with WhatsApp transport. If specifying a sender, use the configured phone number ID. Choose text or a template with the approved language and consecutive positional variables starting at 1. Handle scheduling, retention and fallback outside this adapter.
- Use the subscription query and verification token for the initial challenge. For events, preserve the original bytes, supply the full `X-Hub-Signature-256` header and app secret, and bind decoding to the configured number. Static checks cannot verify the body or establish authenticity. They leave runtime data pending.

## Runtime regressions

Six tests failed before the [0.3.2 runtime release](https://github.com/absolutejs/dispatch-adapters/actions/runs/52482576050). An empty scheduling string now fails before HTTP instead of sending immediately. Blank acceptance IDs cannot report success. Signed delivery events reject blank or non-string message IDs and timestamps beyond the supported date range.

Run `bun tests/deep-audits.mjs dispatch-whatsapp-cloud` for 48 static examples and the installed consumer. Dispatch 0.14.6 exercises authorization, template ordering, skipped parameter keys, scheduling rejection, Graph URL and redirect policy with intercepted fetch. A synthetic signed callback verifies timestamp conversion, number isolation, tamper rejection and malformed event handling. All 13 package tests passed. No live Graph requests were made.
