import assert from "node:assert/strict";
import { test } from "node:test";
import { wadoVersionOf } from "../src/manifest.mts";

test("reads wado-version from [package]", () => {
  const toml = `[package]\nname = "app"\nwado-version = ">=0.0.40" # pinned\n\n[dependencies]\n`;
  assert.equal(wadoVersionOf(toml, "wado.toml"), ">=0.0.40");
});

test("reads wado-version from [workspace.package], CRLF and literal strings too", () => {
  const toml = "[workspace]\r\nmembers = []\r\n\r\n[workspace.package]\r\nwado-version = '^0.1'\r\n";
  assert.equal(wadoVersionOf(toml, "wado-workspace.toml"), "^0.1");
});

test("ignores the key outside the two sections", () => {
  const toml = `[dependencies]\nwado-version = "1"\n[package]\nname = "app"\n`;
  assert.throws(() => wadoVersionOf(toml, "wado.toml"), /wado\.toml sets no wado-version/);
});
