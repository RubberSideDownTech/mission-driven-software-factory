import { expect, test } from "bun:test";
import { checkAssemblyLine } from "./preflight.ts";
import type { checkCatalogTarget } from "./problems.ts";
import { parseWorkRequest, type WorkRequest } from "./request.ts";

type RejectUnvalidated<T extends never> = T;
type ImplementRequest = Extract<WorkRequest, { command: "implement" }>;
type RunRequest = Extract<WorkRequest, { command: "run" }>;
type RejectZeroCheckpoint = RejectUnvalidated<Extract<0, ImplementRequest["checkpoint"]>>;
type RejectMultipleLines = RejectUnvalidated<Extract<"a,b", ImplementRequest["line"] | RunRequest["line"]>>;

type CatalogProblem = Parameters<typeof checkCatalogTarget>[1];
type CatalogCheckpoint = Parameters<typeof checkCatalogTarget>[2];
type CatalogLine = Parameters<typeof checkAssemblyLine>[1];

type RejectRawProblem = RejectUnvalidated<Extract<string | "1-2" | "eve_jump_planner", CatalogProblem>>;
type RejectRawCheckpoint = RejectUnvalidated<Extract<number | 0 | 1, CatalogCheckpoint>>;
type RejectRawLine = RejectUnvalidated<Extract<string | "a,b" | "plain-doer", CatalogLine>>;

type AcceptedBy<Boundary, Selection extends Boundary> = Selection;
type AcceptParsedProblem = AcceptedBy<CatalogProblem, WorkRequest["problem"]>;
type AcceptParsedOrWholeCheckpoint = AcceptedBy<CatalogCheckpoint, ImplementRequest["checkpoint"] | null>;
type AcceptParsedLine = AcceptedBy<CatalogLine, RunRequest["line"]>;

function parsedLine(id: string): RunRequest["line"] {
  const parsed = parseWorkRequest("run", [
    "--problem", "eve_jump_planner", "--assembly-line", id, "--output", "./trial",
  ]);
  if (!parsed.ok) throw new Error(parsed.reason);
  if (parsed.request.command !== "run") throw new Error("Expected a run request.");
  return parsed.request.line;
}

test("AC-14: compatibility is declared by the catalog entry, not by a default or special line ID", () => {
  expect(checkAssemblyLine({
    other_line: { input: "task-request-v1", launcher: "other_line/launch" },
  }, parsedLine("other_line"))).toEqual({ status: "compatible", launcher: "other_line/launch" });
  expect(checkAssemblyLine({}, parsedLine("plain-doer"))).toMatchObject({ status: "invalid-input" });
  expect(checkAssemblyLine({}, parsedLine("constructor"))).toMatchObject({ status: "invalid-input" });
  expect(checkAssemblyLine({
    legacy: { input: "scb-checkpoint", launcher: "legacy/launch" },
  }, parsedLine("legacy"))).toMatchObject({ status: "invalid-input", reason: expect.stringContaining("Incompatible") });
});

test("AC-14: a malformed catalog is not an operator's incompatible line choice", () => {
  const line = parsedLine("line");
  expect(checkAssemblyLine([], line)).toMatchObject({ status: "invalid-catalog" });
  expect(checkAssemblyLine({ line: null }, line)).toMatchObject({ status: "invalid-catalog" });
  for (const launcher of [undefined, "", ".", "/elsewhere/launch", "../launch"]) {
    expect(checkAssemblyLine({
      line: { input: "task-request-v1", launcher },
    }, line)).toMatchObject({ status: "invalid-catalog" });
  }
});
