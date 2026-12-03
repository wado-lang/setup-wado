// The runner's side of an action — inputs, outputs, PATH, log groups — written
// against the files and workflow commands the runner reads, in place of
// `@actions/core`.

import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";

export function getInput(name: string): string {
  return (process.env[`INPUT_${name.replaceAll(" ", "_").toUpperCase()}`] ?? "").trim();
}

function runnerFile(name: string): string {
  const path = process.env[name];
  if (!path) throw new Error(`${name} is not set; this must run as a GitHub Actions step`);
  return path;
}

export function setOutput(name: string, value: string): void {
  const delimiter = `ghadelimiter_${randomUUID()}`;
  appendFileSync(runnerFile("GITHUB_OUTPUT"), `${name}<<${delimiter}\n${value}\n${delimiter}\n`);
}

export function addPath(dir: string): void {
  appendFileSync(runnerFile("GITHUB_PATH"), `${dir}\n`);
}

export async function group<T>(title: string, body: () => Promise<T>): Promise<T> {
  console.log(`::group::${title}`);
  try {
    return await body();
  } finally {
    console.log("::endgroup::");
  }
}

export function fail(message: string): void {
  const escaped = message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  console.log(`::error::${escaped}`);
  process.exitCode = 1;
}
