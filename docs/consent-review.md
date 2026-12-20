# Tracking consent review

Run `absolute doctor --consent` or `absolute-doctor --consent` with Consent 0.3 or later. The provider checks store categories, GPC configuration, account updates, guard startup, regional settings, resolver freshness and proxy configuration. Dynamic settings require runtime verification. Metadata-only mode skips the installed provider.

## Migration checks

Follow the [0.3 migration guide](https://github.com/absolutejs/consent#migrating-to-03). Verify that a trusted country beats the browser zone and that an unknown country cannot enable tracking. Have the edge overwrite each trusted header. Ensure a missing hop produces no lookup. Refresh a stale IP database with a failed download and confirm the region remains unknown without other trusted evidence.

Use network inspection on a clean browser profile. Check GPC both before hydration and after restoring an accepted account. A covered tracker should produce zero requests while blocked. Revoke during asynchronous startup and verify abort, cleanup and a single restart on re-grant. Review older account snapshots for ambiguous grants separately from the browser migration. Sync only explicit per-category decisions.

## Reproduce

Run `bun run build` and `bun tests/consent-consumer.mjs` from Doctor. Repeat with `ABSOLUTE_SPEC=0.20.0-beta.564`. Set CONSENT_SPEC to a candidate tarball for local verification. The fixture checks ten invalid calls, valid inputs, privacy, metadata-only behavior and the installed server and browser exports.

From Consent run `bun run build` then `node scripts/browser.mjs` with CHROME_BIN pointing to Chrome. Set DBIP_SAMPLE to a DB-IP Lite country CSV gzip file to enable both optional database tests. These checks use fixtures and a browser with intercepted requests.
