import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { retainInterruptedEvaluation } from "../cli/evaluate.ts";
import { GradeDeadline } from "../cli/experiment-time.ts";
import { parseWorkRequest } from "../cli/request.ts";
import { writeGrade } from "./result.ts";
import { unpack } from "./tree.ts";

export function preparationMs(started: number, now: number) {
  if (started === 0) return undefined;
  const remaining = Math.floor((420 - (now - started)) * 1000);
  if (!Number.isFinite(remaining) || started < 0 || now < started || remaining < 1) {
    throw new GradeDeadline("installation");
  }
  return remaining;
}

export async function runEvaluation(evaluationSeconds: number, command: string[], root: string, env: NodeJS.ProcessEnv) {
  const started = performance.now();
  const child = spawn(command[0], command.slice(1), {
    cwd: root, detached: true, stdio: ["ignore", "ignore", "inherit"], env,
  });
  let deadlineFired = false;
  const timer = setTimeout(() => {
    if (!child.pid || child.signalCode !== null || child.exitCode !== null) return;
    deadlineFired = true;
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }
  }, evaluationSeconds * 1000);
  try {
    const error = await new Promise<string | null>(resolve => {
      child.once("error", (cause: NodeJS.ErrnoException) => resolve(cause.code ?? "spawn failed"));
      child.once("exit", () => resolve(null));
    });
    if (child.signalCode && env.TMPDIR === root) retainInterruptedEvaluation(root);
    return {
      evaluationSeconds, deadlineFired, elapsedMs: Math.round(performance.now() - started),
      exitCode: child.exitCode, signal: child.signalCode, error,
    };
  } finally {
    clearTimeout(timer);
  }
}

if (import.meta.main) {
  if (process.getuid?.() !== 65534) throw new Error("Expected the unprivileged grader account");
  const { problem, checkpoint, source, evaluationSeconds } = JSON.parse(readFileSync("/opt/scb-job/request.json", "utf8"));
  if (typeof problem !== "string" || typeof checkpoint !== "string") throw new Error("Invalid target");
  if (!Number.isSafeInteger(evaluationSeconds) || evaluationSeconds < 1 || evaluationSeconds > 86400) {
    throw new Error("Invalid evaluation limit");
  }
  const root = mkdtempSync("/job/evaluation-");
  const args = ["--problem", problem, "--checkpoint", checkpoint, "--source", join(root, "source"), "--output", join(root, "grade")];
  if (!parseWorkRequest("evaluate", args).ok) throw new Error("Invalid evaluation request");
  const remaining = () => preparationMs(Number(process.argv[2]), Number(readFileSync("/proc/uptime", "utf8").split(" ")[0]));
  try {
    remaining();
    unpack(source, join(root, "source"));
    const seed = spawnSync("cp", ["-a", "/opt/scb-lab/seed", join(root, "cache")], {
      timeout: remaining(), killSignal: "SIGKILL", stdio: "ignore",
    });
    remaining();
    if (seed.error || seed.status !== 0) throw new Error("Cannot prepare the offline cache");
  } catch (error) {
    if (!(error instanceof GradeDeadline)) throw error;
    writeFileSync("scb-result.json", JSON.stringify({ stopped: "installation" }), { flag: "wx" });
    process.exit(0);
  }
  const evaluation = await runEvaluation(evaluationSeconds,
    ["/opt/scb-job/software/scb-problem/scb", "evaluate", ...args], root, {
      PATH: "/opt/scb-lab/bin:/opt/scb-lab/python/bin:/usr/local/bin:/usr/bin:/bin",
      HOME: root, TMPDIR: root, SCB_ROOT: "/opt/scb-lab/scb", SCB_CHECK_VENV: "/opt/scb-lab/check",
      SCBENCH_PROBLEMS_PATH: "/opt/scb-lab/problems", SCB_REAL_UV: "/opt/scb-lab/bin/uv",
      SCB_WRITE_GUARD: "/opt/scb-job/guard", SCB_PRIVATE_TMP: "1", UV_CACHE_DIR: join(root, "cache"), SCB_OFFLINE_GRADER: "1",
    });
  const grade = join(root, "grade");
  mkdirSync(grade, { recursive: true, mode: 0o700 });
  writeFileSync(join(grade, "worker-time.json"), JSON.stringify(evaluation), { flag: "wx", mode: 0o600 });
  if (evaluation.deadlineFired || evaluation.error || evaluation.exitCode !== 0) {
    for (const log of ["evaluation.stdout.log", "evaluation.stderr.log", "quality.stderr.log"]) {
      const path = join(root, "grade", log);
      if (existsSync(path)) console.error(log + ": " + readFileSync(path, "utf8").slice(-4096));
    }
    writeGrade(".", grade, "incomplete");
  } else {
    writeGrade(".", grade, "complete");
  }
}
