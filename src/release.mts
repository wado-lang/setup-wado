import { compareVersions, formatVersion, parseVersion, type Version, VersionReq } from "./semver.mts";

export const REPO = "wado-lang/wado";

// The first release whose archives carry a SLSA build provenance attestation.
// An older one cannot be verified, so it is not installable.
export const MIN_VERSION: Version = [0, 0, 14];

export interface Asset {
  readonly name: string;
  readonly digest: string | null;
  readonly browser_download_url: string;
}

export interface Release {
  readonly tag_name: string;
  readonly draft: boolean;
  readonly prerelease: boolean;
  readonly assets: readonly Asset[];
}

export interface Platform {
  readonly archive: string;
  // The directory the archive unpacks into.
  readonly dir: string;
  readonly exe: string;
}

// Mirrors the build matrix of wado's release workflow.
const ASSET_IDS: Readonly<Record<string, string>> = {
  "linux-x64": "linux-x86_64",
  "linux-arm64": "linux-aarch64",
  "darwin-arm64": "darwin-arm64",
  "win32-x64": "windows-x86_64",
  "win32-arm64": "windows-aarch64",
};

export function platformFor(os: NodeJS.Platform, arch: NodeJS.Architecture): Platform {
  const id = ASSET_IDS[`${os}-${arch}`];
  if (id === undefined) {
    throw new Error(`Wado publishes no build for ${os}-${arch}; the builds are ${Object.keys(ASSET_IDS).join(", ")}`);
  }
  const windows = os === "win32";
  return {
    archive: `wado-${id}.${windows ? "zip" : "tar.gz"}`,
    dir: `wado-${id}`,
    exe: windows ? "wado.exe" : "wado",
  };
}

export interface Resolved {
  readonly version: Version;
  readonly tag: string;
  readonly asset: Asset;
}

// `spec` is `latest` or a version requirement.
export function resolve(releases: readonly Release[], spec: string, platform: Platform): Resolved {
  const req = spec === "latest" ? null : VersionReq.parse(spec);
  let best: { version: Version; release: Release } | null = null;
  for (const release of releases) {
    if (release.draft || release.prerelease || !release.tag_name.startsWith("v")) continue;
    const version = parseVersion(release.tag_name.slice(1));
    if (version === null || compareVersions(version, MIN_VERSION) < 0) continue;
    if (req !== null && !req.matches(version)) continue;
    if (best === null || compareVersions(version, best.version) > 0) best = { version, release };
  }
  if (best === null) {
    throw new Error(
      `no release of ${REPO} satisfies ${JSON.stringify(spec)} (releases before ${formatVersion(MIN_VERSION)} carry no build provenance attestation and are not installable)`,
    );
  }
  const asset = best.release.assets.find((a) => a.name === platform.archive);
  if (asset === undefined) throw new Error(`${best.release.tag_name} has no asset ${platform.archive}`);
  return { version: best.version, tag: best.release.tag_name, asset };
}

export async function listReleases(token: string): Promise<Release[]> {
  const releases: Release[] = [];
  for (let page = 1; ; page++) {
    const batch = (await api(`/repos/${REPO}/releases?per_page=100&page=${page}`, token)) as Release[];
    releases.push(...batch);
    if (batch.length < 100) return releases;
  }
}

async function api(path: string, token: string): Promise<unknown> {
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "setup-wado",
  };
  if (token !== "") headers.authorization = `Bearer ${token}`;
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (!response.ok) throw new Error(`GET ${path}: ${response.status} ${response.statusText}: ${await response.text()}`);
  return response.json();
}
