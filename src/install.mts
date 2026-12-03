import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { type Asset, type Platform, REPO } from "./release.mts";

const run = promisify(execFile);

// Downloads `asset` to `path` and fails unless its SHA-256 equals the digest
// the release records for it.
export async function download(asset: Asset, path: string): Promise<void> {
  if (asset.digest === null || !asset.digest.startsWith("sha256:")) {
    throw new Error(`${asset.name} has no SHA-256 digest in its release`);
  }
  const response = await fetch(asset.browser_download_url, { headers: { "user-agent": "setup-wado" } });
  if (!response.ok || response.body === null) {
    throw new Error(`GET ${asset.browser_download_url}: ${response.status} ${response.statusText}`);
  }
  const hash = createHash("sha256");
  const tee = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      hash.update(chunk);
      callback(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body), tee, createWriteStream(path));
  const actual = `sha256:${hash.digest("hex")}`;
  if (actual !== asset.digest) throw new Error(`${asset.name}: SHA-256 is ${actual}, the release records ${asset.digest}`);
}

// Fails unless `path` carries a build provenance attestation from wado's
// release workflow, run on a GitHub-hosted runner for exactly `tag`.
export async function verifyAttestation(path: string, tag: string, token: string): Promise<void> {
  const args = [
    "attestation",
    "verify",
    path,
    "--repo",
    REPO,
    "--signer-workflow",
    `${REPO}/.github/workflows/release.yml`,
    "--source-ref",
    `refs/tags/${tag}`,
    "--deny-self-hosted-runners",
  ];
  try {
    const { stdout, stderr } = await run("gh", args, { env: { ...process.env, GH_TOKEN: token } });
    process.stdout.write(stdout + stderr);
  } catch (e) {
    const err = e as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
    if (err.code === "ENOENT") {
      throw new Error("the GitHub CLI (`gh`) is not on PATH; it verifies the attestation, so install it before this step");
    }
    throw new Error(`attestation verification failed for ${path}:\n${err.stdout ?? ""}${err.stderr ?? ""}`);
  }
}

// Unpacks the archive into `dest` and returns the directory holding `wado`.
export async function extract(archive: string, dest: string, platform: Platform): Promise<string> {
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true });
  // Windows' own bsdtar reads zip; a GNU tar earlier on PATH (Git's) does not.
  const tar = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  await run(tar, ["-xf", archive, "-C", dest]);
  const dir = join(dest, platform.dir);
  await access(join(dir, platform.exe));
  return dir;
}

export async function reportedVersion(exe: string): Promise<string> {
  const { stdout } = await run(exe, ["--version"]);
  return stdout.trim();
}
