import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { graderLimits } from "../cli/experiment-time.ts";
import { parseWorkRequest } from "../cli/request.ts";
import { WorkerTimeout } from "../../available-assembly-lines/plain-doer/fabro-mcp.ts";
import { failureCode, reconciliationMs } from "./grade.ts";
import { checkRuntime, stage } from "./setup.ts";
import { collectResult, restoreGrade, writeGrade } from "./result.ts";
import { preparationMs, runEvaluation } from "./worker.ts";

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

test("AC-5: installation cannot spend unused evaluation time", () => {
  expect(preparationMs(10, 420)).toBe(10000);
  expect(() => preparationMs(10, 430)).toThrow("installation deadline");
  const root = mkdtempSync(join(tmpdir(), "grade-install-"));
  try {
    writeFileSync(join(root, "scb-result.json"), JSON.stringify({ stopped: "installation" }));
    expect(() => collectResult(root, () => {})).toThrow("installation deadline");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-5: distinguish an enforced deadline from another SIGKILL after transport", async () => {
  for (const enforced of [true, false]) {
    const root = mkdtempSync(join(tmpdir(), "grade-deadline-"));
    try {
      const command = enforced ? ["sleep", "10"] : ["sh", "-c", "kill -KILL $$"];
      const observation = await runEvaluation(1, command, root, env);
      expect(observation.deadlineFired).toBe(enforced);
      expect(observation.exitCode).toBeNull();
      expect(observation.signal).toBe("SIGKILL");
      const grade = join(root, "grade");
      mkdirSync(grade);
      writeFileSync(join(grade, "worker-time.json"), JSON.stringify(observation));
      writeGrade(root, grade, "incomplete");
      const payload = collectResult(root, () => {});
      const output = join(root, "destination");
      mkdirSync(output);
      expect(() => restoreGrade(payload, output)).toThrow(enforced
        ? "evaluation and scoring deadline" : "evaluation or scoring failed");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  expect((await runEvaluation(2, ["true"], tmpdir(), env)).exitCode).toBe(0);
});

test("AC-5: increasing evaluation time never prolongs a failed startup or transfer", () => {
  for (const execution of [1, 420, 1800, 86400]) {
    for (const [overhead, expected] of [[550000, 30000], [5000, 5000], [0, 0]]) {
      expect(reconciliationMs(execution * 1000 + overhead, execution, false)).toBe(expected);
    }
  }
});

test("AC-6: convert an observed checksum or MCP deadline, not every setup failure", () => {
  const root = mkdtempSync(join(tmpdir(), "grade-start-"));
  const original = process.env.PATH;
  try {
    writeFileSync(join(root, "grade.tar.xz"), "synthetic");
    writeFileSync(join(root, "grade.sha256"), "0".repeat(64));
    writeFileSync(join(root, "grade.kib"), "1");
    process.env.PATH = root;
    for (const [action, expected] of [["exec /bin/sleep 5", 75], ["exit 9", 1]] as const) {
      writeFileSync(join(root, "sha256sum"), "#!/bin/sh\n" + action + "\n", { mode: 0o700 });
      let code = 0;
      try {
        checkRuntime(root, performance.now() + 200);
      } catch (error) {
        code = failureCode(error);
      }
      expect(code).toBe(expected);
    }
    expect(failureCode(new WorkerTimeout("MCP preparation"))).toBe(75);
  } finally {
    process.env.PATH = original;
    rmSync(root, { recursive: true, force: true });
  }
});
