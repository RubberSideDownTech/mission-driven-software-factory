import { expect, test } from "bun:test";
import { analyzeHelp } from "../../scb-analysis/help.ts";
import { describeInvocation, dispatchInvocation } from "./main.ts";

test("analysis AC-1: bare and appended help are supplied by the analysis component", () => {
  for (const args of [
    ["analyze", "--help"],
    ["analyze", "--run", "./trial", "--output", "./analysis", "--help"],
  ]) {
    expect(dispatchInvocation(args)).toEqual({ code: 0, text: analyzeHelp });
  }
});

test("analysis AC-2: analysis rejects missing or repeated required arguments", () => {
  for (const [args, message] of [
    [["analyze", "--output", "./analysis"], "--run is required"],
    [["analyze", "--run", "./trial"], "--output is required"],
    [["analyze", "--run", "./trial", "--run", "./other", "--output", "./analysis"],
      "--run must be supplied only once"],
  ] as const) {
    expect(dispatchInvocation(args)).toEqual({
      code: 2,
      text: expect.stringContaining(message),
    });
  }
});

test("laboratory AC-14: implementation and run requests go through preflight", () => {
  for (const args of [
    ["implement", "--problem", "eve_jump_planner", "--checkpoint", "1",
      "--assembly-line", "plain-doer", "--source", "./empty", "--output", "./cp1"],
    ["run", "--problem", "eve_jump_planner", "--assembly-line", "plain-doer",
      "--output", "./trial"],
  ]) {
    expect(describeInvocation(args)).toMatchObject({
      operation: "preflight",
      request: { command: args[0], problem: "eve_jump_planner" },
    });
  }
});

test("laboratory AC-2: the evaluate example requests grading only without help", () => {
  const args = [
    "--problem", "eve_jump_planner", "--checkpoint", "1",
    "--source", "./cp1/source", "--output", "./grade1",
  ];
  const invocation = describeInvocation(["evaluate", ...args]);
  if (!("operation" in invocation) || invocation.operation !== "evaluate") {
    throw new Error("Expected standalone evaluation");
  }

  const expected = {
    operation: "evaluate" as const,
    request: {
      command: "evaluate" as const, problem: "eve_jump_planner", checkpoint: 1,
      source: "./cp1/source", output: "./grade1",
    },
  };
  expect<typeof expected>(invocation).toEqual(expected);
  expect(describeInvocation(["evaluate", ...args, "--help"]))
    .toEqual(describeInvocation(["evaluate", "--help"]));
});

test("laboratory AC-17: the problem listing example requests discovery", () => {
  expect(describeInvocation(["problems"])).toEqual({ operation: "listProblems" });
});

test("missing and unknown commands point to top-level help", () => {
  for (const args of [[], ["unknown", "--help"], ["constructor", "--help"]]) {
    expect(dispatchInvocation(args)).toEqual({
      code: 2,
      text: expect.stringContaining("See scb --help."),
    });
  }
});
