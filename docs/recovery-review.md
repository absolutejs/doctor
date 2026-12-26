# Recovery report review

Run `absolute-doctor --recovery --evidence report.json` with a fresh private
report from the Recovery controller. Follow the [report requirements](../README.md#recovery-evidence)
for readiness, fleet and cutover checks. The report must come from the
intended deployment. Doctor cannot verify the producer or perform a restore.

The [consumer](../tests/recovery-consumer.mjs) exercises report validation
without a running controller. Repeat the host's recovery drill separately.
