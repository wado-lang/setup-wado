// Versions and version requirements as Rust's `semver` crate reads them, which
// is what `wado-manifest` parses `wado-version` with. Pre-release versions and
// build metadata are refused rather than modelled: Wado publishes neither.

export type Version = readonly [major: number, minor: number, patch: number];

const NUMBER = String.raw`(0|[1-9]\d*)`;
const VERSION = new RegExp(`^${NUMBER}\\.${NUMBER}\\.${NUMBER}$`);

export function parseVersion(text: string): Version | null {
  const m = VERSION.exec(text);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function compareVersions(a: Version, b: Version): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

export function formatVersion(v: Version): string {
  return v.join(".");
}

// One comparator lowered to a half-open interval [lower, upper).
interface Bound {
  readonly lower: Version | null;
  readonly upper: Version | null;
}

export class VersionReq {
  private readonly bounds: readonly Bound[];

  private constructor(bounds: readonly Bound[]) {
    this.bounds = bounds;
  }

  static parse(text: string): VersionReq {
    const trimmed = text.trim();
    if (trimmed === "") throw new Error("a version requirement must not be empty");
    if (trimmed === "*") return new VersionReq([]);
    return new VersionReq(trimmed.split(",").map((part) => parseComparator(part.trim(), text)));
  }

  matches(v: Version): boolean {
    return this.bounds.every(
      ({ lower, upper }) =>
        (lower === null || compareVersions(v, lower) >= 0) && (upper === null || compareVersions(v, upper) < 0),
    );
  }
}

type Op = "=" | ">" | ">=" | "<" | "<=" | "~" | "^";

const COMPARATOR = /^(>=|<=|=|>|<|~|\^)?\s*(\d+|\*|x|X)(?:\.(\d+|\*|x|X))?(?:\.(\d+|\*|x|X))?$/;

function parseComparator(part: string, whole: string): Bound {
  if (/[-+]/.test(part)) {
    throw new Error(`${JSON.stringify(whole)}: pre-release versions and build metadata are not supported`);
  }
  const m = COMPARATOR.exec(part);
  if (!m) throw new Error(`${JSON.stringify(whole)} is not a version requirement: cannot parse ${JSON.stringify(part)}`);
  const fields = [m[2], m[3], m[4]].filter((f): f is string => f !== undefined);
  const wildcard = fields.findIndex((f) => !/^\d+$/.test(f));
  if (wildcard !== -1 && fields.slice(wildcard).some((f) => /^\d+$/.test(f))) {
    throw new Error(`${JSON.stringify(whole)} is not a version requirement: a number follows a wildcard`);
  }
  for (const f of fields) {
    if (/^0\d/.test(f)) throw new Error(`${JSON.stringify(whole)} is not a version requirement: leading zero in ${f}`);
  }
  // A wildcard field reads as an omitted one, and with no operator as `=`.
  const nums = (wildcard === -1 ? fields : fields.slice(0, wildcard)).map(Number);
  const op = (m[1] ?? (wildcard === -1 ? "^" : "=")) as Op;
  if (nums.length === 0) return { lower: null, upper: null };
  return lower(op, nums);
}

function lower(op: Op, nums: number[]): Bound {
  const [major, minor, patch] = nums as [number, number?, number?];
  const at = (a: number, b = 0, c = 0): Version => [a, b, c];
  // The version after the last field given: `1.2` → 1.3.0, `1` → 2.0.0.
  const next = (): Version => (minor === undefined ? at(major + 1) : patch === undefined ? at(major, minor + 1) : at(major, minor, patch + 1));
  const floor = at(major, minor, patch);
  switch (op) {
    case "=":
      return { lower: floor, upper: next() };
    case ">":
      return { lower: next(), upper: null };
    case ">=":
      return { lower: floor, upper: null };
    case "<":
      return { lower: null, upper: floor };
    case "<=":
      return { lower: null, upper: next() };
    case "~":
      return { lower: floor, upper: minor === undefined ? at(major + 1) : at(major, minor + 1) };
    case "^":
      if (major > 0 || minor === undefined) return { lower: floor, upper: at(major + 1) };
      if (minor > 0 || patch === undefined) return { lower: floor, upper: at(0, minor + 1) };
      return { lower: floor, upper: at(0, 0, patch + 1) };
  }
}
