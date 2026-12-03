import { parse } from "smol-toml";

export function wadoVersionOf(source: string, path: string): string {
  let doc: Record<string, unknown>;
  try {
    doc = parse(source);
  } catch (e) {
    throw new Error(`${path} is not valid TOML: ${e instanceof Error ? e.message : String(e)}`);
  }
  const table = (value: unknown): Record<string, unknown> | undefined =>
    typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
  const version = table(doc.package)?.["wado-version"] ?? table(table(doc.workspace)?.package)?.["wado-version"];
  if (version === undefined) {
    throw new Error(
      `${path} sets no wado-version in [package] or [workspace.package]; a workspace member inherits it, so name wado-workspace.toml instead`,
    );
  }
  if (typeof version !== "string") throw new Error(`${path}: wado-version must be a string`);
  return version;
}
