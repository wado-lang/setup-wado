import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { formatVersion, parseVersion, type Version, VersionReq } from "../src/semver.mts";

const universe: Version[] = [];
for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) universe.push([a, b, c]);

const rows = readFileSync(new URL("./semver-oracle.tsv", import.meta.url), "utf8").split("\n").slice(0, -1);

for (const row of rows) {
  const [req, expected] = row.split("\t") as [string, string];
  test(`VersionReq ${JSON.stringify(req)} agrees with Rust's semver`, () => {
    if (expected === "ERR") {
      assert.throws(() => VersionReq.parse(req));
      return;
    }
    const parsed = VersionReq.parse(req);
    const actual = universe.filter((v) => parsed.matches(v)).map(formatVersion);
    assert.deepEqual(actual, expected === "" ? [] : expected.split(" "));
  });
}

test("pre-release versions and build metadata are refused", () => {
  for (const req of ["1.2.3-beta", "1.2.3+build", ">=1-alpha"]) {
    assert.throws(() => VersionReq.parse(req), /pre-release versions and build metadata/);
  }
});

test("parseVersion takes MAJOR.MINOR.PATCH only", () => {
  assert.deepEqual(parseVersion("0.0.43"), [0, 0, 43]);
  for (const text of ["v0.0.43", "0.0", "0.01.1", "1.2.3-rc", "1.2.3.4", ""]) assert.equal(parseVersion(text), null);
});
