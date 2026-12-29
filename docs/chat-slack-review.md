# Chat Slack provider audit

[Chat Slack 0.2.2](https://github.com/absolutejs/chat-adapters/commit/cbc52c75fd854441be0a118918ea3dfdd61e420d) ships the provider. Run `absolute-doctor --package @absolutejs/chat-slack --production` with Doctor 0.147.0 or later. The adapter depends on Linked Providers 0.1.0. The [installed consumer](../tests/chat-slack-consumer.mjs) uses Chat 0.1.3 within the declared `^0.1.0` peer range.

## Grant and selection

Use server-owned `ownerRef` and `bindingId`. Supply both resolver callbacks and a durable tenant scope in production. Check that visible scope IDs agree with the adapter. Workspace history needs the `slackuser` grant for `background_sync`. A synthetic resolver is suitable for isolated tests. Keep the request timeout a positive integer in milliseconds.

The default selection reads joined public channels. Each selected type needs both read and history scopes. Check the following prefixes before enabling access.

| Type | Scope prefix |
| --- | --- |
| public_channel | channels |
| private_channel | groups |
| im | im |
| mpim | mpim |

## Pagination and verification

Start with `listConversations(null)` and `listMessages(channelId, null)`. Keep each cursor with its channel and continue until the next cursor is null, even after an empty page. The adapter preserves full timestamp strings and skips the parent when reading thread replies. Use history pages for this adapter. Chat's optional `readChanges` method is absent, so `syncChatPage` returns `unsupported`.

The [source fixtures](../tests/provider-cases.json) cover both list calls, invalid selections, dynamic values, resolver mismatches and cross-channel cursors. The installed test supplies synthetic grants and a fake transport. It verifies that a mismatched owner stops before transport, a nonmember receives no public history, replies exclude the parent, and a 429 preserves the retry interval. It never contacts Slack.

Inspect live grant scopes, current membership, workspace limits and opaque cursor freshness separately. The error constructor is outside the source checks. Failures at runtime may arrive as a Slack error inside a successful HTTP response.
