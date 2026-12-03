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

test("text inside a multi-line string is not a key", () => {
  const toml = `[package]\ndescription = """\nwado-version = "=0.0.14"\n"""\nwado-version = "=0.0.43"\n`;
  assert.equal(wadoVersionOf(toml, "wado.toml"), "=0.0.43");
});

test("dotted keys, inline tables and quoted headers name the same key", () => {
  assert.equal(wadoVersionOf(`package.wado-version = "^0.1"\n`, "wado.toml"), "^0.1");
  assert.equal(wadoVersionOf(`package = { wado-version = "^0.2" }\n`, "wado.toml"), "^0.2");
  assert.equal(wadoVersionOf(`["package"]\n"wado-version" = "^0.3"\n`, "wado.toml"), "^0.3");
});

test("ignores the key outside the two sections", () => {
  const toml = `[dependencies]\nwado-version = "1"\n[package]\nname = "app"\n`;
  assert.throws(() => wadoVersionOf(toml, "wado.toml"), /wado\.toml sets no wado-version/);
});

test("a value that is not a string is an error", () => {
  assert.throws(() => wadoVersionOf(`[package]\nwado-version = 1\n`, "wado.toml"), /must be a string/);
});

test("a file that is not TOML is an error naming it", () => {
  assert.throws(() => wadoVersionOf(`[package\n`, "wado.toml"), /wado\.toml is not valid TOML/);
});
