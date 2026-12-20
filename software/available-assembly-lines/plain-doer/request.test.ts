import { expect, expectTypeOf, test } from "bun:test";
import { failureResult, parseRequest, type TaskRequest } from "./request";
import type { prepareTransfer } from "./transfer";

const request = {
  version: 1 as const,
  attemptId: "greetings-1",
  requirements: "input/task.md",
  assets: "input/assets/",
  startingFiles: "input/source/",
};

test("normalizes directory separators and preserves an explicit fresh start", () => {
  expect({ ...parseRequest(request) }).toEqual({
    ...request, assets: "input/assets", startingFiles: "input/source",
  });
  expect(parseRequest({ ...request, startingFiles: null }).startingFiles).toBeNull();
});

test("transfer accepts validated requests, not literals or modified copies", () => {
  type TransferInput = Parameters<typeof prepareTransfer>[1];
  const checked = parseRequest(request);
  const modified = { ...checked, assets: "../unrelated" };
  expectTypeOf(checked).toMatchTypeOf<TransferInput>();
  expectTypeOf(request).not.toMatchTypeOf<TransferInput>();
  expectTypeOf(modified).not.toMatchTypeOf<TransferInput>();
  expectTypeOf<Pick<TaskRequest, "assets">>().toEqualTypeOf<{ readonly assets: string }>();
});

test("a mutable alias cannot change a checked path at runtime", () => {
  const checked = parseRequest(request);
  const alias: { assets: string } = checked;
  expect(Reflect.set(alias, "assets", "../unrelated")).toBe(false);
  expect(checked.assets).toBe("input/assets");
});

test("rejects ambiguous or outside-attempt input locations and metadata", () => {
  for (const patch of [
    { version: 2 }, { attemptId: "" }, { assets: "../assets" }, { assets: "/assets" },
    { startingFiles: "input/assets/source/" }, { requirements: "input/assets/task.md" },
    { startingFiles: undefined }, { unrelated: "not a v1 field" }, { assets: ".plain-doer-launch/" },
  ]) {
    expect(() => parseRequest({ ...request, ...patch })).toThrow();
  }
});

test("rejects the path spellings and reserved first components listed in launcher help", () => {
  for (const assets of [
    "./input/assets/", "input/./assets", "input//assets", "input/assets//",
    "input\\assets", "assets\u001f", "request.json/assets", "result.json/assets",
    ".plain-doer-launch/assets", "plain-doer-failure/assets",
  ]) {
    expect(() => parseRequest({ ...request, assets })).toThrow();
  }
});

test("a failure result identifies only the matching attempt and available handoff", () => {
  expect(failureResult("greetings-1", "Worker launch refused")).toEqual({
    version: 1,
    attemptId: "greetings-1",
    status: "failed",
    reason: "Worker launch refused",
    snapshot: null,
    evidence: "plain-doer-failure/",
  });
});
