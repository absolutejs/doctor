# Dispatch Postmark

The Postmark 0.3.3 provider reviews createPostmarkAdapter and its returned send method with Doctor 0.147.0 or later. Supply a client with sendEmail. The sender may come from defaultFrom or the individual email. Set a nonblank messageStream only when overriding the default. Use Dispatch email with separate address entries. Keep recipient overrides out of headers.

The default mapper extracts the string tag and forwards other string values. Custom mapMetadata results use capitalized Tag and Metadata. Doctor checks simple literal return values and leaves dynamic results for runtime review. A valid static shape cannot prove sender verification, stream ownership, live recipient preferences, retry policy or delivery.

The [0.3.2 runtime fix](https://github.com/absolutejs/dispatch-adapters/commit/87fe7776d39e823920d559f56432e72ec0bce4a8) rejects whitespace-only senders before the client call. The regression failed before the fix and covers both a blank default and an explicit blank override. All 21 package tests passed.

Run `bun tests/deep-audits.mjs dispatch-postmark`. The installed test uses Dispatch 0.14.6, the Postmark 5.1.0 peer and a recording client. It checks direct send denial, blocked recipient overrides, address serialization, sender and stream selection, tag extraction, metadata filtering and the recipient, sender, credential and rate-limit failure hints. No email is sent.
