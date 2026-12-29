import { expect, test } from "bun:test";
import { reconcileInventory } from "../inventory";
import type { JsonObject } from "../reconstruction";

const target = { problem: "sample", checkpoint: "checkpoint_2" };

function execution(id: string, outcome: string, keywords: string[] = [], checkpoint = 2): JsonObject {
  return {
    nodeid: `tests/test_checkpoint_${checkpoint}.py::${id}`, keywords, outcome,
    setup: { outcome: "passed" }, call: { outcome }, teardown: { outcome: "passed" },
  };
}

function sample() {
  const setupError = execution("error", "error", ["regression", "error"]);
  delete setupError.call;
  setupError.setup = { outcome: "failed" };
  const report = {
    exitcode: 1,
    summary: { passed: 4, failed: 2, error: 1, skipped: 1, collected: 8, total: 8 },
    tests: [
      execution("prior", "failed", ["error"], 1),
      execution("regression", "passed", ["functionality", "regression"]),
      execution("feature", "skipped", ["functionality"]),
      execution("a", "passed"), execution("😀", "passed"), execution("\ue000", "passed"),
      execution("case::with spaces", "failed"),
      setupError,
    ],
  };
  const verdict = {
    schema_version: 1, problem_name: "sample", checkpoint_name: "checkpoint_2", infrastructure_failure: false,
    pytest_exit_code: 1, pytest_collected: 7,
    test_collection_hash: "71a39498bae40ac549ac8281919923ad847d43e7497de0a2858b681e2e2403d8",
    tests: {
      "checkpoint_1-Regression": { passed: [], failed: ["prior"], skipped: [] },
      "checkpoint_2-Core": { passed: ["😀", "a", "\ue000"], failed: ["case::with spaces"], skipped: [] },
      "checkpoint_2-Error": { passed: [], failed: ["error"], skipped: [] },
      "checkpoint_2-Functionality": { passed: [], failed: [], skipped: ["feature"] },
      "checkpoint_2-Regression": { passed: ["regression"], failed: [], skipped: [] },
    },
    pass_counts: { Core: 3, Regression: 1, Functionality: 0, Error: 0 },
    total_counts: { Core: 4, Regression: 2, Functionality: 1, Error: 1 },
  };
  return { verdict, report };
}

test("reproduce the ASCII collection hash in code point order without changing native evidence", () => {
  const { verdict, report } = sample();
  const original = structuredClone({ verdict, report });
  expect(reconcileInventory(verdict, report, target)).toEqual({ collected: 7, executed: 8, executionOnly: 1 });
  expect({ verdict, report }).toEqual(original);
});

test("a setup skip agrees with the skipped bucket without a call", () => {
  const { verdict, report } = sample();
  report.tests[2].setup = { outcome: "skipped" };
  delete report.tests[2].call;
  expect(reconcileInventory(verdict, report, target).executed).toBe(8);
});

test("withhold unexpected origins, contradictory phases, count and identity substitutions", () => {
  const alterations: ((input: ReturnType<typeof sample>) => void)[] = [
    ({ report }) => report.tests[0].nodeid = "test_checkpoint_3.py::prior",
    ({ report }) => report.tests[2].keywords = ["error"],
    ({ report }) => report.tests[3].nodeid = report.tests[4].nodeid,
    ({ report }) => report.tests[3].call = { outcome: "failed" },
    ({ report }) => report.tests[4].teardown = { outcome: "failed" },
    ({ report }) => report.tests[7].setup = { outcome: "passed" },
    ({ report }) => report.tests[7].outcome = "unknown",
    ({ report }) => report.summary.total++,
    ({ report }) => report.summary.collected--,
    ({ report }) => report.summary.skipped--,
    ({ report }) => report.exitcode = 0,
    ({ verdict }) => verdict.infrastructure_failure = true,
    ({ verdict }) => verdict.problem_name = "other",
    ({ verdict }) => verdict.checkpoint_name = "checkpoint_1",
    ({ verdict }) => verdict.pytest_collected++,
    ({ verdict }) => verdict.test_collection_hash = "f".repeat(64),
    ({ verdict }) => verdict.tests["checkpoint_2-Core"].failed.pop(),
    ({ verdict }) => verdict.tests["checkpoint_2-Core"].passed[1] = "😀",
    ({ verdict }) => verdict.tests["checkpoint_2-Core"].failed.push("extra"),
    ({ verdict }) => verdict.pass_counts = { Core: 2, Regression: 2, Functionality: 0, Error: 0 },
    ({ verdict }) => verdict.total_counts = { Core: 3, Regression: 3, Functionality: 1, Error: 1 },
  ];
  for (const alter of alterations) {
    const input = sample();
    alter(input);
    expect(() => reconcileInventory(input.verdict, input.report, target)).toThrow(/SCB evidence mismatch/);
  }
});
