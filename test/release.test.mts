import assert from "node:assert/strict";
import { test } from "node:test";
import { platformFor, type Release, resolve } from "../src/release.mts";

const linux = platformFor("linux", "x64");

function release(tag: string, extra: Partial<Release> = {}): Release {
  return {
    tag_name: tag,
    draft: false,
    prerelease: false,
    assets: [{ name: linux.archive, digest: `sha256:${tag}`, browser_download_url: `https://example.test/${tag}` }],
    ...extra,
  };
}

const releases = [
  release("v0.0.13"),
  release("v0.0.14"),
  release("v0.0.43"),
  release("v0.0.42"),
  release("v0.1.0", { draft: true }),
  release("v0.2.0", { prerelease: true }),
  release("nightly"),
];

test("latest is the highest version, not the most recent entry", () => {
  assert.equal(resolve(releases, "latest", linux).tag, "v0.0.43");
});

test("a requirement takes the highest version it matches", () => {
  assert.equal(resolve(releases, "<0.0.43", linux).tag, "v0.0.42");
  assert.equal(resolve(releases, "=0.0.14", linux).asset.digest, "sha256:v0.0.14");
});

test("releases without provenance, drafts and pre-releases are never chosen", () => {
  assert.throws(() => resolve(releases, "=0.0.13", linux), /before 0\.0\.14/);
  assert.throws(() => resolve(releases, ">=0.1", linux), /no release/);
});

test("a release lacking this platform's archive fails", () => {
  assert.throws(() => resolve([release("v0.0.43", { assets: [] })], "latest", linux), /has no asset wado-linux-x86_64\.tar\.gz/);
});

test("platforms map to wado's release assets", () => {
  assert.deepEqual(platformFor("win32", "arm64"), { archive: "wado-windows-aarch64.zip", dir: "wado-windows-aarch64", exe: "wado.exe" });
  assert.equal(platformFor("darwin", "arm64").archive, "wado-darwin-arm64.tar.gz");
  assert.throws(() => platformFor("darwin", "x64"), /no build for darwin-x64/);
});
