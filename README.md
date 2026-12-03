# setup-wado

Installs the [Wado](https://github.com/wado-lang/wado) compiler toolchain in a
GitHub Actions job and puts `wado` on `PATH`. Every install is verified before
it runs. There is no way to skip the verification.

```yaml
steps:
  - uses: actions/checkout@v7
  - uses: wado-lang/setup-wado@vX.Y.Z # the latest of https://github.com/wado-lang/setup-wado/releases
    with:
      wado-version-file: wado.toml
  - run: wado test
```

## Versions

Pin an exact release tag, or a commit SHA. Releases are immutable, so a tag
always names the commit it was published with. There is no moving major tag
such as `v1`: a moving tag is one that can change what runs in your job
without a change in your repository. Dependabot's `github-actions` ecosystem
proposes each new release as a pull request.

## Inputs

| Input               | Default               | Meaning                                                                                                                |
| ------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `wado-version`      | `latest`              | `latest`, or a version requirement in the syntax of `wado.toml`'s `wado-version`: `>=0.0.40`, `^0.1`, `=0.0.43`        |
| `wado-version-file` |                       | A `wado.toml` or `wado-workspace.toml`, whose `wado-version` gives the requirement. It excludes `wado-version`          |
| `github-token`      | `${{ github.token }}` | The token for the GitHub API calls that resolve the release and verify its attestation                                 |

The newest release that satisfies the requirement is installed. A requirement
reads as Rust's `semver` crate reads it, as `wado.toml` does, so a bare
`0.1.2` means `^0.1.2`. Write `=0.1.2` for one exact version. Pre-release
versions and build metadata are refused, since Wado publishes neither.

A workspace member inherits `wado-version` from the workspace, so in a
workspace, name `wado-workspace.toml`.

## Outputs

| Output         | Meaning                                             |
| -------------- | --------------------------------------------------- |
| `wado-version` | The installed version, such as `0.0.43`             |
| `wado-path`    | The absolute path of the installed `wado` executable |

## Verification

Before the archive is unpacked, the action checks two things:

1. Its SHA-256 equals the digest GitHub records for the release asset. Wado's
   releases are immutable, so that digest cannot change after publication.
2. It carries a SLSA build provenance attestation signed for wado's
   `.github/workflows/release.yml`, run on a GitHub-hosted runner, from the tag
   of the requested version. `gh attestation verify` performs the check.

Either failure fails the step. Releases before 0.0.14 carry no provenance
attestation, so they cannot be installed.

## Requirements

- **Runners:** Linux x64 and arm64, macOS arm64, Windows x64 and arm64, the
  platforms Wado publishes builds for.
- **The GitHub CLI:** `gh` must be on `PATH`. Every GitHub-hosted runner image
  has it. On a self-hosted runner or in a container job, install it first.
- **Network:** the action and `gh attestation verify` reach these hosts, which
  an egress allowlist must admit:
  - `api.github.com`
  - `github.com`
  - `objects.githubusercontent.com`
  - `tmaproduction.blob.core.windows.net` (attestation bundles)
  - `tuf-repo.github.com`
  - `tuf-repo-cdn.sigstore.dev`

## Caching

The action downloads and verifies the toolchain on every run. To keep what
`wado` caches between runs (compiled stdlib, fetched dependencies), cache its
cache directory with `actions/cache`:

```yaml
- uses: wado-lang/setup-wado@vX.Y.Z # the latest of https://github.com/wado-lang/setup-wado/releases
  id: wado
- uses: actions/cache@v6
  with:
    path: ~/.cache/wado
    key: wado-${{ runner.os }}-${{ runner.arch }}-${{ steps.wado.outputs.wado-version }}
```

## Development

The action is TypeScript that the runner's Node 24 runs directly, without a
build step. `erasableSyntaxOnly` keeps the source to what Node's type
stripping accepts.

Its one runtime dependency, `smol-toml`, is committed under `node_modules/`,
since the runner runs the action straight from the checkout. CI fails when the
committed copy differs from what `package-lock.json` installs. On a pull
request from this repository, the `Tidy` workflow re-installs it and pushes the
result as `chore: tidy`, so a Dependabot update brings `node_modules/` along.

```sh
mise install       # Node 24, the runtime the action runs on
npm ci --ignore-scripts
npm run typecheck
npm test
```

`src/semver.mts` is tested against Rust's `semver` crate, run as an oracle in
`tools/semver-oracle/`.

[tagpr](https://github.com/Songmu/tagpr) keeps a release pull request open on
`main`. Merging it tags the next version and publishes its release. `.tagpr`
holds the settings.

## License

MIT
