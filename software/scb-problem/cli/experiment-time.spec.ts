import { expect, test } from "bun:test";
import { beginStage, deviation, endStage, graderLimits, resolveTimeSettings, stageWindow } from "./experiment-time.ts";

test("AC-3: a missing default needs a valid setting, not a guessed duration", () => {
  expect(() => resolveTimeSettings({}, {})).toThrow("Missing required SCB_RUN_LIMIT_SECONDS");
  expect(() => resolveTimeSettings({ SCB_RUN_LIMIT_SECONDS: "10" }, {})).toThrow("SCB_DOER_LIMIT_SECONDS");
  for (const value of ["", "0", "-1", " 1", "1.0", "1e3", "05", "60s", "86401"]) {
    expect(() => resolveTimeSettings({ SCB_DOER_LIMIT_SECONDS: value })).toThrow("SCB_DOER_LIMIT_SECONDS");
  }
});

test("AC-4: a 25-minute grade with 20 minutes to target need not be shortened", () => {
  const settings = resolveTimeSettings({
    SCB_RUN_TARGET_SECONDS: "3600", SCB_RUN_LIMIT_SECONDS: "7200", SCB_GRADE_LIMIT_SECONDS: "1800",
  });
  const grade = beginStage(settings, "grading", 2400000);
  expect(grade.window).toEqual({ seconds: 1800, overhead: 600, reserve: 150, shortenedBy: null, controllerMs: 2520000 });
  endStage(settings, "grading", grade, 3900000);
  expect(grade.elapsedMs).toBe(1500000);
  expect(grade.deviationMs).toBeNull();
  expect(deviation(3900000, settings.targets.run)).toBe(300000);
  expect(stageWindow(settings, "implementation", 3900000).seconds).toBe(300);
});

test("AC-5: clip execution only, leaving separate operating and cleanup time", () => {
  const settings = resolveTimeSettings({ SCB_RUN_LIMIT_SECONDS: "1200" });
  expect(stageWindow(settings, "implementation", 500)).toEqual({
    seconds: 179, overhead: 900, reserve: 120, shortenedBy: "run hard limit", controllerMs: 1079000,
  });
  expect(stageWindow(settings, "grading", 449000)).toEqual({
    seconds: 1, overhead: 600, reserve: 150, shortenedBy: "run hard limit", controllerMs: 721000,
  });
  expect(() => stageWindow(settings, "grading", 449001)).toThrow("cleanup");
  expect(() => stageWindow(settings, "implementation", 1200000)).toThrow("cleanup");
});

test("AC-5: matching worker, workflow and controller windows only for experiment grades", () => {
  expect(graderLimits({})).toMatchObject({ execution: 420, node: 550, controller: 600 });
  const env = { SCB_GRADE_LIMIT_SECONDS: "1800" };
  expect(() => graderLimits(env)).toThrow("Incomplete");
  expect(graderLimits({ ...env, SCB_GRADE_OVERHEAD_SECONDS: "601" }))
    .toMatchObject({ execution: 1800, node: 2250, controller: 2401 });
});

test("AC-5: a grade does not start a fresh archival allowance past the run deadline", async () => {
  const { archiveSubmission } = await import("./isolated-grade.ts");
  expect(() => archiveSubmission("/nonexistent", performance.now() - 1)).toThrow("Run hard limit reached");
});
