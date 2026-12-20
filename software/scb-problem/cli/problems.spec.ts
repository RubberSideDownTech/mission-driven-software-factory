import { expect, test } from "bun:test";
import { problemDirectoryIds, summarizeCatalog } from "./problems.ts";

test("selects only directory names that can be problem IDs", () => {
  expect(problemDirectoryIds([".github", "eve_jump_planner", "problem_2", "bad-name", ""])).toEqual([
    "eve_jump_planner", "problem_2",
  ]);
});

test("sorts available problems by ID, counts their checkpoints, and accounts for omissions", () => {
  expect(summarizeCatalog([
    { id: "zeta", status: "available", yaml: "name: zeta\ncheckpoints: {checkpoint_1: {order: 1}}" },
    { id: "missing", status: "unavailable" },
    {
      id: "alpha",
      status: "available",
      yaml: "name: alpha\ncheckpoints: {checkpoint_1: {order: 1}, checkpoint_2: {order: 2}}",
    },
  ])).toEqual({
    problems: [{ id: "alpha", checkpointCount: 2 }, { id: "zeta", checkpointCount: 1 }],
    unavailable: 1,
  });
});

test("distinguishes no problem directories from all configs being unavailable", () => {
  expect(() => summarizeCatalog([])).toThrow("No problem directories found");
  expect(() => summarizeCatalog([{ id: "missing", status: "unavailable" }]))
    .toThrow("No problem configs are available");
});

test("does not treat an invalid available config as an omission", () => {
  expect(() => summarizeCatalog([
    { id: "valid", status: "available", yaml: "name: valid\ncheckpoints: {checkpoint_1: {order: 1}}" },
    { id: "invalid", status: "available", yaml: "name: invalid\ncheckpoints: {checkpoint_0: {order: 0}}" },
  ])).toThrow("Invalid checkpoint declarations for invalid");
});
