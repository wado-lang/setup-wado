import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { download } from "../src/install.mts";

const body = Buffer.from("wado archive bytes");
const digest = `sha256:${createHash("sha256").update(body).digest("hex")}`;
const server = createServer((_req, res) => res.end(body));
let url = "";
let dir = "";

before(async () => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/a.tar.gz`;
  dir = await mkdtemp(join(tmpdir(), "setup-wado-test-"));
});

after(async () => {
  server.close();
  await rm(dir, { recursive: true, force: true });
});

test("download keeps a file whose SHA-256 matches", async () => {
  const path = join(dir, "ok");
  await download({ name: "a.tar.gz", digest, browser_download_url: url }, path);
  assert.deepEqual(await readFile(path), body);
});

test("download fails on a SHA-256 mismatch", async () => {
  const wrong = `sha256:${"0".repeat(64)}`;
  await assert.rejects(download({ name: "a.tar.gz", digest: wrong, browser_download_url: url }, join(dir, "bad")), /SHA-256 is sha256:/);
});

test("download fails when the release records no digest", async () => {
  await assert.rejects(download({ name: "a.tar.gz", digest: null, browser_download_url: url }, join(dir, "none")), /no SHA-256 digest/);
});
