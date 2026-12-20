import { lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { RequestError } from "./request";

export const sourceArtifact = "plain-doer-source.v1";
export const sourceArtifactLimitMiB = 32;
export const sourceArtifactLimitBytes = sourceArtifactLimitMiB * 1024 * 1024;

function invalid(): never {
  throw new RequestError("Fabro source artifact is unavailable or invalid; no snapshot collected");
}

function decode(field: string): Buffer {
  const data = Buffer.from(field, "base64");
  if (data.toString("base64") !== field) invalid();
  return data;
}

type SourceRecord =
  | { kind: "directory"; path: Buffer }
  | { kind: "file"; path: Buffer; mode: number; bytes: Buffer };

export function parseSourceArtifact(text: string): SourceRecord[] {
  if (!text.endsWith("\n")) invalid();
  const lines = text.slice(0, -1).split("\n");
  if (lines.shift() !== "d\tc291cmNl") invalid();

  const sourcePrefix = "source/";
  const paths = new Map<string, SourceRecord["kind"]>([["source", "directory"]]);
  const records: SourceRecord[] = [];
  for (const line of lines) {
    const [kind, encodedPath, mode, encodedData, ...extra] = line.split("\t");
    if (encodedPath === undefined || extra.length !== 0) invalid();
    const workerPath = decode(encodedPath);
    const key = workerPath.toString("latin1");
    const parts = key.slice(sourcePrefix.length).split("/");
    if (!key.startsWith(sourcePrefix)
        || parts.some(part => part === "" || part === "." || part === ".." || part.includes("\0"))
        || paths.has(key)
        || paths.get(key.slice(0, key.lastIndexOf("/"))) !== "directory") invalid();
    const path = workerPath.subarray(sourcePrefix.length);

    let record: SourceRecord;
    if (kind === "d" && mode === undefined) {
      record = { kind: "directory", path };
    } else if (kind === "f" && mode !== undefined && /^[0-7]{1,4}$/u.test(mode) && encodedData !== undefined) {
      record = { kind: "file", path, mode: 0o600 | (parseInt(mode, 8) & 0o100), bytes: decode(encodedData) };
    } else invalid();
    paths.set(key, record.kind);
    records.push(record);
  }
  return records;
}

export function collectSource(artifact: string, destination: string): void {
  let ownsDestination = false;
  try {
    const stat = lstatSync(artifact);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > sourceArtifactLimitBytes) invalid();
    const records = parseSourceArtifact(readFileSync(artifact, "utf8"));
    mkdirSync(destination, { mode: 0o700 });
    ownsDestination = true;
    const prefix = Buffer.from(destination + sep);
    for (const record of records) {
      const target = Buffer.concat([prefix, record.path]);
      if (record.kind === "directory") mkdirSync(target, { mode: 0o700 });
      else writeFileSync(target, record.bytes, { flag: "wx", mode: record.mode });
    }
  } catch {
    if (ownsDestination) rmSync(destination, { recursive: true, force: true });
    invalid();
  }
}
