#!/usr/bin/env bun
import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createUnstartedRun, WorkerTimeout, type CommandRecord } from "../../available-assembly-lines/plain-doer/fabro-mcp.ts";
import { disposeRun } from "../../available-assembly-lines/plain-doer/disposal.ts";
import { uploadGrade } from "./upload.ts";
import { parseWorkRequest, type WorkRequest } from "../cli/request.ts";
import { GradeDeadline, graderLimits } from "../cli/experiment-time.ts";
import { stage } from "./setup.ts";
import { collectResult, restoreGrade, resultArtifacts } from "./result.ts";

function empty(value: unknown) {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !Object.keys(value).length;
}

export function verifySubmission(text: string, runId: string, workflow: string, graph: string) {
  const response = JSON.parse(text);
  const run = response[0];
  const spec = run?.run_spec;
  const config = spec?.settings?.run;
  const env = config?.environment;
  if (!Array.isArray(response) || response.length !== 1 || run?.run_id !== runId ||
      run.status?.kind !== "submitted" || spec?.run_id !== runId || spec.workflow_version_id !== workflow ||
      spec.target?.kind !== "none" || spec.graph_source !== graph || config?.clone?.enabled !== false ||
      config.model?.provider !== null || config.model.name !== null || !empty(config.model.fallbacks) ||
      JSON.stringify(config.artifacts?.include) !== JSON.stringify(resultArtifacts) ||
      config.agent?.fabro_tools !== false || !empty(config.agent.mcps) ||
      !Array.isArray(config.hooks) || config.hooks.length ||
      env?.id !== "scb-grader" || env.provider !== "daytona" || env.image?.docker !== null ||
      env.network?.mode !== "block" || !Array.isArray(env.network.allow) || env.network.allow.length ||
      !empty(env.env) || env.lifecycle?.preserve !== false || env.lifecycle.stop_on_terminal !== true) {
    throw new Error("Fabro did not confirm a script-only, isolated Daytona grader");
  }
}

export function reconciliationMs(remaining: number, executionSeconds: number, uploaded: boolean) {
  if (uploaded) return remaining;
  return Math.max(0, Math.min(30_000, remaining - executionSeconds * 1000));
}

export function failureCode(error: unknown) {
  if (error instanceof WorkerTimeout) return new GradeDeadline("startup").exitCode;
  return error instanceof GradeDeadline ? error.exitCode : 1;
}

async function run(work: string, request: Extract<WorkRequest, { command: "evaluate" }>) {
  const env = { HOME: work, TMPDIR: work, PATH: process.env.PATH, FABRO_NO_UPGRADE_CHECK: "true" };
  const limits = graderLimits(process.env);
  const begin = performance.now();
  const remaining = () => Math.floor(begin + limits.controller * 1000 - performance.now());
  const call = (args: string[], timeout = 15000) => {
    const result = spawnSync("fabro", args, {
      cwd: work, env, timeout, killSignal: "SIGKILL", encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"], maxBuffer: 4 * 1024 * 1024,
    });
    if ((result.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT") {
      if (args[0] === "wait") throw new GradeDeadline("workflow wait");
      if (args[0] === "artifact") throw new GradeDeadline("collection");
      throw new GradeDeadline("startup");
    }
    if (result.error || result.status !== 0) throw new Error("Fabro " + args[0] + " failed");
    return result.stdout;
  };
  const version = JSON.parse(call(["version", "--json"]));
  if ([version.client, version.server].some(build => build?.git_sha !== "526d61b" ||
      build.version !== "0.423.0-nightly.0")) throw new Error("Expected Fabro 526d61b");
  const transfer = stage(work, request, env, process.env.SCB_FABRO_RUNTIME, limits);
  const commands: CommandRecord[] = [];
  const { runId, workflowVersionId } = await createUnstartedRun(work, env, commands, {
    commandStarted: () => performance.now(),
    commandFinished: () => {},
    recordDiagnostic: () => {},
  }, "SCB offline grade");
  console.error("Fabro grading run: " + runId);
  mkdirSync(request.output, { recursive: true, mode: 0o700 });
  const journal = join(request.output, "fabro-grade.jsonl");
  const record = (event: string) => appendFileSync(journal, JSON.stringify({
    runId, workflowVersionId, event, limits, elapsedMs: Math.round(performance.now() - begin),
  }) + "\n", { mode: 0o600 });
  record("submitted");
  verifySubmission(call(["inspect", "--json", runId]), runId, workflowVersionId,
    readFileSync(join(work, "task.fabro"), "utf8"));
  if (limits.selected && remaining() < (limits.node + 30) * 1000) {
    throw new GradeDeadline("startup");
  }
  let report: Buffer;
  let uploaded = false;
  let waited = false;
  let confirmed = false;
  try {
    call(["start", runId]);
    record("started");
    const transferMs = limits.selected ? Math.min(315000, remaining() - (limits.execution + 30) * 1000) : 315000;
    const endUpload = performance.now() + transferMs;
    await uploadGrade(transfer, work, async (local, remote, first) => {
      for (;;) {
        const time = Math.floor(endUpload - performance.now());
        if (time <= 0) throw new GradeDeadline("transfer");
        try {
          await promisify(execFile)("fabro", ["sandbox", "cp", local, runId + ":" + remote], {
            cwd: work, env, timeout: Math.min(time, 15000), killSignal: "SIGKILL",
          });
          break;
        } catch (error) {
          if (performance.now() >= endUpload || (error as NodeJS.ErrnoException).code === "ETIMEDOUT") {
            throw new GradeDeadline("transfer");
          }
          if (!first) throw new Error("Grader transfer failed");
          const [state] = JSON.parse(call(["inspect", "--json", runId]));
          if (state?.run_id !== runId || !["starting", "running", "submitted"].includes(state.status?.kind)) {
            throw new Error("Grader did not acquire the sandbox");
          }
          await Bun.sleep(300);
        }
      }
    }, index => record("retry-chunk-" + index));
    uploaded = true;
    record("uploaded");
    const waitMs = remaining() - (limits.selected ? 30_000 : 0);
    if (waitMs < 1000) throw new GradeDeadline("workflow wait");
    call(["wait", runId, "--timeout", String(Math.ceil(waitMs / 1000))], waitMs);
    waited = true;
    const deadline = performance.now() + Math.min(remaining(), 30000);
    report = collectResult(work, name => {
      const time = Math.floor(deadline - performance.now());
      if (time <= 0) throw new GradeDeadline("collection");
      call(["artifact", "cp", runId + ":" + name, ".", "--stage", "grade@1", "--retry", "1"], time);
    });
    record("collected");
  } catch (error) {
    if (error instanceof GradeDeadline) record(error.message);
    throw error;
  } finally {
    const reconcile = reconciliationMs(remaining(), limits.execution, uploaded);
    if (!waited && reconcile > 1000) {
      spawnSync("fabro", ["wait", runId], { cwd: work, env, stdio: "ignore", timeout: reconcile, killSignal: "SIGKILL" });
    }
    try {
      const proof = disposeRun(runId, "scb-grader", request.output, work, env);
      record("removed");
      confirmed = proof.status === "succeeded";
    } catch (error) {
      throw new Error(`Check grading and disposal of Fabro run ${runId} before retrying`, { cause: error });
    }
  }
  if (!confirmed) throw new Error(`Fabro grade failed. Inspect the private archive for ${runId}`);
  restoreGrade(report, request.output);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const parsed = parseWorkRequest("evaluate", args.slice(1));
  if (args[0] !== "evaluate" || !parsed.ok || parsed.request.command !== "evaluate") {
    console.error("Use scb doctor or scb run --help.");
    process.exitCode = 2;
  } else {
    const work = mkdtempSync(join(tmpdir(), "scb-fabro-"));
    try {
      await run(work, parsed.request);
    } catch (error) {
      console.error(error instanceof Error ? error.message : "Fabro grading failed");
      process.exitCode = failureCode(error);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
}
