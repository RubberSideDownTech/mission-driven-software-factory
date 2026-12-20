import { isAbsolute } from "node:path";

export type LineResult = {
  evidence: string;
} & (
  | { status: "completed"; reason: null; snapshot: string }
  | { status: "failed" | "timed_out"; reason: string; snapshot: string | null }
);

export function within(path: string, directory: string): boolean {
  return path === directory || path.startsWith(`${directory}/`);
}

function artifactPath(value: unknown): string {
  if (typeof value !== "string" || isAbsolute(value) || value.includes("\0") || value.includes("\\")) {
    throw new Error("Malformed result: expected a relative artifact path.");
  }
  const path = value.replace(/\/$/, "");
  if (path.split("/").some((part) => !part || part === "." || part === "..") ||
      within(path, "input") || within(path, "request.json") || within(path, "result.json")) {
    throw new Error("Malformed result: artifact path does not identify a separate attempt output.");
  }
  return path;
}

type ParsedResult = { kind: "reported"; result: LineResult }
  | { kind: "mismatched"; reason: string };

export function parseLineResult(value: unknown, expectedId: string): ParsedResult {
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1 ||
      !("attemptId" in value) || typeof value.attemptId !== "string" || !("status" in value) ||
      !("evidence" in value) || !("snapshot" in value)) {
    throw new Error("Malformed result: expected a v1 launcher result.");
  }
  if (value.attemptId !== expectedId) {
    return { kind: "mismatched", reason: "Attempt ID mismatch in result.json." };
  }
  const evidence = artifactPath(value.evidence);
  const snapshot = value.snapshot === null ? null : artifactPath(value.snapshot);
  if (snapshot !== null && (within(evidence, snapshot) || within(snapshot, evidence))) {
    throw new Error("Malformed result: evidence and snapshot overlap.");
  }
  const reason = "reason" in value ? value.reason : null;
  if (value.status === "completed" && reason === null && snapshot !== null) {
    return { kind: "reported", result: { status: "completed", reason, snapshot, evidence } };
  }
  if ((value.status === "failed" || value.status === "timed_out") &&
      typeof reason === "string" && reason.trim()) {
    return { kind: "reported", result: { status: value.status, reason, snapshot, evidence } };
  }
  throw new Error("Malformed result: inconsistent status, reason or snapshot.");
}
