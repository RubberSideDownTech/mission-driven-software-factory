import type { JsonObject, planReconstruction } from "./reconstruction";

type Planned = ReturnType<typeof planReconstruction>["checkpoints"][number];
type Evidence = { data: JsonObject | null } | null;
type Checkpoint = Pick<Planned, "checkpoint" | "implementation" | "purpose"> & {
  attempts: { attemptId: string; record: Evidence }[];
  measurement: Evidence;
  verdict: Pick<Planned["verdictSelection"], "evaluation">;
};

function object(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function amount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function count(value: unknown) {
  return Number.isSafeInteger(value) ? amount(value) : null;
}

function model(value: unknown) {
  const fields = object(value);
  return { provider: text(fields.provider), model: text(fields.model), effort: text(fields.effort) };
}

function usage(record: JsonObject) {
  const tokens = object(record.tokens);
  return {
    runId: text(record.runId), elapsedMs: amount(record.elapsedMs),
    billingBasis: text(record.billingBasis), chargeUsd: amount(record.chargeUsd),
    tokens: {
      input: count(tokens.input), output: count(tokens.output),
      cached: count(tokens.cached), reasoning: count(tokens.reasoning),
    },
  };
}

type Usage = ReturnType<typeof usage>;

function totals(attempts: Usage[]) {
  if (!attempts.length) return null;
  function sum(value: (attempt: Usage) => number | null) {
    let total = 0;
    for (const attempt of attempts) {
      const n = value(attempt);
      if (n === null) return null;
      total += n;
    }
    return amount(total);
  }
  return {
    elapsedMs: sum(a => a.elapsedMs),
    apiChargeUsd: sum(a => a.billingBasis === "api" ? a.chargeUsd : null),
    tokens: {
      input: count(sum(a => a.tokens.input)), output: count(sum(a => a.tokens.output)),
      cached: count(sum(a => a.tokens.cached)), reasoning: count(sum(a => a.tokens.reasoning)),
    },
  };
}

function implementations(row: Checkpoint) {
  const attempts = row.attempts.map(({ attemptId, record }) => {
    const data = record?.data?.attemptId === attemptId ? record.data : {};
    return { attemptId, ...usage(data), requested: model(data.requested), observed: model(data.observed) };
  });
  const expected = row.implementation !== null && row.implementation !== "supplied" && row.implementation !== "not_started";
  const unavailable = expected && !attempts.length ? "Missing indexed implementation attempts."
    : row.attempts.some(a => a.record?.data?.attemptId !== a.attemptId) ? "Missing or mismatched attempt record."
    : null;
  return { checkpoint: row.checkpoint, attempts, unavailable };
}

function grades(row: Checkpoint) {
  const data = row.measurement?.data;
  if (data && data.checkpoint !== row.checkpoint) {
    return { checkpoint: row.checkpoint, attempts: [], unavailable: "Measurement checkpoint mismatch." };
  }
  const records = data?.graderAttempts;
  const evaluation = row.verdict.evaluation;
  const expected = evaluation === null ? row.purpose !== null : evaluation !== "not_started" && evaluation !== "skipped";
  const attempts = Array.isArray(records) ? records.map(record => usage(object(record))) : [];
  const unavailable = expected && !attempts.length ? "Missing grader attempts." : null;
  return { checkpoint: row.checkpoint, attempts, unavailable };
}

function role<T extends Usage>(rows: { checkpoint: string; attempts: T[]; unavailable: string | null }[]) {
  const attempts = rows.flatMap(row => row.attempts);
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const { runId } of attempts) {
    if (runId === null) continue;
    if (seen.has(runId)) repeated.add(runId);
    seen.add(runId);
  }
  const checkpoints = rows.map(row => {
    const unavailable = row.unavailable ??
      (row.attempts.some(a => a.runId === null) ? "Missing run ID."
        : row.attempts.some(a => a.runId !== null && repeated.has(a.runId)) ? "Repeated run ID in this role." : null);
    return { ...row, unavailable, totals: unavailable ? null : totals(row.attempts) };
  });
  return { checkpoints, totals: checkpoints.some(c => c.unavailable) ? null : totals(attempts) };
}

export function summarizeUsage(rows: Checkpoint[]) {
  return { implementation: role(rows.map(implementations)), grading: role(rows.map(grades)) };
}
