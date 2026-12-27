import { expect, test } from "bun:test";
import { analyzeHelp } from "../help";

test("analysis guidance distinguishes a stopped run from failure to produce a report", () => {
  expect(analyzeHelp).toMatch(/^\s*0\s+Report written, even if the retained run stopped or tests failed\./m);
  expect(analyzeHelp).toMatch(/^\s*1\s+Analysis could not complete\./m);
  expect(analyzeHelp).toMatch(/^\s*2\s+Invalid invocation\./m);
});

test("analysis guidance describes what reconstruction does not calculate or verify", () => {
  expect(analyzeHelp).not.toContain("report generation is not yet available");
  const guidance = analyzeHelp.replace(/\s+/g, " ");
  expect(guidance).toContain("Diagnostic grades are shown separately and do not earn solve credit.");
  expect(guidance).toContain("solve percentages use the planned checkpoint count");
  expect(guidance).toContain("Before using a measurement, check unverifiedSubmissions.");
  expect(guidance).toContain("A match does not prove origin, which files ran or continuity between checkpoints.");
  expect(guidance).toContain("Analysis does not rerun scoring tools.");
  expect(guidance).toContain("usage.implementation and usage.grading");
  expect(guidance).toContain("Subscription usage is not comparable API spend.");
  expect(guidance).toContain("mean fraction and contributing checkpoint count");
  expect(guidance).toContain("verbosity and astGrep are null");
});
