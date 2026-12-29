import { assess, type GradedSource } from "./checkpoint.ts";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { basename, isAbsolute, join } from "node:path";
import { directoryLocation, InvalidDirectoryPath, isWithin } from "../../scb-analysis/paths.ts";
import { assemblyLineDirectory, readAssemblyLine } from "./preflight.ts";
import { catalogRevision, readRunPlan } from "./problems.ts";
import { parseCheckpointNumber, type WorkRequest } from "./request.ts";
import {
  launcherDeadlineMs, launcherDisposalCeilingMs, type LauncherDeadline, type RunMode,
} from "./launcher-limits.ts";
import {
  controlledEvidence, evaluateFixture, LauncherDeadlineError, launchTask, rejectDeclaredAssets,
  replaceJson, stageSubmission, trustedExecutable, writeJson,
} from "./run-handoffs.ts";
import { evaluate, evaluatorRevision, requireOfflineGrader } from "./evaluate.ts";
import { archiveSubmission, beginCheckpoint, gradeIsolated, recordFabroRelease, stageAttempt } from "./isolated-grade.ts";
import { sourceDigest } from "./source-tree.ts";
import { allowedMs, InvalidTimeSetting, beginStage, deviation, endStage, resolveTimeSettings, stageWindow, type Stage, type Timing } from "./experiment-time.ts";

type RunRequest = Extract<WorkRequest, { command: "run" }>;
type Reply = { code: 0 | 1 | 2; text: string };
type CheckpointRecord = {
  checkpoint: string;
  attemptIds: string[];
  implementation: "not_started" | "completed" | "failed" | "timed_out" | null;
  controllerFailure: string | null;
  launcherDeadline: LauncherDeadline | null;
  secondaryFailure: { stage: string; reason: string } | null;
  evaluation: "not_started" | "failed" | "valid" | null;
  timing?: Record<Stage, Timing | null>;
  purpose: "normal" | "diagnostic" | null;
  submission: string | null;
  digest: string | null;
  verdict: string | null;
  evidence: string | null;
  submissionManifest: string | null;
  gradedSource: string | null;
};

class InvalidOutput extends Error {}

function outputLocation(path: string, catalog: string): string {
  try {
    const output = directoryLocation(path, { allowMissing: true });
    if (isWithin(catalog, output)) throw new InvalidOutput("must be outside the pinned catalog.");
    try {
      if (readdirSync(output).length !== 0) throw new InvalidOutput("must be new or empty.");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return output;
  } catch (error) {
    if (error instanceof InvalidDirectoryPath) throw new InvalidOutput(error.message);
    if (["ENOENT", "ENOTDIR", "ELOOP"].includes((error as NodeJS.ErrnoException).code ?? "")) {
      throw new InvalidOutput("must resolve to a new or empty directory.");
    }
    throw error;
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function isolatedGrader(deadline = Infinity) {
  const path = process.env.SCB_ISOLATED_GRADER;
  if (!path) throw new Error("Set SCB_ISOLATED_GRADER to the trusted evaluation and release executable.");
  const executable = trustedExecutable(path);
  if (executable.path === join(import.meta.dir, "../fabro-grade/grade.ts")) {
    const { checkRuntime }: typeof import("../fabro-grade/setup.ts") = require("../fabro-grade/setup.ts");
    checkRuntime(undefined, deadline);
  }
  return executable;
}

function selectGrader(mode: RunMode, deadline: number) {
  if (mode === "fixture") {
    const path = process.env.SCB_OFFLINE_EVALUATOR;
    if (!path) throw new Error("Set SCB_OFFLINE_EVALUATOR to a trusted controlled evaluation executable.");
    return { kind: "fixture", executable: trustedExecutable(path) } as const;
  }
  if (mode === "isolated") {
    return { kind: "isolated", executable: isolatedGrader(deadline) } as const;
  }
  requireOfflineGrader();
  if (!process.env.SCB_ROOT) throw new Error("Set SCB_ROOT to the provisioned offline checkout.");
  for (const name of ["SCB_REAL_UV", "SCB_WRITE_GUARD"]) {
    const path = process.env[name];
    if (!path || !isAbsolute(path)) throw new Error(`${name} must name an absolute executable.`);
    trustedExecutable(path);
  }
  return { kind: "pinned" } as const;
}

export async function runOffline(request: RunRequest, mode: RunMode): Promise<Reply> {
  try {
    const start = performance.now();
    const elapsed = () => Math.ceil(performance.now() - start);
    const settings = mode === "isolated" ? resolveTimeSettings(process.env) : null;
    const deadline = settings ? start + settings.limits.run.seconds * 1000 : Infinity;
    const line = readAssemblyLine(request.line);
    if (line.status === "invalid-input") return { code: 2, text: `scb run: ${line.reason}` };
    const plan = readRunPlan(process.env.SCBENCH_PROBLEMS_PATH, request.problem, deadline);
    if (!plan.ok) return { code: 2, text: `scb run: ${plan.reason}` };
    const output = outputLocation(request.output, plan.repo);
    const local = settings ? null : selectGrader(mode, deadline);
    const assetPaths = plan.assets.map(({ path }) => path);
    const selectLauncher = () => trustedExecutable(join(assemblyLineDirectory, line.launcher), assemblyLineDirectory);
    const localLauncher = settings ? null : selectLauncher();
    const timeoutMs = settings
      ? (settings.limits.implementation.seconds + settings.limits.implementationOverhead.seconds) * 1000
      : launcherDeadlineMs(mode);

    mkdirSync(output, { recursive: true, mode: 0o700 });
    const attempts = join(output, "attempts");
    mkdirSync(attempts, { mode: 0o700 });
    const indexPath = join(output, "problem-run.json");
    const results: CheckpointRecord[] = plan.checkpoints.map((checkpoint) => ({
      checkpoint, attemptIds: [], implementation: "not_started", evaluation: "not_started",
      controllerFailure: null, launcherDeadline: null, secondaryFailure: null,
      purpose: null, verdict: null, evidence: null, submissionManifest: null, gradedSource: null,
      submission: null, digest: null,
      ...(settings ? { timing: { implementation: null, grading: null } } : {}),
    }));
    const index = {
      version: 1,
      evidenceKind: mode === "fixture" ? controlledEvidence : "pinned-offline",
      runId: randomUUID(),
      revision: catalogRevision,
      factoryRevision: mode === "isolated" ? process.env.SCB_FACTORY_REVISION ?? null : null,
      elapsedMs: null as number | null,
      ...(settings ? { settings, deviationMs: null as number | null } : {}),
      evaluatorRevision: mode === "fixture" ? null : evaluatorRevision,
      problem: request.problem,
      assemblyLine: request.line,
      launcherSha256: localLauncher?.sha256 ?? null,
      launcherDeadlineMs: timeoutMs,
      launcherDisposalCeilingMs,
      checkpoints: plan.checkpoints,
      status: "stopped" as "stopped" | "complete",
      reason: (settings ? "Deployment checks not completed." : "Run has not completed.") as string | null,
      results,
    };
    writeJson(indexPath, index);
    if (settings) console.log("SCB time settings: " + JSON.stringify(settings));
    const update = (finished = false) => {
      if (finished || !settings) index.elapsedMs = elapsed();
      if (settings && index.elapsedMs !== null) index.deviationMs = deviation(index.elapsedMs, settings.targets.run);
      replaceJson(indexPath, index);
    };

    let grading: ReturnType<typeof selectGrader>;
    let launcher: ReturnType<typeof selectLauncher>;
    try {
      allowedMs(deadline, 30_000);
      launcher = localLauncher ?? selectLauncher();
      index.launcherSha256 = launcher.sha256;
      grading = local ?? selectGrader(mode, deadline);
    } catch (error) {
      const reason = deadline - performance.now() < 1 ? "Run hard limit reached" : describe(error);
      index.reason = "Deployment checks: " + reason;
      update(true);
      return { code: 1, text: `scb run: stopped during ${index.reason}. Evidence: ${indexPath}` };
    }

    const disposed = new Set<string>();
    const fabroLab = process.env.SCB_FABRO_DISPOSE === "1";
    let startingSource: GradedSource | null = null;
    for (const row of results) {
      const { checkpoint } = row;
      let stage = "task preparation";
      let lineFailure: string | null = null;
      const begin = (kind: Stage) => {
        if (!settings || !row.timing) return;
        const timing = beginStage(settings, kind, elapsed());
        row.timing[kind] = timing;
        index.reason = (lineFailure ? lineFailure + ". " : "") +
          `${checkpoint} ${stage}: no final outcome; reconcile before dispatching again.`;
        const reserveMs = kind === "implementation" ? 120_000 : 30_000;
        return {
          ...timing.window,
          deadline: Math.min(deadline - reserveMs, start + timing.startedAtMs + timing.window.controllerMs),
        };
      };
      const finish = (kind: Stage) => {
        const timing = row.timing?.[kind];
        if (settings && timing && timing.elapsedMs === null) endStage(settings, kind, timing, elapsed());
      };
      const stop = (reason: string, detail = ""): Reply => {
        index.reason = reason;
        update(true);
        return { code: 1, text: `scb run: stopped during ${reason}${detail} Evidence: ${indexPath}` };
      };
      try {
        if (settings) stageWindow(settings, "implementation", elapsed());
        const task = plan.statement(checkpoint);
        const measurement = grading.kind === "isolated" ? beginCheckpoint(output, checkpoint, task.original) : null;
        if (measurement) row.evidence = `${checkpoint}/`;
        const attempt = mkdtempSync(join(attempts, `${checkpoint}-`));
        const attemptId = basename(attempt);
        const markStarted = () => {
          row.attemptIds.push(attemptId);
          row.implementation = null;
          stage = "implementation";
        };
        if (settings) index.reason = `${checkpoint}: preparing implementation handoff; no dispatch recorded.`;
        else markStarted();
        update();
        let retainAttempt: (() => void) | undefined;
        const result = await launchTask(launcher, attempt, attemptId, task.resolved, plan.assets, startingSource?.path ?? null, () => {
          if (measurement) {
            retainAttempt = stageAttempt(attempt, attemptId);
            stage = "implementation";
          }
          const window = begin("implementation");
          if (window) {
            markStarted();
            update();
          }
          return window ?? { controllerMs: timeoutMs, deadline: Infinity };
        });
        finish("implementation");
        row.implementation = result.status;
        if (result.status !== "completed") {
          lineFailure = `${checkpoint} implementation: ${result.status}: ${result.reason}`;
        }
        if (grading.kind === "isolated") {
          stage = "attempt retention";
          if (!retainAttempt) throw new Error("No staged attempt record.");
          retainAttempt();
          if (fabroLab) {
            stage = "doer disposal unconfirmed; reconcile the attempt before retrying";
            recordFabroRelease(result.evidence, disposed, "doer");
          }
        }
        if (settings) {
          index.reason = lineFailure ?? `${checkpoint}: implementation retained; run interrupted before grading.`;
          update();
        }
        if (lineFailure && (!result.snapshot || grading.kind !== "isolated")) return stop(lineFailure);
        if (!result.snapshot) throw new Error("Missing implementation snapshot.");

        stage = "submission";
        const graderRelative = `${checkpoint}/grader`;
        const grader = join(output, graderRelative);
        const snapshot = result.snapshot;
        const outcome = assess(lineFailure, grading.kind, grader, (purpose) => {
          if (grading.kind === "fixture") {
            mkdirSync(grader, { recursive: true, mode: 0o700 });
            row.evidence = `${checkpoint}/`;
            const target = { catalogRevision, problem: request.problem, checkpoint };
            const source = stageSubmission(grader, target, snapshot, assetPaths);
            row.submissionManifest = `${graderRelative}/submission.json`;
            stage = "controlled evaluation";
            row.purpose = purpose;
            row.evaluation = "failed";
            evaluateFixture(grading.executable, grader, target, source);
            return { kind: grading.kind, directory: grader };
          } else {
            const submittedDigest = sourceDigest(snapshot);
            rejectDeclaredAssets(snapshot, assetPaths);
            stage = purpose === "diagnostic" ? "diagnostic grading" : "pinned offline evaluation";
            if (!measurement) {
              mkdirSync(join(output, checkpoint), { mode: 0o700 });
              row.evidence = `${checkpoint}/`;
            }
            const number = parseCheckpointNumber(checkpoint.slice("checkpoint_".length));
            if (number === null) throw new Error(`Invalid catalog checkpoint: ${checkpoint}`);
            const evaluation = {
              command: "evaluate" as const, problem: request.problem, checkpoint: number,
              source: snapshot, output: grader,
            };
            const window = begin("grading");
            row.purpose = purpose;
            row.evaluation = window ? null : "failed";
            if (grading.kind === "isolated") {
              update();
              if (!measurement || !window) throw new Error("No staged checkpoint record or grading window.");
              const receipt = gradeIsolated(grading.executable, evaluation, output, submittedDigest, fabroLab ? disposed : undefined,
                { ...measurement, attemptId, window });
              finish("grading");
              row.submissionManifest = `${graderRelative}/submission.json`;
              return receipt;
            } else {
              const grade = evaluate(evaluation);
              if (grade.code !== 0) throw new Error(grade.text);
              if (sourceDigest(join(grader, "source")) !== submittedDigest) {
                throw new Error("The retained graded source does not match the submitted snapshot.");
              }
            }
            row.submissionManifest = `${graderRelative}/submission.json`;
            return { kind: grading.kind, directory: grader };
          }
        });
        if (outcome.kind === "unavailable") throw outcome.error;
        row.evaluation = "valid";
        row.gradedSource = `${graderRelative}/source/`;
        row.verdict = `${graderRelative}/evaluation.json`;
        if (grading.kind === "isolated") {
          stage = "submission archival";
          index.reason = lineFailure ?? `${checkpoint}: grade retained; archival unconfirmed.`;
          update();
          archiveSubmission(grader, deadline);
          row.submission = `${graderRelative}/submission.tar`;
          row.digest = `${graderRelative}/submission.sha256`;
        }
        if (outcome.kind === "diagnostic") return stop(outcome.reason, " (diagnostic grade retained).");
        startingSource = outcome.source;
        if (settings) {
          if (elapsed() >= settings.limits.run.seconds * 1000) return stop(`${checkpoint}: run hard limit reached`);
          index.reason = `${checkpoint}: archived; run interrupted before completion.`;
        }
        update();
      } catch (error) {
        finish("implementation");
        finish("grading");
        if (row.evaluation === null) row.evaluation = "failed";
        const reason = describe(error);
        const unknownLineOutcome = stage === "implementation" && row.implementation === null;
        const reconciliation = unknownLineOutcome
          ? ` External cleanup is not verified. Reconcile run ${index.runId}, attempt ${row.attemptIds.at(-1)}, before dispatching again.`
          : "";
        if (unknownLineOutcome) row.controllerFailure = reason;
        if (error instanceof LauncherDeadlineError) row.launcherDeadline = error.observation;
        if (lineFailure) {
          row.secondaryFailure = { stage, reason };
          return stop(lineFailure, `. Secondary ${stage}: ${reason}.`);
        }
        return stop(`${checkpoint} ${stage}: ${reason}${reconciliation}`);
      }
    }

    index.status = "complete";
    index.reason = null;
    update(true);
    const outcome = grading.kind === "fixture"
      ? "Controlled offline run complete (not SCB grading)."
      : "Pinned offline grading complete (trusted catalog launcher).";
    return { code: 0, text: `${outcome} Evidence: ${indexPath}` };
  } catch (error) {
    if (error instanceof InvalidTimeSetting) return { code: 2, text: `scb run: ${error.message}. See scb run --help.` };
    return error instanceof InvalidOutput
      ? { code: 2, text: `scb run: Invalid --output ${JSON.stringify(request.output)}: ${error.message}` }
      : { code: 1, text: `scb run: ${describe(error)} See scb run --help.` };
  }
}
