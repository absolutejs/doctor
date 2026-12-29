# Media audit

Run `bun tests/deep-audits.mjs media` to verify the pinned beta, exercise 112 source examples and run the installed consumer. Run `bun tests/deep-audits.mjs --runtime-fixes media` for the earlier runtime patch.

## Wiring checks

- Use raw signed 16-bit little-endian PCM for noise processing and redaction. The frame adapter and Krisp expect mono input. Choose a positive frame size and supply a callable processor. Keep redaction intervals inside the recording and tone frequency below half the sample rate.
- Bound FFmpeg processing to 2 through 16,777,216 bytes and 1 through 60,000 ms. Match filter settings to the selected mode. An RNNoise model needs an absolute path without traversal. Static checks cannot verify model availability.
- Identify frames and their source. Supply named transforms and processor callbacks. Set explicit queue limits for production and use drop or reject on overflow. A resampling plan describes a conversion and does not itself convert audio.
- Check telephony envelopes, serializer configuration and transport callbacks. Configure the dropped audio warning at or below the failure threshold. Review custom deny lists because they replace the default list.
- Review generated Markdown and summaries independently. The report redaction helper works on structured data. Cyclic copies remain cyclic and must be converted to serializable data before writing JSON.

## Runtime evidence

[Runtime beta.32](https://github.com/absolutejs/media/pull/8) fixes a repeated-reference leak in report redaction. Three aliases of a single object could leave the third copy unredacted. The traversal now reuses the sanitized copy, handles array cycles and checks denied descendants even in an allowed container. The patch also preserves the SDK receiver for Krisp processing and close, and keeps the energy gate open during active speech with zero hold.

[Provider beta.33](https://github.com/absolutejs/media/pull/9) covers 19 imports and 15 returned methods. Both builds passed 90 tests. The installed consumer uses synthetic PCM, a class with private state, partial frames, offline telephony and a local transport. When FFmpeg is available, it also processes one second of silent PCM and checks output size and format. Both archives passed with FFmpeg 6.1.1. No commercial SDK, live carrier or microphone was used.
