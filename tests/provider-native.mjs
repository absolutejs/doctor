// Verify npm binary bytes without installing or running a platform package.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, verify } from "node:crypto";
import releases from "../docs/provider-releases.json" with { type: "json" };

// Pinned from absolutejs/bvm at 7a00d1c5a8ca0215909a1b3deb624a76fa31f806, install.sh.
const key = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAQl0pUETGfqE4xLc4YcFrN/Yu1aZDVbDjkkF5HSTn7p0=
-----END PUBLIC KEY-----`;
function fetchBytes(url) {
  return execFileSync(
    "curl",
    ["--proto", "=https", "-fsSL", "--retry", "3", "--max-time", "90", url],
    { maxBuffer: 64 * 1024 * 1024 },
  );
}
for (const [name, command] of [
  ["bvm", "bvm"],
  ["vue-check", "vue-check-codegen"],
]) {
  const { version, platforms } = releases[name];
  const url =
    "https://github.com/absolutejs/" +
    name +
    "/releases/download/v" +
    version +
    "/SHASUMS256.txt";
  const sums = fetchBytes(url);
  if (name === "bvm") {
    const signature = Buffer.from(
      fetchBytes(url + ".sig")
        .toString()
        .trim(),
      "base64",
    );
    assert(verify(null, sums, key, signature), "BVM release signature");
  }
  const lines = sums.toString().trim().split(/\r?\n/);
  assert.equal(lines.length, 6);
  for (const os of ["linux", "darwin", "windows"]) {
    for (const arch of ["x64", "arm64"]) {
      const platform = os + "-" + arch;
      const pkg = name + "-" + platform;
      const { sha256, integrity } = platforms[pkg];
      const suffix = os === "windows" ? ".exe" : "";
      assert(
        lines.includes(sha256 + "  " + command + "-" + platform + suffix),
        pkg,
      );
      const bytes = fetchBytes(
        "https://registry.npmjs.org/@absolutejs/" +
          pkg +
          "/-/" +
          pkg +
          "-" +
          version +
          ".tgz",
      );
      assert.equal(
        "sha512-" + createHash("sha512").update(bytes).digest("base64"),
        integrity,
        pkg,
      );
      const binary = execFileSync(
        "tar",
        ["-xOzf", "-", "package/bin/" + command + suffix],
        { input: bytes, maxBuffer: 64 * 1024 * 1024 },
      );
      assert.equal(
        createHash("sha256").update(binary).digest("hex"),
        sha256,
        pkg,
      );
      console.log(pkg, version, "verified");
    }
  }
}
