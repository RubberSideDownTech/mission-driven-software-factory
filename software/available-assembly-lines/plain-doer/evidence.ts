import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, chmodSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RequestError } from "./request";
import { projectRuntimeEvents } from "./runtime-evidence";

type Status = "completed" | "failed" | "timed_out";
type Limits = {
  executionSeconds: number; uploadMs: number; waitMs: number; fabroWaitSeconds: number; commandMs: number;
  runtimeEvidenceMs: number; runtimePollMs: number; preparationMs: number;
};
type Model = { provider: string | null; model: string | null; effort: string | null };
type Command = { action: string; exitCode: number | null; timedOut: boolean; signal?: NodeJS.Signals };

function processDiagnostic(command: Command, errorCode: string | undefined): string | null {
  if (command.timedOut) return "command_deadline_exceeded";
  if (errorCode === "ENOENT") return "executable_or_working_directory_missing";
  if (errorCode === "EACCES") return "execution_permission_denied";
  if (errorCode === "ENOBUFS") return "command_output_limit_exceeded";
  if (errorCode !== undefined) return "command_process_error";
  if (command.signal) return "command_signaled";
  if (command.exitCode !== 0) return "command_exited_unsuccessfully";
  return null;
}

function observedSandboxProvider(value: unknown): "daytona" | "docker" | null {
  const provider = field(field(field(value, "sandbox"), "instance"), "provider");
  return provider === "daytona" || provider === "docker" ? provider : null;
}

function field(from: unknown, key: string): unknown {
  return typeof from === "object" && from !== null && Object.hasOwn(from, key)
    ? (from as Record<string, unknown>)[key]
    : undefined;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function runStatus(value: unknown): string | null {
  switch (value) {
    case "submitted": case "queued": case "pending": case "running": case "succeeded":
    case "failed": case "timed_out": case "cancelled": case "canceled":
      return value;
    default:
      return null;
  }
}

function stageStatus(value: unknown): string | null {
  return value === "skipped" ? value : runStatus(value);
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function retainedInspection(value: unknown) {
  const conclusion = field(value, "conclusion");
  const tokens = field(field(conclusion, "usage"), "tokens");
  const timing = field(conclusion, "timing");
  const stages = field(value, "stages");
  return {
    status: runStatus(field(field(value, "status"), "kind")),
    stages: {
      seed: stageStatus(field(field(stages, "seed@1"), "state")),
      doer: stageStatus(field(field(stages, "doer@1"), "state")),
      seal: stageStatus(field(field(stages, "seal@1"), "state")),
    },
    tokens: {
      input: count(field(tokens, "input")),
      output: count(field(tokens, "output")),
      cached: count(field(tokens, "cache_read")),
      reasoning: count(field(tokens, "reasoning")),
    },
    cacheWriteTokens: count(field(tokens, "cache_write")),
    timing: {
      wallMs: count(field(timing, "wall_time_ms")),
      inferenceMs: count(field(timing, "inference_time_ms")),
      toolMs: count(field(timing, "tool_time_ms")),
      activeMs: count(field(timing, "active_time_ms")),
    },
  };
}

type FileReference = { path: string; sha256: string };

export class AttemptEvidence {
  readonly #started = performance.now();
  readonly #runId = randomUUID();
  #limits: Limits | null = null;
  #fabroVersion: string | null = null;
  #fabroRunId: string | null = null;
  #workerProvider: ReturnType<typeof observedSandboxProvider> = null;
  #requested: Model = { provider: null, model: null, effort: null };
  #environment: { id: string | null; provider: string | null; network: string | null } | null = null;
  #inputs: { requirements: string; assets: string } | null = null;
  #startingFiles: string | null = null;
  #workflow: FileReference | null = null;
  #configuration: FileReference | null = null;
  #submittedConfiguration: FileReference | null = null;
  #plannedRouteEffort: string | null = null;
  #authoredPrompt: FileReference | null = null;
  #authoredPromptText: string | null = null;
  #effectivePrompt: FileReference | null = null;
  readonly #promptFiles = new Map<string, FileReference>();
  #observed: Model = { provider: null, model: null, effort: null };
  #workerTools: string[] | null = null;
  #offeredWorkerTools: string[] | null = null;
  #archive: FileReference | null = null;
  #inspection: ReturnType<typeof retainedInspection> | null = null;
  #reportedTokens: ReturnType<typeof retainedInspection>["tokens"] | null = null;

  constructor(private readonly directory: string, private readonly attemptId: string) {
    this.#event({ event: "attempt_started", attemptId, runId: this.#runId });
  }

  get elapsedMs(): number {
    return Math.floor(performance.now() - this.#started);
  }

  #event(event: object): void {
    appendFileSync(join(this.directory, "execution.jsonl"),
      JSON.stringify({ elapsedMs: this.elapsedMs, ...event }) + "\n", { mode: 0o600 });
  }

  #write(path: string, bytes: string | Buffer): FileReference {
    writeFileSync(join(this.directory, path), bytes, { mode: 0o600, flag: "wx" });
    return { path, sha256: createHash("sha256").update(bytes).digest("hex") };
  }

  #json(path: string, value: object): void {
    this.#write(path, JSON.stringify(value, null, 2) + "\n");
  }

  setLimits(limits: Limits): void {
    this.#limits = limits;
    this.#event({ event: "limits_set", ...limits });
  }

  commandStarted(action: string, timeoutMs: number): number {
    const started = this.elapsedMs;
    this.#event({ event: "command_started", action, timeoutMs });
    return started;
  }

  commandFinished(command: Command, started: number, error: NodeJS.ErrnoException | undefined): void {
    this.#event({
      event: "command_finished",
      ...command,
      durationMs: this.elapsedMs - started,
      processError: error !== undefined,
      diagnostic: processDiagnostic(command, error ? error.code ?? "UNKNOWN" : undefined),
    });
  }

  recordDiagnostic(action: string, diagnostic: string): void {
    this.#event({ event: "operation_rejected", action, diagnostic });
  }

  recordInitialUploadRetry(): void {
    this.#event({ event: "upload_retry", diagnostic: "first_chunk_copy_refused" });
  }

  recordVersion(text: string): void {
    const version = text.trim();
    this.#fabroVersion = /^fabro 0\.423\.0-nightly\.0 \(526d61b(?: \d{4}-\d{2}-\d{2})?\)$/u.test(version)
      ? version : null;
    this.#event({ event: "version_observed", version: this.#fabroVersion });
  }

  recordFabroRunId(id: string): void {
    this.#fabroRunId = id;
    this.#event({ event: "fabro_run_identified", runId: id });
  }

  recordInspection(value: unknown): void {
    this.#inspection = retainedInspection(value);
    if (Object.values(this.#inspection.tokens).some(count => count !== null)) {
      this.#reportedTokens = this.#inspection.tokens;
    }
    const workerProvider = observedSandboxProvider(value);
    if (workerProvider !== null) this.#workerProvider = workerProvider;
    this.#event({ event: "run_inspected", ...this.#inspection, workerProvider });
  }

  retainInputs(
    staging: string, archive: { archive: string; digest: string }, hasStartingTree: boolean, env: NodeJS.ProcessEnv,
  ): void {
    const copied = spawnSync("cp", ["-a", "--", join(staging, "inputs"), join(this.directory, "inputs")], {
      cwd: staging, env, stdio: "ignore", timeout: 60_000, killSignal: "SIGKILL",
    });
    if (copied.error || copied.signal || copied.status !== 0) {
      throw new RequestError("Cannot retain the staged task inputs");
    }
    const path = "inputs.tar";
    const destination = join(this.directory, path);
    copyFileSync(archive.archive, destination);
    chmodSync(destination, 0o600);
    this.#archive = { path, sha256: archive.digest };
    this.#inputs = { requirements: "inputs/.plain-doer/task.md", assets: "inputs/assets/" };
    this.#startingFiles = hasStartingTree ? "inputs/source/" : null;
    this.#event({
      event: "inputs_retained", archive: this.#archive, inputs: this.#inputs, startingFiles: this.#startingFiles,
    });
  }

  retainWorkflow(work: string): void {
    const graph = readFileSync(join(work, "task.fabro"));
    const config = readFileSync(join(work, "workflow.toml"));
    this.#workflow = this.#write("task.fabro", graph);
    this.#configuration = this.#write("workflow.toml", config);
    const prompt = graph.toString("utf8").match(/^\s*doer \[.*?\bprompt=("(?:[^"\\]|\\.)*")/mu)?.[1];
    if (prompt === undefined) throw new RequestError("Cannot identify the authored doer prompt");
    const authoredPrompt: unknown = JSON.parse(prompt);
    if (typeof authoredPrompt !== "string") throw new RequestError("Cannot identify the authored doer prompt");
    this.#authoredPrompt = this.#write("authored-prompt.txt", authoredPrompt);
    this.#authoredPromptText = authoredPrompt;

    const toml: unknown = Bun.TOML.parse(config.toString("utf8"));
    const run = field(toml, "run");
    const model = field(run, "model");
    this.#requested = {
      provider: stringOrNull(field(model, "provider")),
      model: stringOrNull(field(model, "name")),
      effort: stringOrNull(field(field(model, "controls"), "reasoning_effort")),
    };
    const id = stringOrNull(field(field(run, "environment"), "id"));
    const environment = id === null ? null : field(field(toml, "environments"), id);
    this.#environment = {
      id,
      provider: stringOrNull(field(environment, "provider")),
      network: stringOrNull(field(field(environment, "network"), "mode")),
    };
    this.#event({
      event: "workflow_retained", workflow: this.#workflow, configuration: this.#configuration,
      authoredPrompt: this.#authoredPrompt, requested: this.#requested, environment: this.#environment,
    });
  }

  retainSubmittedConfiguration(summary: object): void {
    this.#submittedConfiguration = this.#write("fabro-submitted.json", JSON.stringify(summary, null, 2) + "\n");
    this.#event({ event: "submitted_configuration_retained", configuration: this.#submittedConfiguration });
  }

  recordRuntimeEvents(text: string, runId: string): void {
    const runtime = projectRuntimeEvents(text, runId, this.#authoredPromptText);
    if (runtime === null) {
      this.#event({ event: "runtime_events_unavailable", diagnostic: "unreadable_event_stream" });
      return;
    }
    this.#observed = { provider: runtime.provider, model: runtime.model, effort: null };
    this.#workerTools = runtime.tools;
    if (runtime.offeredTools !== null) {
      this.#offeredWorkerTools = runtime.offeredTools;
    }
    this.#plannedRouteEffort = runtime.requestedEffort;
    this.#effectivePrompt = runtime.effectivePrompt === null ? null : this.#retainEffectivePrompt(runtime.effectivePrompt);
    this.#event({
      event: "runtime_events_projected",
      observed: this.#observed,
      tools: this.#workerTools,
      offeredTools: runtime.offeredTools,
      requestedEffort: runtime.requestedEffort,
      effectivePrompt: this.#effectivePrompt,
    });
  }

  #retainEffectivePrompt(prompt: string): FileReference {
    const existing = this.#promptFiles.get(prompt);
    if (existing !== undefined) return existing;
    const path = this.#promptFiles.size === 0
      ? "effective-prompt.txt"
      : `effective-prompt-${this.#promptFiles.size + 1}.txt`;
    const retained = this.#write(path, prompt);
    this.#promptFiles.set(prompt, retained);
    return retained;
  }

  finish(outcome: { status: Status; reason: string | null; snapshot: string | null }): void {
    const elapsedMs = this.elapsedMs;
    this.#json("configuration.json", {
      requested: this.#requested,
      environment: this.#environment,
      limits: this.#limits,
      controller: {
        platform: process.platform,
        architecture: process.arch,
        bunVersion: Bun.version,
        tools: ["bun", "git", "find", "install", "stat", "tar", "cp", "fabro"],
      },
      observedWorkerEnvironment: this.#workerProvider === null ? null : { provider: this.#workerProvider },
      observedWorkerTools: this.#workerTools,
      offeredWorkerTools: this.#offeredWorkerTools,
    });
    this.#json("fabro.json", {
      version: this.#fabroVersion,
      runId: this.#fabroRunId,
      workflow: this.#workflow,
      config: this.#configuration,
      submittedConfiguration: this.#submittedConfiguration,
      plannedRouteEffort: this.#plannedRouteEffort,
      inputArchive: this.#archive,
      authoredPrompt: this.#authoredPrompt,
      effectivePrompt: this.#effectivePrompt,
      inspection: this.#inspection,
      nativeLogs: null,
    });
    this.#json("attempt.json", {
      attemptId: this.attemptId,
      runId: this.#runId,
      startingFiles: this.#startingFiles,
      elapsedMs,
      requested: this.#requested,
      observed: this.#observed,
      billingBasis: null,
      chargeUsd: null,
      tokens: this.#reportedTokens ?? { input: null, output: null, cached: null, reasoning: null },
      inputs: this.#inputs,
      snapshot: outcome.snapshot === null ? null : "../source/",
      outcome: outcome.status,
      reason: outcome.reason,
      configuration: "configuration.json",
      execution: "execution.jsonl",
      nativeEvidence: { harness: "fabro", path: "fabro.json" },
    });
    this.#event({ event: "attempt_finished", outcome: outcome.status, reason: outcome.reason });
  }
}
