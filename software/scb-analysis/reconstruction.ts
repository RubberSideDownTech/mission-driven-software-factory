export type JsonObject = Record<string, unknown>;

export function measurementMismatch(data: JsonObject | null | undefined, checkpoint: string) {
  return data && data.checkpoint !== checkpoint ? "Measurement checkpoint mismatch." : null;
}

export function asObject(value: unknown): JsonObject {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected a JSON object.");
  }
  return value as JsonObject;
}

function asString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${field} must be a nonempty string.`);
  }
  return value;
}

function optionalString(value: unknown, field: string): string | null {
  return value == null ? null : asString(value, field);
}

function asStrings(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${field} must be an array.`);
  return value.map((item: unknown) => asString(item, field));
}

function choice<T extends string>(value: unknown, field: string, choices: readonly T[]): T {
  const match = choices.find((item) => item === value);
  if (match === undefined) throw new Error(`${field} must be one of: ${choices.join(", ")}.`);
  return match;
}

function optionalChoice<T extends string>(
  value: unknown,
  field: string,
  choices: readonly T[],
): T | null {
  return value == null ? null : choice(value, field, choices);
}

const runStatuses = ["complete", "stopped"] as const;
const implementationStates = ["completed", "timed_out", "failed", "not_started", "supplied"] as const;
const evaluationStates = ["valid", "failed", "interrupted", "skipped", "not_started"] as const;
const purposes = ["normal", "diagnostic"] as const;

type Evaluation = typeof evaluationStates[number];

type NonValidEvaluation = Exclude<Evaluation, "valid"> | null;

export type VerdictSelection =
  | { indexVersion: 1; evaluation: "valid"; selected: true; path: string }
  | { indexVersion: 1; evaluation: NonValidEvaluation; selected: false; path: string | null };

type CheckpointState = {
  verdictSelection: VerdictSelection;
  implementation: typeof implementationStates[number] | null;
  purpose: typeof purposes[number] | null;
  gradedSource: string | null;
  submission: string | null;
  digest: string | null;
  evidence: string | null;
  attemptIds: string[];
};

function selectVerdict(row: JsonObject, checkpoint: string): VerdictSelection {
  const evaluation = optionalChoice(row.evaluation, `${checkpoint}.evaluation`, evaluationStates);
  const path = optionalString(row.verdict, `${checkpoint}.verdict`);
  if (evaluation === "valid") {
    if (path === null) {
      throw new Error(`${checkpoint}.verdict is required when evaluation is valid.`);
    }
    return { indexVersion: 1, evaluation, selected: true, path };
  }
  return { indexVersion: 1, evaluation, selected: false, path };
}

function decodeCheckpoint(row: JsonObject, checkpoint: string): CheckpointState {
  const field = (name: string) => `${checkpoint}.${name}`;
  return {
    verdictSelection: selectVerdict(row, checkpoint),
    implementation: optionalChoice(row.implementation, field("implementation"), implementationStates),
    purpose: optionalChoice(row.purpose, field("purpose"), purposes),
    gradedSource: optionalString(row.gradedSource, field("gradedSource")),
    submission: optionalString(row.submission, field("submission")),
    digest: optionalString(row.digest, field("digest")),
    evidence: optionalString(row.evidence, field("evidence")),
    attemptIds: asStrings(row.attemptIds, field("attemptIds")),
  };
}

function recordedElapsedMs(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export function planReconstruction(index: JsonObject) {
  if (index.version !== 1) throw new Error("Unsupported problem-run.json version.");

  const run = {
    version: index.version,
    runId: asString(index.runId, "runId"),
    problem: asString(index.problem, "problem"),
    status: choice(index.status, "status", runStatuses),
    reason: optionalString(index.reason, "reason"),
    elapsedMs: recordedElapsedMs(index.elapsedMs),
    catalogRevision: asString(index.revision, "revision"),
    evaluatorRevision: optionalString(index.evaluatorRevision, "evaluatorRevision"),
    factoryRevision: optionalString(index.factoryRevision, "factoryRevision"),
  };

  const plan = asStrings(index.checkpoints, "checkpoints");
  const expected = new Set(plan);
  if (plan.length === 0 || expected.size !== plan.length) {
    throw new Error("problem-run.json must contain a nonempty plan with unique checkpoints.");
  }

  if (!Array.isArray(index.results)) throw new Error("results must be an array.");
  const results = new Map<string, CheckpointState>();
  for (const value of index.results) {
    const row = asObject(value);
    const checkpoint = asString(row.checkpoint, "result checkpoint");
    if (!expected.has(checkpoint) || results.has(checkpoint)) {
      throw new Error("problem-run.json contains a duplicate or unplanned checkpoint result.");
    }
    results.set(checkpoint, decodeCheckpoint(row, checkpoint));
  }

  const checkpoints = plan.map((checkpoint) => ({
    checkpoint,
    ...(results.get(checkpoint) ?? decodeCheckpoint({ attemptIds: [] }, checkpoint)),
  }));
  return { run, checkpoints };
}
