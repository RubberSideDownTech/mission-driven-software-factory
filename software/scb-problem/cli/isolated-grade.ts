import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { compatibleScorer, qualityMetrics } from "../../scb-analysis/quality.ts";
import { evaluatorRevision, validateVerdict } from "./evaluate.ts";
import { inputDigest, realArtifact, verifyAttemptEvidence } from "./implementation-evidence.ts";
import { parseLineResult } from "./implementation-result.ts";
import { catalogRevision } from "./problems.ts";
import { sourceDigest } from "./source-tree.ts";
import { allowedMs, GradeDeadline, type Window } from "./experiment-time.ts";
import type { WorkRequest } from "./request.ts";
import { trustedExecutable, verifyExecutable, writeJson } from "./run-handoffs.ts";

function readObject(path: string) {
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Expected JSON object: " + path);
  return data as Record<string, unknown>;
}

export function recordFabroRelease(evidence: string, workers: Set<string>, role: "doer" | "grader") {
  const receipt = readObject(realArtifact(evidence, "fabro-release.json", "file"));
  const runId = role === "doer"
    ? readObject(realArtifact(evidence, "fabro.json", "file")).runId
    : JSON.parse(readFileSync(realArtifact(evidence, "fabro-grade.jsonl", "file"), "utf8").split("\n")[0]).runId;
  const id = receipt.sandboxId;
  if (receipt.removed !== true || typeof runId !== "string" || !runId || receipt.runId !== runId ||
      typeof id !== "string" || !id || workers.has(id) ||
      (role === "grader" && receipt.status !== "succeeded")) {
    throw new Error("Missing or mismatched Fabro disposal receipt for a fresh " + role);
  }
  workers.add(id);
}

export function retainAttempt(root: string, id: string) {
  const report = parseLineResult(readObject(realArtifact(root, "result.json", "file")), id);
  if (report.kind !== "reported") throw new Error(report.reason);
  const result = report.result;
  verifyAttemptEvidence(root, id, result, {
    requirements: inputDigest(join(root, "input/task.md")),
    assets: inputDigest(join(root, "input/assets")),
    startingFiles: inputDigest(join(root, "input/source")),
    emptyStart: false,
  }, [], result.snapshot);
  const record = readObject(join(root, result.evidence, "attempt.json"));
  const native = record.nativeEvidence as { harness: string; path: string };
  const execution = typeof record.execution === "string" ? join(result.evidence, record.execution) : null;
  if (execution !== null) {
    if (isAbsolute(execution) || execution.split("/").includes("..")) throw new Error("Execution link escapes the attempt.");
    realArtifact(root, execution, "file");
  }
  writeJson(join(root, "attempt.json"), {
    ...record,
    inputs: { requirements: "input/task.md", assets: "input/assets/" },
    startingFiles: "input/source/",
    snapshot: result.snapshot,
    configuration: join(result.evidence, String(record.configuration)),
    execution,
    nativeEvidence: { ...native, path: join(result.evidence, native.path) },
  });
}

type Dispatch = Window & { deadline: number };
type Evaluation = Extract<WorkRequest, { command: "evaluate" }>;

export function invokeGrader(
  executable: ReturnType<typeof trustedExecutable>, request: Evaluation, cwd: string, window?: Dispatch,
) {
  verifyExecutable(executable, "Isolated grader");
  const { source, output, problem, checkpoint } = request;
  const child = spawnSync(executable.path, [
    "evaluate", "--problem", problem, "--checkpoint", String(checkpoint),
    "--source", source, "--output", output,
  ], {
    cwd, env: {
      PATH: process.env.PATH,
      ...(window ? {
        SCB_GRADE_LIMIT_SECONDS: String(window.seconds),
        SCB_GRADE_OVERHEAD_SECONDS: String(window.overhead),
      } : {}),
      ...(executable.path === join(import.meta.dir, "../fabro-grade/grade.ts") && process.env.SCB_FABRO_RUNTIME
        ? { SCB_FABRO_RUNTIME: process.env.SCB_FABRO_RUNTIME } : {}),
    }, timeout: window ? allowedMs(window.deadline, window.controllerMs) : 720_000, killSignal: "SIGKILL",
    stdio: ["ignore", "ignore", "inherit"],
  });
  if (child.error || child.status !== 0) {
    const deadline = GradeDeadline.fromExit(child.status);
    if (deadline) throw deadline;
    if ((child.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT") {
      throw new Error("Grader controller deadline reached; reconcile release before dispatching again");
    }
    throw new Error(`Isolated grade or release failed: ${child.error?.message ?? child.signal ?? child.status}`);
  }
  verifyExecutable(executable, "Isolated grader");
  const file = (name: string) => realArtifact(output, name, "file");
  validateVerdict(file("evaluation.json"), file("report.json"), request);
  const submission = readObject(file("submission.json"));
  const tools = readObject(file("tools.json"));
  if (submission.catalogRevision !== catalogRevision || submission.problem !== problem ||
      submission.checkpoint !== `checkpoint_${checkpoint}` || submission.snapshot !== "source/" ||
      tools.evaluatorRevision !== evaluatorRevision || !tools.scorer || typeof tools.scorer !== "object") {
    throw new Error("Isolated grader returned a different submission or evaluator.");
  }
  const report = readObject(file("quality.json"));
  if (!compatibleScorer(tools.scorer)) throw new Error("Unexpected quality scorer");
  const metrics = qualityMetrics(report, readFileSync(file("quality.stderr.log"), "utf8"));
  if (metrics.unavailable) throw new Error(metrics.unavailable);
  return { scorer: tools.scorer, quality: file("quality.json") };
}

export function gradeIsolated(
  executable: ReturnType<typeof trustedExecutable>, request: Evaluation, runRoot: string,
  submittedDigest: string, disposed?: Set<string>, window?: Dispatch,
) {
  const file = join(request.output, "../measurement.json");
  const checkpoint = "checkpoint_" + request.checkpoint;
  const attempt = { runId: randomUUID(), tokens: null, chargeUsd: null };
  const start = performance.now();
  function record(status: "started" | "failed" | "completed", quality: Record<string, unknown> | null) {
    const elapsedMs = status === "started" ? null : Math.round(performance.now() - start);
    writeJson(file, { checkpoint, graderAttempts: [{ ...attempt, status, elapsedMs }], quality },
      status === "started" ? "wx" : "w");
  }
  record("started", null);
  try {
    const { scorer, quality } = invokeGrader(executable, request, runRoot, window);
    if (disposed) recordFabroRelease(request.output, disposed, "grader");
    if (sourceDigest(join(request.output, "source")) !== submittedDigest) {
      throw new Error("The retained graded source does not match the submitted snapshot.");
    }
    record("completed", { ...scorer, scope: "graded source tree", report: relative(runRoot, quality) });
  } catch (error) {
    record("failed", null);
    throw error;
  }
}

export function archiveSubmission(grader: string, deadline = Infinity) {
  const archive = join(grader, "submission.tar");
  execFileSync("tar", ["-cf", archive, "-C", join(grader, "source"), "."], {
    env: { PATH: process.env.PATH }, timeout: allowedMs(deadline, 30_000),
  });
  const digest = createHash("sha256").update(readFileSync(archive)).digest("hex");
  writeFileSync(join(grader, "submission.sha256"), `${digest}  submission.tar\n`, { flag: "wx", mode: 0o600 });
}
