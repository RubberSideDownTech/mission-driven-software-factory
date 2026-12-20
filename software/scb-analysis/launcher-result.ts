import { isAbsolute } from "node:path";
import { asObject, type JsonObject } from "./reconstruction";

type UnobservedLauncherResult = {
  state: "unavailable" | "malformed" | "mismatched";
  outcome: null;
  reason: string;
};

type ReportedLauncherResult = {
  state: "reported";
  evidence: string;
} & (
  | { outcome: "completed"; reason: null; snapshot: string }
  | { outcome: "timed_out" | "failed"; reason: string; snapshot: string | null }
);

export type LauncherResult = ReportedLauncherResult | UnobservedLauncherResult;

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function relativeLink(value: unknown): value is string {
  return nonempty(value) && !isAbsolute(value) && !value.includes("\0");
}

export function decodeLauncherResult(source: string, expectedAttemptId: string): LauncherResult {
  let result: JsonObject;
  try {
    result = asObject(JSON.parse(source));
  } catch {
    return { state: "malformed", outcome: null, reason: "Launcher result is not a JSON object." };
  }

  if (result.version !== 1 || !nonempty(result.attemptId)) {
    return { state: "malformed", outcome: null, reason: "Expected a v1 launcher result with an attempt ID." };
  }
  if (result.attemptId !== expectedAttemptId) {
    return { state: "mismatched", outcome: null, reason: "Launcher result attempt ID does not match the indexed attempt." };
  }

  const { status, reason, evidence, snapshot } = result;
  if (relativeLink(evidence)) {
    if (status === "completed" && reason === null && relativeLink(snapshot)) {
      return { state: "reported", outcome: status, reason, evidence, snapshot };
    }
    if ((status === "timed_out" || status === "failed") && nonempty(reason) &&
        (snapshot === null || relativeLink(snapshot))) {
      return { state: "reported", outcome: status, reason, evidence, snapshot };
    }
  }
  return { state: "malformed", outcome: null, reason: "Launcher result has invalid status, reason or evidence links." };
}
