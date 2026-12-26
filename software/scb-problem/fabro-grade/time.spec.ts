import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { graderLimits } from "../cli/experiment-time.ts";
import { parseWorkRequest } from "../cli/request.ts";
import { stage } from "./setup.ts";
import { runEvaluation } from "./worker.ts";

const env = { PATH: "/usr/bin:/bin" };

test("AC-5: the selected grading limit reaches the packaged job and leaves installation time on the graph", () => {
  const root = mkdtempSync(join(tmpdir(), "grade-time-"));
  try {
    const media = "synthetic";
    writeFileSync(join(root, "grade.tar.xz"), media);
    writeFileSync(join(root, "grade.sha256"), createHash("sha256").update(media).digest("hex"));
    writeFileSync(join(root, "grade.kib"), "1");
    const source = join(root, "source");
    mkdirSync(source);
    writeFileSync(join(source, "control.txt"), "example");
    const limits = graderLimits({ SCB_GRADE_LIMIT_SECONDS: "1800", SCB_GRADE_OVERHEAD_SECONDS: "600" });
    const input = parseWorkRequest("evaluate", [
      "--problem", "synthetic", "--checkpoint", "1", "--source", source, "--output", "unused",
    ]);
    if (!input.ok || input.request.command !== "evaluate") throw new Error("Invalid control");
    stage(root, input.request, env, root, limits);
    expect(JSON.parse(readFileSync(join(root, "request.json"), "utf8")).evaluationSeconds).toBe(1800);
    expect(readFileSync(join(root, "task.fabro"), "utf8")).toContain('timeout="2250s"');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-5: stop the evaluation process group on its own limit without inventing a test result", () => {
  const short = runEvaluation(1, ["sleep", "10"], tmpdir(), env);
  expect(short.evaluation.status).toBeNull();
  expect(short.evaluation.signal).toBe("SIGKILL");
  expect(short.elapsedMs).toBeGreaterThanOrEqual(900);
  expect(short.elapsedMs).toBeLessThan(4000);
  expect(runEvaluation(2, ["true"], tmpdir(), env).evaluation.status).toBe(0);
});
