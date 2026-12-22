import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recordFabroRelease } from "./isolated-grade.ts";

test("Fabro AC-3: a diagnostic snapshot requires a matching doer disposal receipt", () => {
  const root = mkdtempSync(join(tmpdir(), "fabro-release-"));
  const workers = new Set<string>();
  try {
    const receipt = join(root, "fabro-release.json");
    const proof = { runId: "first", status: "failed", sandboxId: "worker", removed: true };
    writeFileSync(join(root, "fabro.json"), JSON.stringify({ runId: "first" }));
    expect(() => recordFabroRelease(root, workers, "doer")).toThrow();
    for (const change of [{ removed: false }, { runId: "other" }, { sandboxId: null }]) {
      writeFileSync(receipt, JSON.stringify({ ...proof, ...change }));
      expect(() => recordFabroRelease(root, workers, "doer")).toThrow();
    }
    expect(workers.size).toBe(0);
    writeFileSync(receipt, JSON.stringify(proof));
    recordFabroRelease(root, workers, "doer");
    writeFileSync(join(root, "fabro-grade.jsonl"), JSON.stringify({ runId: "second" }) + "\n");
    writeFileSync(receipt, JSON.stringify({ ...proof, runId: "second", status: "succeeded" }));
    expect(() => recordFabroRelease(root, workers, "grader")).toThrow();
    writeFileSync(receipt, JSON.stringify({ ...proof, runId: "second", status: "succeeded", sandboxId: "worker2" }));
    recordFabroRelease(root, workers, "grader");
    expect(workers.size).toBe(2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
