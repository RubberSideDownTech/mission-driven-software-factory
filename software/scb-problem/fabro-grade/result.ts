import { createHash } from "node:crypto";
import { GradeDeadline } from "../cli/experiment-time.ts";
import { existsSync, lstatSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { messageLimit, pack, unpack } from "./tree.ts";

const partBytes = 8 * 1024 * 1024;
const manifest = "scb-result.json";
const parts = Array.from({ length: Math.ceil(messageLimit / partBytes) }, (_, i) => "scb-result." + i);
export const resultArtifacts = [manifest, ...parts];

function digest(data: Buffer) {
  return createHash("sha256").update(data).digest("hex");
}

export function writeResult(directory: string, data: Buffer) {
  if (!data.length || data.length > messageLimit) throw new Error("Invalid grade package size");
  const options = { flag: "wx", mode: 0o600 };
  for (let offset = 0; offset < data.length; offset += partBytes) {
    writeFileSync(join(directory, parts[offset / partBytes]), data.subarray(offset, offset + partBytes), options);
  }
  const summary = { bytes: data.length, sha256: digest(data) };
  writeFileSync(join(directory, manifest), JSON.stringify(summary), options);
}

export function writeGrade(directory: string, grade: string, outcome: "complete" | "incomplete") {
  const files = pack(grade);
  const payload = outcome === "complete" ? files : { outcome, files };
  writeResult(directory, Buffer.from(JSON.stringify(payload)));
}

export function restoreGrade(data: Buffer, output: string) {
  const payload = JSON.parse(data.toString("utf8"));
  if (payload?.outcome === "incomplete") {
    const diagnostics = join(output, "incomplete");
    unpack(payload.files, diagnostics);
    const timing = join(diagnostics, "worker-time.json");
    if (existsSync(timing) && JSON.parse(readFileSync(timing, "utf8")).deadlineFired === true) {
      throw new GradeDeadline("evaluation and scoring");
    }
    throw new Error("SCB evaluation or scoring failed. Diagnostic evidence: " + diagnostics);
  }
  unpack(payload, output, ["fabro-grade.jsonl", "fabro-release.json"]);
}

export function collectResult(directory: string, fetch: (artifact: string) => void) {
  function receive(name: string, limit: number) {
    fetch(name);
    const file = join(directory, name);
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > limit) throw new Error("Invalid grade artifact");
    return readFileSync(file);
  }
  const { bytes, sha256, stopped } = JSON.parse(receive(manifest, 256).toString("utf8"));
  if (stopped === "installation") throw new GradeDeadline("installation");
  if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > messageLimit ||
      typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) {
    throw new Error("Invalid grade manifest");
  }
  const chunks: Buffer[] = [];
  for (let offset = 0; offset < bytes; offset += partBytes) {
    const expected = Math.min(partBytes, bytes - offset);
    const chunk = receive(parts[offset / partBytes], expected);
    if (chunk.length !== expected) throw new Error("Truncated grade artifact");
    chunks.push(chunk);
  }
  const data = Buffer.concat(chunks);
  if (digest(data) !== sha256) throw new Error("Grade digest mismatch");
  return data;
}
