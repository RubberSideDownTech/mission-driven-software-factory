import { asObject, type JsonObject } from "./reconstruction";

type TestCounts = { passed: number; total: number; passRate: number };
type CorrectnessCounts = {
  strict: TestCounts;
  isolated: TestCounts;
  core: TestCounts;
};

type RecordedPurpose = "normal" | "diagnostic";
type GradeKind = RecordedPurpose | "unknown";

type CheckpointCorrectness =
  | { kind: GradeKind; counts: CorrectnessCounts }
  | { kind: "unavailable"; reason: string };

type SelectedVerdictInput = {
  selected: true;
  data: JsonObject | null;
  unavailable?: string;
  indexVersion: 1;
  evaluation: "valid";
};

type VerdictInput = { selected: false } | SelectedVerdictInput;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function categoryCounts(data: JsonObject, field: string): Map<string, number> {
  let record: JsonObject;
  try {
    record = asObject(data[field]);
  } catch {
    throw new Error(`${field} is missing or is not an object.`);
  }
  const counts = new Map<string, number>();
  for (const [category, value] of Object.entries(record)) {
    if (!isCount(value)) throw new Error(`${field}.${category} is not a nonnegative safe integer.`);
    counts.set(category, value);
  }
  return counts;
}

function sumCounts(counts: ReadonlyMap<string, number>): number {
  let total = 0;
  for (const count of counts.values()) total += count;
  if (!isCount(total)) throw new Error("The sum of category counts exceeds the safe integer range.");
  return total;
}

function testCounts(passed: number, total: number): TestCounts {
  return { passed, total, passRate: total === 0 ? 0 : passed / total };
}

function extractCounts(data: JsonObject): CorrectnessCounts {
  const passes = categoryCounts(data, "pass_counts");
  const totals = categoryCounts(data, "total_counts");
  for (const [category, passed] of passes) {
    if (passed > (totals.get(category) ?? 0)) {
      throw new Error(`${category} passes exceed the category's test total.`);
    }
  }
  const passed = sumCounts(passes);
  const categoryTotal = sumCounts(totals);
  let total = categoryTotal;
  if (categoryTotal === 0 && data.pytest_collected != null) {
    if (!isCount(data.pytest_collected)) throw new Error("pytest_collected is not a nonnegative safe integer.");
    total = data.pytest_collected;
  }
  return {
    strict: testCounts(passed, total),
    isolated: testCounts(passed - (passes.get("Regression") ?? 0), total - (totals.get("Regression") ?? 0)),
    core: testCounts(passes.get("Core") ?? 0, totals.get("Core") ?? 0),
  };
}

function unavailable(reason: string): CheckpointCorrectness {
  return { kind: "unavailable", reason };
}

export function checkpointCorrectness(
  verdict: VerdictInput,
  expected: { problem: string; checkpoint: string; purpose: RecordedPurpose | null },
): CheckpointCorrectness {
  if (!verdict.selected) return unavailable("No verdict was selected by the run index.");
  if (verdict.evaluation !== "valid") {
    return unavailable(`The indexed evaluation state is ${verdict.evaluation}, not valid.`);
  }
  const { data } = verdict;
  if (data === null) return unavailable(verdict.unavailable ?? "The selected verdict is unavailable.");
  if ((data.problem_name !== undefined && data.problem_name !== expected.problem) ||
      (data.checkpoint_name !== undefined && data.checkpoint_name !== expected.checkpoint)) {
    return unavailable("The selected verdict identifies a different problem or checkpoint.");
  }
  if (data.infrastructure_failure !== undefined && data.infrastructure_failure !== false) {
    return unavailable("The selected verdict does not confirm the absence of an infrastructure failure.");
  }
  if (data.pytest_exit_code !== undefined && data.pytest_exit_code !== 0 && data.pytest_exit_code !== 1) {
    return unavailable("The selected verdict does not report a completed pytest exit (0 or 1).");
  }
  try {
    return {
      kind: expected.purpose ?? "unknown",
      counts: extractCounts(data),
    };
  } catch (error) {
    return unavailable(error instanceof Error ? error.message : String(error));
  }
}

function fullyPasses({ passRate }: TestCounts): boolean {
  return Math.abs(passRate - 1) <= 1e-9;
}

export function summarizeCorrectness(
  checkpoints: readonly { implementation: string | null; correctness: CheckpointCorrectness }[],
) {
  const expectedCheckpoints = checkpoints.length;
  const normal = checkpoints.flatMap(({ correctness }) => correctness.kind === "normal" ? [correctness.counts] : []);
  const observedDiagnosticCheckpoints = checkpoints.filter(({ correctness }) => correctness.kind === "diagnostic").length;
  const observedUnknownPurposeCheckpoints = checkpoints.filter(({ correctness }) => correctness.kind === "unknown").length;

  function solveRate(metric: keyof CorrectnessCounts) {
    const solved = normal.filter((counts) => fullyPasses(counts[metric])).length;
    return {
      solved,
      total: expectedCheckpoints,
      percent: normal.length === 0 ? null : (solved / expectedCheckpoints) * 100,
    };
  }

  const strict = solveRate("strict");
  const wholeProblemStatus = expectedCheckpoints === 0 || checkpoints.some(({ implementation }) => implementation === "supplied")
    ? "not_applicable"
    : strict.solved === expectedCheckpoints ? "solved" : "not_solved";

  return {
    expectedCheckpoints,
    observedNormalCheckpoints: normal.length,
    observedDiagnosticCheckpoints,
    observedUnknownPurposeCheckpoints,
    strict,
    isolated: solveRate("isolated"),
    core: solveRate("core"),
    wholeProblemStatus,
  };
}
