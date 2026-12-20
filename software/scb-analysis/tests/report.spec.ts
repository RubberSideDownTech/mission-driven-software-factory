import { expect, test } from "bun:test";
import type { readReport } from "../report";

type Checkpoint = ReturnType<typeof readReport>["checkpoints"][number];
type Verdict = Checkpoint["verdict"];

type AssertNever<Value extends never> = Value;
type WithOverrides<Base, Overrides> = Omit<Base, keyof Overrides> & Overrides;
type KeysOfUnion<Union> = Union extends unknown ? keyof Union : never;

test("the report has one verdict link and distinguishes unavailable from unselected", () => {
  const selected = {
    indexVersion: 1, evaluation: "valid", selected: true, path: "evaluation.json", data: {},
  } satisfies Verdict;
  const partial = {
    indexVersion: 1, evaluation: "interrupted", selected: false, path: "partial.json",
  } satisfies Verdict;
  const absent = { ...partial, path: null } satisfies Verdict;
  const unavailable = { ...selected, data: null, unavailable: "File missing." } satisfies Verdict;

  type RejectSelectedInterruptedVerdict = AssertNever<
    Extract<WithOverrides<typeof selected, { evaluation: "interrupted" }>, Verdict>
  >;
  type RejectDataOnUnselectedVerdict = AssertNever<
    Extract<WithOverrides<typeof partial, { data: {} }>, Verdict>
  >;
  type RejectSelectedVerdictWithoutLink = AssertNever<
    Extract<WithOverrides<typeof selected, { path: null }>, Verdict>
  >;
  type RejectUnavailableVerdictWithoutReason = AssertNever<
    Extract<WithOverrides<typeof selected, { data: null }>, Verdict>
  >;
  type RejectSeparateIndexedVerdictLink = AssertNever<
    Extract<"indexedVerdict", KeysOfUnion<Checkpoint>>
  >;

  expect(absent.path).toBeNull();
  expect(unavailable.path).toBe(selected.path);
});
