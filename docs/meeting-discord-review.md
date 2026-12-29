# Discord meeting adapter audit

Run `bun tests/deep-audits.mjs meeting-discord` to verify the pinned beta, exercise 66 source examples and run the installed adapter. Use `bun tests/deep-audits.mjs --runtime-fixes meeting-discord` to replay the separate runtime fix.

## Join and output checks

- Use distinct numeric ID strings for the guild and voice channel. The manager supplies the channel as its per-session target. Pass a bot token from a secret source or a logged-in client. The client takes precedence.
- Set positive ready and reconnect timeouts. Zero disables automatic leave. Plan who stops the meeting if you disable it. The base empty-channel grace defaults to five minutes.
- Subscribe to source events and pass a handler. Supply 48 kHz mono or stereo PCM for playback. Use a complete interleaved stereo buffer for downmixing. Doctor cannot inspect its audio content.
- Check that channel chat is available and handle rejection. Static checks cannot establish guild membership, intents, permissions or successful playback.

## Runtime evidence

[Runtime beta.22](https://github.com/absolutejs/meeting-adapters/pull/9) rejects voice channels from another guild, refuses unavailable chat and guards against a pending channel fetch joining or sending after stop. Previously a chat call could report success without sending anything.

[Provider beta.23](https://github.com/absolutejs/meeting-adapters/pull/10) covers three imports and five returned methods. Both local builds passed 18 tests. The installed consumer verifies target selection, cancellation, chat rejection, listener cleanup, stereo conversion and the compile asset declaration. It injects a client and simulates the voice connection. It does not log in to Discord, load a native codec or post real messages.
