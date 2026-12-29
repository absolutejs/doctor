# CLI provider audit

[CLI 0.3.0-beta.6](https://github.com/absolutejs/cli/commit/dee5aec62a66e9f325391ef2ce66b54992ae1572) ships the provider. With Doctor 0.147.0 or later run `absolute-doctor --package @absolutejs/cli --production` from the project. The CLI uses Bun and declares a bun-types peer. Deploy, Secrets, database drivers, Drizzle and Playwright are optional for the configuration checks.

## Configuration

The single public factory `defineConfig` returns its input unchanged. Doctor checks visible configuration without importing the project module or calling the factories.

- A broker provides `resolve`, `rotate` and `fingerprint`. An adapter provides `fetch`. When present, `list`, `put` and `remove` must be callable. Confirm that the operations needed by each command are implemented.
- Give each deployment a unique stage name. Stage lookup chooses the first matching entry. Supply a target factory and remote environment path. Release commands also require a deployer with the capability for that verb.
- Use uppercase environment names beginning with a letter or underscore. Extras must contain strings. A nonempty secret list requires a broker. Remove repeated names and collisions between extras and secrets before running an environment command.
- The default environment file mode is `600`. In production, review explicit octal modes granting access to group or other users. Check symbolic modes, ownership, reload commands and target-side permissions separately.

## Verification

The [source fixtures](../tests/provider-cases.json) exercise literal, invalid, dynamic and production configurations. The [installed consumer](../tests/cli-consumer.mjs) runs the packaged command with a synthetic broker and a fake target. It verifies JSON differences without exposing the value, then checks unknown stages, collisions, invalid keys, missing brokers and missing deployers. It never pushes an environment file or performs a rollback.

The provider cannot establish callback behavior, config discovery in every working directory, remote path accessibility, database migration safety or browser availability. Database and browser commands can run independently of this config. Use their own checks before deployment.
