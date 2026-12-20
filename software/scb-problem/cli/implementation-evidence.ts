import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync, readlinkSync } from "node:fs";
import { join } from "node:path";
import { within, type LineResult } from "./implementation-result.ts";
import { resolveSourceLink } from "./source-links.ts";

type ArtifactKind = "file" | "directory" | "either";

export function realArtifact(root: string, path: string, kind: ArtifactKind): string {
  if (!lstatSync(root).isDirectory()) throw new Error("Attempt is not a regular directory.");
  const parts = path.split("/");
  let current = root;
  for (const [i, part] of parts.entries()) {
    current = join(current, part);
    const stat = lstatSync(current);
    const expected = i === parts.length - 1 ? kind : "directory";
    const directory = stat.isDirectory() && expected !== "file";
    const file = stat.isFile() && stat.nlink === 1 && expected !== "directory";
    if (!directory && !file) throw new Error(`Unsafe or incorrect artifact type: ${path}.`);
  }
  return current;
}

export function inputDigest(path: string): string {
  return digestArtifact(path, path);
}

function digestArtifact(root: string, path: string): string {
  const stat = lstatSync(path);
  const hash = createHash("sha256");
  if (stat.isSymbolicLink() && path !== root) {
    resolveSourceLink(root, path);
    return hash.update("link\0").update(readlinkSync(path)).digest("hex");
  }
  if (stat.isFile() && stat.nlink === 1) {
    return hash.update(`file:${stat.mode & 0o111}\0`).update(readFileSync(path)).digest("hex");
  }
  if (!stat.isDirectory()) throw new Error(`Unsafe input artifact: ${path}.`);
  hash.update("directory\0");
  for (const name of readdirSync(path).sort()) {
    hash.update(name).update("\0").update(digestArtifact(root, join(path, name)));
  }
  return hash.digest("hex");
}

export type StagedInputs = {
  requirements: string;
  assets: string;
  startingFiles: string;
  emptyStart: boolean;
};

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected an evidence object.");
  }
  return value as Record<string, unknown>;
}

function reference(
  root: string, base: string, value: unknown, kind: ArtifactKind, omitted: readonly string[],
  rejectedSnapshot: string | null = null,
): string {
  if (typeof value !== "string" || !value || value.startsWith("/") || /[\\\0]/.test(value)) {
    throw new Error("Expected a relative evidence reference.");
  }
  const parts = base.split("/");
  const segments = value.split("/");
  for (const [i, segment] of segments.entries()) {
    if (segment === "..") {
      if (parts.length === 0) throw new Error("Evidence reference escapes the retained attempt.");
      parts.pop();
    } else if (segment && segment !== ".") {
      parts.push(segment);
      if (rejectedSnapshot === null && i < segments.length - 1) {
        realArtifact(root, parts.join("/"), "directory");
      }
    }
  }
  const path = parts.join("/");
  if (rejectedSnapshot !== null && path === rejectedSnapshot) return path;
  if (rejectedSnapshot !== null || !path || omitted.some((entry) => within(entry, path))) {
    throw new Error("Evidence reference is incomplete in the retained attempt.");
  }
  realArtifact(root, path, value.endsWith("/") && kind === "either" ? "directory" : kind);
  return path;
}

function checkObservations(evidence: Record<string, unknown>): void {
  const nullableText = (value: unknown) =>
    value === null || (typeof value === "string" && value.trim().length > 0);
  const nullableAmount = (value: unknown) =>
    value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
  const nullableCount = (value: unknown) =>
    value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
  const check = (name: string, valid: boolean) => {
    if (!valid) throw new Error(`attempt.json ${name} is missing or invalid; use null for an unavailable observation.`);
  };
  check("elapsedMs", nullableAmount(evidence.elapsedMs));
  check("billingBasis", nullableText(evidence.billingBasis));
  check("chargeUsd", nullableAmount(evidence.chargeUsd));
  for (const name of ["requested", "observed"]) {
    if (evidence[name] === null) continue;
    const model = record(evidence[name]);
    for (const key of ["provider", "model", "effort"]) {
      check(`${name}.${key}`, nullableText(model[key]));
    }
  }
  if (evidence.tokens !== null) {
    const tokens = record(evidence.tokens);
    for (const key of ["input", "output", "cached", "reasoning"]) {
      check(`tokens.${key}`, nullableCount(tokens[key]));
    }
  }
}

export function verifyAttemptEvidence(
  root: string, id: string, result: LineResult, inputs: StagedInputs, omitted: readonly string[],
  usableSnapshot: string | null,
): void {
  const path = realArtifact(root, `${result.evidence}/attempt.json`, "file");
  if (lstatSync(path).size > 1024 * 1024) throw new Error("attempt.json is too large.");
  const evidence = record(JSON.parse(readFileSync(path, "utf8")));
  if (evidence.attemptId !== id || typeof evidence.runId !== "string" || !evidence.runId.trim()) {
    throw new Error("attempt.json does not identify the matching attempt and its run.");
  }
  if (evidence.outcome !== result.status) {
    throw new Error("attempt.json must report the outcome in result.json.");
  }
  checkObservations(evidence);

  const link = (value: unknown, kind: ArtifactKind) => reference(root, result.evidence, value, kind, omitted);
  const exactInput = (name: string, value: unknown, kind: ArtifactKind, expected: string) => {
    try {
      if (inputDigest(join(root, link(value, kind))) !== expected) throw new Error("Input bytes or tree differ.");
    } catch (error) {
      throw new Error(`${name} does not identify the exact supplied input: ${String(error)}`);
    }
  };
  const links = record(evidence.inputs);
  exactInput("requirements", links.requirements, "file", inputs.requirements);
  exactInput("assets", links.assets, "directory", inputs.assets);
  if (evidence.startingFiles !== null || !inputs.emptyStart) {
    exactInput("startingFiles", evidence.startingFiles, "directory", inputs.startingFiles);
  }
  link(evidence.configuration, "either");
  const native = record(evidence.nativeEvidence);
  if (typeof native.harness !== "string" || !native.harness.trim()) {
    throw new Error("Native evidence must identify its harness.");
  }
  link(native.path, "either");

  const recordedSnapshot = result.snapshot === null
    ? evidence.snapshot
    : reference(root, result.evidence, evidence.snapshot, "directory", omitted,
      usableSnapshot === null ? result.snapshot : null);
  if (recordedSnapshot !== result.snapshot) {
    throw new Error("attempt.json snapshot contradicts result.json.");
  }
}
