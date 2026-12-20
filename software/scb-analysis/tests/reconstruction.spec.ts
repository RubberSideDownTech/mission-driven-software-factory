import { expect, test } from "bun:test";
import { planReconstruction } from "../reconstruction";

type AssertNever<Value extends never> = Value;
type WithOverrides<Base, Overrides> = Omit<Base, keyof Overrides> & Overrides;
type KeysOfUnion<Union> = Union extends unknown ? keyof Union : never;

const v1 = {
  version: 1,
  runId: "run-1",
  problem: "example",
  revision: "catalog-1",
  status: "stopped",
  checkpoints: ["one", "two", "three"],
  results: [
    {
      checkpoint: "two",
      implementation: "completed",
      evaluation: "interrupted",
      attemptIds: ["second"],
      verdict: "two/partial.json",
      evidence: "two/",
    },
    {
      checkpoint: "one",
      implementation: "completed",
      evaluation: "valid",
      purpose: "normal",
      attemptIds: ["first"],
      verdict: "one/selected.json",
    },
  ],
};

test("plan order, verdict selection and evidence selection are independent of file reads", () => {
  const { checkpoints } = planReconstruction(v1);
  expect(checkpoints.map(({ checkpoint }) => checkpoint)).toEqual(v1.checkpoints);
  expect(checkpoints.map(({ verdictSelection: { selected, path } }) => ({ selected, path }))).toEqual([
    { selected: true, path: "one/selected.json" },
    { selected: false, path: "two/partial.json" },
    { selected: false, path: null },
  ]);
  expect(checkpoints[1]).toMatchObject({
    attemptIds: ["second"],
    evidence: "two/",
  });
  expect(checkpoints[2]).toMatchObject({
    implementation: null,
    verdictSelection: { evaluation: null },
    purpose: null,
    attemptIds: [],
  });
});

test("the plan type rejects contradictory verdict selections", () => {
  const [checkpoint] = planReconstruction(v1).checkpoints;
  type Selection = typeof checkpoint.verdictSelection;

  const valid = { indexVersion: 1, evaluation: "valid", selected: true, path: "verdict.json" } satisfies Selection;
  type RejectSeparateSelectedPath = AssertNever<Extract<"selectedPath", KeysOfUnion<Selection>>>;
  type RejectSelectedPartialVerdict = AssertNever<
    Extract<WithOverrides<typeof valid, { evaluation: "interrupted"; path: "partial.json" }>, Selection>
  >;
  type RejectUnselectedValidVerdict = AssertNever<
    Extract<WithOverrides<typeof valid, { selected: false }>, Selection>
  >;
  type RejectSelectedVerdictWithoutLink = AssertNever<
    Extract<WithOverrides<typeof valid, { path: null }>, Selection>
  >;
});

test("only versioned laboratory runs can earn credit", () => {
  for (const version of [undefined, null, 2]) {
    expect(() => planReconstruction({ ...v1, version })).toThrow("Unsupported problem-run.json version");
  }
  expect(() => planReconstruction({ ...v1, runId: null })).toThrow("runId must be a nonempty string");
});

test("invalid index states are rejected before evidence can be selected", () => {
  expect(() => planReconstruction({ ...v1, status: "anything" })).toThrow("status must be one of");
  for (const [field, value] of [
    ["implementation", 0],
    ["evaluation", true],
    ["purpose", "anything"],
  ] as const) {
    const results = [{ ...v1.results[0], [field]: value }];
    expect(() => planReconstruction({ ...v1, results })).toThrow(`two.${field} must be one of`);
  }
});
