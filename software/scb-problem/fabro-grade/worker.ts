import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseWorkRequest } from "../cli/request.ts";
import { writeGrade } from "./result.ts";
import { unpack } from "./tree.ts";

export function runEvaluation(evaluationSeconds: number, command: string[], root: string, env: NodeJS.ProcessEnv) {
  const started = performance.now();
  const evaluation = spawnSync("timeout", [
    "--signal=KILL", String(evaluationSeconds), ...command,
  ], {
    cwd: root, timeout: (evaluationSeconds + 5) * 1000, killSignal: "SIGKILL", stdio: ["ignore", "ignore", "inherit"],
    env,
  });
  const elapsedMs = Math.round(performance.now() - started);
  return { evaluation, elapsedMs };
}

if (import.meta.main) {
  if (process.getuid?.() !== 65534) throw new Error("Expected the unprivileged grader account");
  const { problem, checkpoint, source, evaluationSeconds } = JSON.parse(readFileSync("/opt/scb-job/request.json", "utf8"));
  if (typeof problem !== "string" || typeof checkpoint !== "string") throw new Error("Invalid target");
  if (!Number.isSafeInteger(evaluationSeconds) || evaluationSeconds < 1 || evaluationSeconds > 86400) {
    throw new Error("Invalid evaluation limit");
  }
  const root = mkdtempSync("/tmp/evaluation-");
  const args = ["--problem", problem, "--checkpoint", checkpoint, "--source", join(root, "source"), "--output", join(root, "grade")];
  if (!parseWorkRequest("evaluate", args).ok) throw new Error("Invalid evaluation request");
  unpack(source, join(root, "source"));
  cpSync("/opt/scb-lab/seed", join(root, "cache"), { recursive: true, verbatimSymlinks: true });
  const { evaluation, elapsedMs } = runEvaluation(evaluationSeconds,
    ["/opt/scb-job/software/scb-problem/scb", "evaluate", ...args], root, {
      PATH: "/opt/scb-lab/bin:/opt/scb-lab/python/bin:/usr/local/bin:/usr/bin:/bin",
      HOME: root, TMPDIR: root, SCB_ROOT: "/opt/scb-lab/scb", SCB_CHECK_VENV: "/opt/scb-lab/check",
      SCBENCH_PROBLEMS_PATH: "/opt/scb-lab/problems", SCB_REAL_UV: "/opt/scb-lab/bin/uv",
      SCB_WRITE_GUARD: "/opt/scb-job/guard", UV_CACHE_DIR: join(root, "cache"), SCB_OFFLINE_GRADER: "1",
    });
  const grade = join(root, "grade");
  mkdirSync(grade, { recursive: true, mode: 0o700 });
  writeFileSync(join(grade, "worker-time.json"), JSON.stringify({
    evaluationSeconds, elapsedMs, exitCode: evaluation.status, signal: evaluation.signal,
    error: (evaluation.error as NodeJS.ErrnoException | undefined)?.code ?? null,
  }), { flag: "wx", mode: 0o600 });
  if (evaluation.error || evaluation.status !== 0) {
    for (const log of ["evaluation.stdout.log", "evaluation.stderr.log", "quality.stderr.log"]) {
      const path = join(root, "grade", log);
      if (existsSync(path)) console.error(log + ": " + readFileSync(path, "utf8").slice(-4096));
    }
    writeGrade(".", grade, "incomplete");
  } else {
    writeGrade(".", grade, "complete");
  }
}
