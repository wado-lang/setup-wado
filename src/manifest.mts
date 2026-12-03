// Reads `wado-version` out of a manifest. Only the one key is wanted, so this
// is a line scan rather than a TOML parser: the action carries no dependency.

const SECTIONS = new Set(["package", "workspace.package"]);
const SECTION = /^\s*\[\s*([^\]\s]+)\s*\]\s*(?:#.*)?$/;
const KEY = /^\s*(?:"wado-version"|'wado-version'|wado-version)\s*=\s*(?:"([^"\\]*)"|'([^']*)')\s*(?:#.*)?$/;

export function wadoVersionOf(source: string, path: string): string {
  let section = "";
  for (const line of source.split(/\r?\n/)) {
    const header = SECTION.exec(line);
    if (header) {
      section = header[1]!;
      continue;
    }
    if (!SECTIONS.has(section)) continue;
    const key = KEY.exec(line);
    if (key) return key[1] ?? key[2]!;
  }
  throw new Error(
    `${path} sets no wado-version in [package] or [workspace.package]; a workspace member inherits it, so name wado-workspace.toml instead`,
  );
}
