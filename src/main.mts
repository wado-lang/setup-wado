import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join, resolve as resolvePath } from "node:path";
import { download, extract, reportedVersion, verifyAttestation } from "./install.mts";
import { wadoVersionOf } from "./manifest.mts";
import { listReleases, platformFor, resolve } from "./release.mts";
import { addPath, fail, getInput, group, setOutput } from "./runner.mts";
import { formatVersion } from "./semver.mts";

function runnerDir(name: string): string {
  const dir = process.env[name];
  if (!dir) throw new Error(`${name} is not set; this must run as a GitHub Actions step`);
  return dir;
}

async function requirement(): Promise<string> {
  const version = getInput("wado-version");
  const file = getInput("wado-version-file");
  if (version !== "" && file !== "") throw new Error("give wado-version or wado-version-file, not both");
  if (file !== "") {
    const path = resolvePath(process.env.GITHUB_WORKSPACE ?? ".", file);
    return wadoVersionOf(await readFile(path, "utf8"), file);
  }
  return version === "" ? "latest" : version;
}

async function main(): Promise<void> {
  const token = getInput("github-token");
  const spec = await requirement();
  const platform = platformFor(process.platform, process.arch);
  const { version, tag, asset } = await listReleases(token).then((releases) => resolve(releases, spec, platform));
  const v = formatVersion(version);
  console.log(`Resolved ${JSON.stringify(spec)} to ${tag}`);

  const work = await mkdtemp(join(runnerDir("RUNNER_TEMP"), "setup-wado-"));
  try {
    const archive = join(work, asset.name);
    await group(`Download ${asset.name}`, () => download(asset, archive));
    console.log(`SHA-256 matches ${asset.digest}`);
    await group("Verify build provenance attestation", () => verifyAttestation(archive, tag, token));

    const dir = await extract(archive, join(runnerDir("RUNNER_TOOL_CACHE"), "wado", v, process.arch), platform);
    const exe = join(dir, platform.exe);
    const reported = await reportedVersion(exe);
    if (reported !== `wado ${v}`) throw new Error(`${exe} reports ${JSON.stringify(reported)}, expected "wado ${v}"`);

    addPath(dir);
    setOutput("wado-version", v);
    setOutput("wado-path", exe);
    console.log(`Installed ${reported} at ${exe}`);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

main().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));
