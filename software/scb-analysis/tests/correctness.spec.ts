import { expect, test } from "bun:test";
import { checkpointCorrectness, summarizeCorrectness } from "../correctness";
import type { JsonObject } from "../reconstruction";

const identity = { problem: "example", checkpoint: "one", purpose: "normal" } as const;

function grade(data: JsonObject, purpose: "normal" | "diagnostic" = "normal") {
  return checkpointCorrectness({ selected: true, indexVersion: 1, evaluation: "valid", data }, { ...identity, purpose });
}

test("strict includes all categories, isolated excludes Regression and core uses only Core", () => {
  expect(grade({
    pass_counts: { Core: 1, Functionality: 2, Regression: 1, Error: 1, Other: 1 },
    total_counts: { Core: 1, Functionality: 2, Regression: 2, Error: 1, Other: 1 },
    pytest_exit_code: 1,
    pytest_collected: 7,
  })).toEqual({
    kind: "normal",
    counts: {
      strict: { passed: 6, total: 7, passRate: 6 / 7 },
      isolated: { passed: 5, total: 5, passRate: 1 },
      core: { passed: 1, total: 1, passRate: 1 },
    },
  });
});

test("zero category totals fall back to the collection size but do not create Core tests", () => {
  expect(grade({ pass_counts: {}, total_counts: { Core: 0 }, pytest_collected: 11 })).toEqual({
    kind: "normal",
    counts: {
      strict: { passed: 0, total: 11, passRate: 0 },
      isolated: { passed: 0, total: 11, passRate: 0 },
      core: { passed: 0, total: 0, passRate: 0 },
    },
  });
});

test("invalid inputs stay unavailable rather than becoming zero observations or earning credit", () => {
  const valid = { pass_counts: { Core: 1 }, total_counts: { Core: 1 } };
  for (const [data, reason] of [
    [{ ...valid, pass_counts: null }, "pass_counts"],
    [{ ...valid, total_counts: null }, "total_counts"],
    [{ ...valid, pass_counts: { Core: true } }, "safe integer"],
    [{ ...valid, total_counts: { Core: -1 } }, "safe integer"],
    [{ ...valid, pass_counts: { Core: 2 } }, "exceed"],
    [{ ...valid, total_counts: { Core: 0, Functionality: 2 } }, "exceed"],
    [{ ...valid, infrastructure_failure: true }, "infrastructure failure"],
    [{ ...valid, pytest_exit_code: 2 }, "pytest exit"],
    [{ ...valid, checkpoint_name: "other" }, "different problem or checkpoint"],
  ] as const) {
    expect(grade(data)).toEqual({ kind: "unavailable", reason: expect.stringContaining(reason) });
  }
});

test("an absent purpose prevents v1 solve credit", () => {
  const data = { pass_counts: { Core: 1 }, total_counts: { Core: 1 } };
  const expected = { ...identity, purpose: null };
  const v1 = checkpointCorrectness({ selected: true, indexVersion: 1, evaluation: "valid", data }, expected);
  const fullPass = { passed: 1, total: 1, passRate: 1 };
  const counts = { strict: fullPass, isolated: fullPass, core: fullPass };

  expect(v1).toEqual({ kind: "unknown", counts });
  expect(summarizeCorrectness([{ implementation: "timed_out", correctness: v1 }])).toMatchObject({
    observedNormalCheckpoints: 0,
    observedDiagnosticCheckpoints: 0,
    observedUnknownPurposeCheckpoints: 1,
    strict: { solved: 0, total: 1, percent: null },
    wholeProblemStatus: "not_solved",
  });
});

test("only normal grades earn solve credit and no usable normal grade leaves percentages unavailable", () => {
  const perfect = { pass_counts: { Core: 1 }, total_counts: { Core: 1 } };
  const diagnostic = { implementation: "timed_out", correctness: grade(perfect, "diagnostic") };
  const completed = { implementation: "completed", correctness: grade(perfect) };
  const missing = {
    implementation: "not_started",
    correctness: checkpointCorrectness({ selected: false }, identity),
  };

  expect(summarizeCorrectness([diagnostic, missing])).toMatchObject({
    expectedCheckpoints: 2,
    observedNormalCheckpoints: 0,
    observedDiagnosticCheckpoints: 1,
    strict: { solved: 0, total: 2, percent: null },
    wholeProblemStatus: "not_solved",
  });
  expect(summarizeCorrectness([completed, missing])).toMatchObject({
    strict: { solved: 1, total: 2, percent: 50 },
    wholeProblemStatus: "not_solved",
  });
  expect(summarizeCorrectness([completed, completed]).wholeProblemStatus).toBe("solved");
  expect(summarizeCorrectness([{ ...completed, implementation: "supplied" }]).wholeProblemStatus).toBe("not_applicable");
});
