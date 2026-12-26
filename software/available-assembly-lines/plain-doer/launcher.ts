import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  linkSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { AttemptEvidence } from "./evidence";
import { createUnstartedRun, preparationLimitMs, WorkerTimeout, type CommandRecord } from "./fabro-mcp";
import { readAttempt, reasonFor, writeWorkflow } from "./handoff";
import {
  attemptIdentity, outputDirectory, parseRequest, RequestError, reservedInputRoots, type TaskRequest,
} from "./request";
import { collectSource, sourceArtifact, sourceArtifactLimitMiB } from "./snapshot";
import { prepareTransfer, receivingSeed, uploadTransfer } from "./transfer";

const maxExecutionSeconds = 86_400;
const maxUploadSeconds = 150;
const fabroCommandMs = 30_000;
const runtimeEvidenceMs = 5_000;
const runtimePollMs = 4_000;
const sealFailureReason = "Fabro source collection failed at seal";
const help = `Run one task with the built-in plain doer. Requires Linux with Bun, Git,
GNU find, coreutils (including stat, install and cp), tar, and Fabro
0.423.0-nightly.0 (526d61b) on PATH, and an authorized, configured Fabro/Daytona
environment. Running this command can start a remote worker and consume model
and infrastructure budget. --help never starts work.

This workflow requests openai-codex/gpt-6-sol at medium reasoning effort.
Use only a Fabro deployment where subscription authentication is configured
and paid model routes, including server-side defaults and fallbacks, are
independently disabled. The launcher defines no fallback and does not send
the controller's OPENAI_API_KEY to Fabro. It cannot verify the server's
authentication or billing mode. Do not run if those controls are unconfirmed.

From the directory containing the assembly-line catalog.json:
Usage: ./plain-doer/launch <attempt-directory>
Example: ./plain-doer/launch ./attempt

Use a fresh private directory under your exclusive control with request.json.
Example request (paths relative to that directory):
{"version":1,"attemptId":"greeting-1","requirements":"input/task.md","assets":"input/assets/","startingFiles":null}
Use a unique nonblank attemptId, a requirements file, an assets directory
(which may be empty), and a starting directory or null. Use disjoint paths
relative to the attempt, with "/" separators. No empty, "." or ".." components,
leading "./", backslashes, or characters U+0000 through U+001F. A directory
path may end with one "/". Reserved first components: ${reservedInputRoots.join(", ")}.
Use ordinary directories and single-link regular files. An empty starting directory
or null starts empty. TMPDIR (default /tmp) must have room for private staging
and be outside both the attempt directory and any Git worktree. The launcher
registers the staged workflow and prepares one unstarted run titled "Plain doer
task" through Fabro CLI stdio MCP (up to 15 seconds). It records the run ID in
private evidence, then checks the submitted run's identity and effective model,
fallbacks, target and isolation settings (one inspection, up to 5 seconds).
The workflow's selected environment must be its sole defined environment and
must already be registered on the Fabro server. Ask an operator to provision
that dedicated environment; this launcher neither registers an environment
nor tries a substitute. For Fabro 526d61b, the infrastructure owner can check
GET /api/v1/environments/plain-doer. Only on confirmed absence, POST the
environment.json beside this launcher to /api/v1/environments. Expect 201,
then read back and compare the effective settings. Stop on conflict or
mismatch; do not overwrite another registration.
The submitted run must confirm Daytona, blocked
network with no allowlist, no environment variable injection, no Fabro tools,
MCP servers or hooks, cloning disabled, and a nonpreserving sandbox that stops
on terminal. If the checks pass, the launcher writes a screened configuration
summary to fabro-submitted.json under the result's private evidence directory
before starting. Missing or mismatched settings prevent a start.
This check cannot determine the server's credential source. Only after the check
does the launcher start the run and upload the task in chunks within a finite
deadline. It does not retry preparation, the pre-start inspection or start.
A refusal or ambiguous reply may leave an unstarted server record.

In the SCB devcontainer, SCB_FABRO_DISPOSE=1 requests a private dump and
non-forced removal of this new terminal run, retaining fabro-release.json
in the evidence directory. The default outside the lab is no removal.
No preparation or collection command is needed. Read result.json in the attempt
directory and match its attemptId. Follow its relative evidence and snapshot
paths. In the evidence directory, open attempt.json for links to the retained
inputs, configuration, execution journal and Fabro record. Supply only screened
inputs: this package retains exact task bytes and must stay private. The
controller records screened operations from the start, polls for observations
within the worker wait budget, and allows up to ${runtimeEvidenceMs / 1000} seconds for a final event read
after waiting. Raw diagnostics are not saved. Missing observations are null;
requested effort and offered tools do not establish actual effort or tool calls.
If interrupted before a result is published, look for evidence/execution.jsonl
under the output directory and follow the recorded links there.
Output uses ${outputDirectory}/ or a fresh suffixed directory if that name
is occupied or overlaps a declared input. The source artifact is limited to
${sourceArtifactLimitMiB} MiB after encoding file contents and paths and adding tree metadata. Base64
expands file contents by about a third: budget less than ${sourceArtifactLimitMiB * 3 / 4} MiB of raw files,
with room for paths and metadata. A tree over the limit fails source collection
even if the doer finished. A null snapshot means no source was collected.
A failed or timed-out result can link to diagnostic source from a confirmed
terminal run with a successful final seal. Those files do not mean the task
completed. If the final seal failed, the result explains why source is missing
without masking a separate stop reason. The launcher does not resume a worker
to recover unsealed files.

On completion stdout prints "Completed: " and the result.json path. On a
reported failure or timeout stderr prints the reason and the result.json path.
An unreadable request, missing v1 identity, or unusable output destination can
prevent a matching record; existing results are never replaced.

PLAIN_DOER_EXECUTION_SECONDS selects the doer node timeout for this invocation
(integer 1–${maxExecutionSeconds}; default 300 seconds). Example for an authorized run:
  PLAIN_DOER_EXECUTION_SECONDS=7200 ./plain-doer/launch ./attempt
This is not a spending authorization. The launcher checks the submitted
workflow against the staged graph before starting.
PLAIN_DOER_UPLOAD_SECONDS may shorten the controller's task upload window
(integer 1–${maxUploadSeconds}; default ${maxUploadSeconds}). If the first copy
is refused, the launcher checks for a terminal run before retrying.
PLAIN_DOER_WAIT_SECONDS may shorten the controller's post-upload worker wait
(integer seconds from 1 up to the default: 390 when execution is unset, otherwise
the selected execution seconds plus 300 for seed, seal and orchestration).
The Fabro wait command allows 60 seconds beyond that default. Neither wait
extends the doer timeout. If the local Fabro wait
is interrupted, the launcher keeps the attempt failed, or timed out if its own
wait limit expired. It makes one status check (up to 5 seconds). If that confirms
the matching run is terminal and its final seal succeeded, the launcher can
spend up to 30 more seconds requesting the sealed artifact. A controller timeout
does not certify worker cleanup. Use only where the worker lifecycle is independently bounded.

Exit: 0 = completed with source; 1 = operational failure or timeout;
2 = invalid command line.`;

type Stop = { status: "failed" | "timed_out"; reason: string };

type Outcome =
  | { status: "completed"; reason: null; snapshot: string }
  | (Stop & { snapshot: string | null });

type Inspection = { kind: string; sealFailed: boolean; sealSucceeded: boolean };


function limitSeconds(name: string, maxSeconds: number, fallback = maxSeconds): number {
  const value = process.env[name];
  if (value === undefined) return fallback;
  if (!/^[1-9][0-9]*$/u.test(value) || Number(value) > maxSeconds) {
    throw new RequestError(`${name} must be an integer from 1 to ${maxSeconds}`);
  }
  return Number(value);
}

function cliEnvironment(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_")) delete env[key];
  }
  delete env.PLAIN_DOER_EXECUTION_SECONDS;
  delete env.PLAIN_DOER_WAIT_SECONDS;
  delete env.PLAIN_DOER_UPLOAD_SECONDS;
  delete env.PWD;
  delete env.OLDPWD;
  delete env.OPENAI_API_KEY;
  env.FABRO_NO_UPGRADE_CHECK = "true";
  return env;
}

function absent(path: string): boolean {
  try {
    lstatSync(path);
    return false;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return true;
  }
}

function requireNonGit(work: string, env: NodeJS.ProcessEnv): void {
  for (let path = work; ; path = dirname(path)) {
    if (!absent(join(path, ".git"))) throw new RequestError("Staging is inside a Git worktree");
    if (path === dirname(path)) break;
  }
  const git = spawnSync("git", ["rev-parse", "--git-dir"], {
    cwd: work, env, stdio: "ignore", timeout: 5_000, killSignal: "SIGKILL",
  });
  if (git.error || git.signal || git.status !== 128) {
    throw new RequestError("Cannot establish non-Git staging");
  }
}

function fabro(
  args: string[], cwd: string, env: NodeJS.ProcessEnv, evidence: AttemptEvidence,
  commands: CommandRecord[] | null, timeout: number,
  action = args[0] === "sandbox" ? "sandbox cp" : args[0] === "--version" ? "version" : args[0]!,
) {
  const started = evidence.commandStarted(action, timeout);
  const child = spawnSync("fabro", args, {
    cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    timeout, killSignal: "SIGKILL", maxBuffer: 1024 * 1024,
  });
  const errorCode = (child.error as NodeJS.ErrnoException | undefined)?.code;
  const timedOut = errorCode === "ETIMEDOUT";
  const record: CommandRecord = {
    action, exitCode: child.status, timedOut,
    ...(!timedOut && child.signal ? { signal: child.signal } : {}),
  };
  commands?.push(record);
  evidence.commandFinished(record, started, child.error);
  if (args[0] === "events" && errorCode === "ENOBUFS" && child.stdout) {
    const completeLines = child.stdout.slice(0, child.stdout.lastIndexOf("\n") + 1);
    if (completeLines) evidence.recordRuntimeEvents(completeLines, args[2]!);
  }
  if (timedOut) throw new WorkerTimeout(`Fabro ${action} exceeded its controller time limit`);
  if (child.signal) throw new RequestError(`Fabro ${action} was interrupted by ${child.signal}`);
  if (child.error) throw new RequestError(`Cannot finish Fabro ${action}`);
  return child;
}

function jsonObject(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

const unconfirmedSubscription = "Fabro did not confirm the submitted subscription configuration; verify subscription access and Fabro configuration";

function emptyObject(value: unknown): boolean {
  const record = jsonObject(value);
  return record !== undefined && Object.keys(record).length === 0;
}

function emptyList(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0;
}

function submittedConfiguration(text: string, runId: string, workflowVersionId: string, environmentId: string, graph: string) {
  let response: unknown;
  try {
    response = JSON.parse(text);
  } catch {
    throw new RequestError(unconfirmedSubscription);
  }
  if (!Array.isArray(response) || response.length !== 1) throw new RequestError(unconfirmedSubscription);
  const inspected = jsonObject(response[0]);
  const spec = jsonObject(inspected?.run_spec);
  const run = jsonObject(jsonObject(spec?.settings)?.run);
  const model = jsonObject(run?.model);
  const effort = jsonObject(model?.controls)?.reasoning_effort;
  const environment = jsonObject(run?.environment);
  const network = jsonObject(environment?.network);
  const lifecycle = jsonObject(environment?.lifecycle);
  const agent = jsonObject(run?.agent);
  if (inspected?.run_id !== runId
      || jsonObject(inspected.status)?.kind !== "submitted"
      || spec?.run_id !== runId
      || spec.workflow_version_id !== workflowVersionId
      || jsonObject(spec.target)?.kind !== "none"
      || model?.provider !== "openai-codex"
      || model.name !== "gpt-6-sol"
      || effort !== "medium"
      || !emptyObject(model.fallbacks)) {
    throw new RequestError(unconfirmedSubscription);
  }
  if (spec.graph_source !== graph) throw new RequestError("Fabro did not confirm the staged workflow and time limits");
  if (environment?.provider !== "daytona"
      || network?.mode !== "block" || !emptyList(network.allow)
      || lifecycle?.preserve !== false || lifecycle.stop_on_terminal !== true
      || !emptyObject(environment.env)
      || agent?.fabro_tools !== false || !emptyObject(agent.mcps)
      || !emptyList(run?.hooks) || jsonObject(run?.clone)?.enabled !== false) {
    throw new RequestError(`Fabro environment ${environmentId} did not confirm the required isolation settings; verify the dedicated registration and Fabro configuration`);
  }

  return {
    runId,
    workflowVersionId,
    model: { provider: model.provider, name: model.name, reasoningEffort: effort, fallbacks: {} },
    target: "none",
    environment: {
      id: environmentId,
      provider: environment.provider,
      network: { mode: network.mode, allow: [] },
      lifecycle: { preserve: lifecycle.preserve, stopOnTerminal: lifecycle.stop_on_terminal },
      env: {},
    },
    agent: { fabroTools: agent.fabro_tools, mcps: {} },
    hooks: [],
    cloneEnabled: false,
  };
}

function parseInspection(text: string, runId: string, evidence: AttemptEvidence): Inspection {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new RequestError("Fabro inspection returned malformed JSON");
  }
  if (!Array.isArray(value) || value.length !== 1 || value[0]?.run_id !== runId) {
    throw new RequestError("Fabro inspection did not identify the launched run");
  }
  const kind: unknown = value[0]?.status?.kind;
  if (typeof kind !== "string" || kind.trim() === "") {
    throw new RequestError("Fabro inspection did not return a usable run status");
  }
  evidence.recordInspection(value[0]);
  const sealState: unknown = value[0]?.stages?.["seal@1"]?.state;
  return { kind, sealFailed: sealState === "failed", sealSucceeded: sealState === "succeeded" };
}

function unsuccessfulKind(kind: string): boolean {
  return kind === "failed" || kind === "cancelled" || kind === "canceled";
}

function reportedStop({ kind, sealFailed }: Inspection): Stop | null {
  if (kind === "timed_out") return { status: "timed_out", reason: "Fabro reported a run timeout" };
  if (sealFailed) return { status: "failed", reason: sealFailureReason };
  if (unsuccessfulKind(kind)) return { status: "failed", reason: "Fabro reported an unsuccessful run" };
  return null;
}

function uncollected(stop: Stop, detail: string): Outcome {
  return { ...stop, reason: `${stop.reason}; no source snapshot collected${detail}`, snapshot: null };
}

function readRuntimeEvents(
  work: string, runId: string, env: NodeJS.ProcessEnv, evidence: AttemptEvidence, timeoutMs: number,
): void {
  let text: string;
  try {
    const result = fabro(["events", "--json", runId], work, env, evidence, null, timeoutMs);
    if (result.status !== 0) return;
    text = result.stdout;
  } catch (error) {
    if (error instanceof WorkerTimeout || error instanceof RequestError) return;
    throw error;
  }
  evidence.recordRuntimeEvents(text, runId);
}

async function waitForWorkflow(
  runId: string, work: string, env: NodeJS.ProcessEnv, commands: CommandRecord[],
  waitMs: number, fabroWaitSeconds: number, evidence: AttemptEvidence,
): Promise<number | null> {
  const started = evidence.commandStarted("wait", waitMs);
  const deadline = performance.now() + waitMs;
  const child = spawn("fabro", ["wait", "--timeout", String(fabroWaitSeconds), runId], {
    cwd: work, env, stdio: "ignore",
  });
  let timedOut = false;
  let processError: NodeJS.ErrnoException | undefined;
  let evidenceError: unknown;
  child.once("error", error => { processError = error; });
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>(resolve => {
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  const timeout = setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) timedOut = child.kill("SIGKILL");
  }, waitMs);
  const observationBudget = () => Math.min(runtimeEvidenceMs, Math.floor(deadline - performance.now()) - 500);
  const poll = setInterval(() => {
    if (child.exitCode !== null || child.signalCode !== null || timedOut) return;
    const inspectMs = observationBudget();
    if (inspectMs <= 0) return;
    try {
      try {
        const inspected = fabro(["inspect", "--json", runId], work, env, evidence, null, inspectMs);
        if (inspected.status === 0) parseInspection(inspected.stdout, runId, evidence);
      } catch (error) {
        if (error instanceof RequestError) evidence.recordDiagnostic("inspect", error.message);
        else if (!(error instanceof WorkerTimeout)) throw error;
      }
      const eventsMs = observationBudget();
      if (eventsMs > 0) readRuntimeEvents(work, runId, env, evidence, eventsMs);
    } catch (error) {
      evidenceError = error;
      child.kill("SIGKILL");
    }
  }, runtimePollMs);

  try {
    const { code, signal } = await closed;
    const record: CommandRecord = {
      action: "wait", exitCode: code, timedOut, ...(!timedOut && signal ? { signal } : {}),
    };
    commands.push(record);
    evidence.commandFinished(record, started, processError);
    if (evidenceError !== undefined) throw evidenceError;
    if (timedOut) throw new WorkerTimeout("Fabro wait exceeded its controller time limit");
    if (signal) throw new RequestError(`Fabro wait was interrupted by ${signal}`);
    if (processError) throw new RequestError("Cannot finish Fabro wait");
    return code;
  } finally {
    clearTimeout(timeout);
    clearInterval(poll);
  }
}

async function execute(
  root: string, request: TaskRequest, output: string, staging: string,
  commands: CommandRecord[], evidence: AttemptEvidence, recordRunId: (id: string) => void,
): Promise<Outcome> {
  const executionSeconds = limitSeconds("PLAIN_DOER_EXECUTION_SECONDS", maxExecutionSeconds, 300);
  const maxWaitSeconds = process.env.PLAIN_DOER_EXECUTION_SECONDS === undefined ? 390 : executionSeconds + 300;
  const fabroWaitSeconds = maxWaitSeconds + 60;
  const wait = limitSeconds("PLAIN_DOER_WAIT_SECONDS", maxWaitSeconds) * 1000;
  const uploadLimitMs = limitSeconds("PLAIN_DOER_UPLOAD_SECONDS", maxUploadSeconds) * 1000;
  evidence.setLimits({
    executionSeconds, uploadMs: uploadLimitMs, waitMs: wait, fabroWaitSeconds, commandMs: fabroCommandMs,
    runtimeEvidenceMs, runtimePollMs, preparationMs: preparationLimitMs,
  });
  const env = cliEnvironment();
  const work = join(staging, "workflow");
  mkdirSync(work, { mode: 0o700 });
  requireNonGit(work, env);
  const transfer = prepareTransfer(root, request, staging, env);
  evidence.retainInputs(staging, transfer, request.startingFiles !== null, env);
  const graph = writeWorkflow(work, receivingSeed(transfer), executionSeconds);
  evidence.retainWorkflow(work);
  const call = (args: string[], timeout = fabroCommandMs, action?: string) =>
    fabro(args, work, env, evidence, commands, timeout, action);

  let versionText = "";
  try {
    const version = fabro(["--version"], work, env, evidence, null, runtimeEvidenceMs);
    if (version.status === 0) versionText = version.stdout;
  } catch (error) {
    if (!(error instanceof WorkerTimeout) && !(error instanceof RequestError)) throw error;
  }
  evidence.recordVersion(versionText);

  const { runId, workflowVersionId, environmentId } = await createUnstartedRun(work, env, commands, evidence);
  recordRunId(runId);
  evidence.recordFabroRunId(runId);
  const submitted = call(["inspect", "--json", runId], 5_000, "inspect before start");
  if (submitted.status !== 0) throw new RequestError(unconfirmedSubscription);
  const confirmed = submittedConfiguration(submitted.stdout, runId, workflowVersionId, environmentId, graph);
  evidence.retainSubmittedConfiguration(confirmed);
  const started = call(["start", runId]);
  if (started.status !== 0) {
    throw new RequestError("Fabro refused to start the run; verify subscription access and Fabro configuration");
  }

  const deadline = performance.now() + uploadLimitMs;
  const uploadTimeLeft = () => {
    const remaining = Math.floor(deadline - performance.now());
    if (remaining <= 0) throw new WorkerTimeout("Fabro task upload exceeded its controller time limit");
    return remaining;
  };
  const pause = new Int32Array(new SharedArrayBuffer(4));
  let ready = false;
  uploadTransfer(transfer, staging, (local, remote) => {
    while (true) {
      const copied = call(
        ["sandbox", "cp", local, `${runId}:${remote}`], Math.min(uploadTimeLeft(), 15_000),
      );
      if (copied.status === 0) {
        ready = true;
        return;
      }
      if (ready) throw new RequestError("Fabro could not upload the complete task");
      const inspected = call(["inspect", "--json", runId], Math.min(uploadTimeLeft(), 5_000));
      if (inspected.status === 0) {
        const inspection = parseInspection(inspected.stdout, runId, evidence);
        const stop = reportedStop(inspection);
        if (stop?.status === "timed_out") {
          throw new WorkerTimeout(`${stop.reason}; task upload did not complete`);
        }
        if (stop) throw new RequestError(`${stop.reason}; no source snapshot collected`);
        if (inspection.kind === "succeeded") throw new RequestError("Fabro run ended before receiving the task");
      }
      evidence.recordInitialUploadRetry();
      Atomics.wait(pause, 0, 0, Math.min(250, uploadTimeLeft()));
    }
  });

  let waitExitCode: number | null = null;
  let waitInterruption: Stop | undefined;
  try {
    waitExitCode = await waitForWorkflow(runId, work, env, commands, wait, fabroWaitSeconds, evidence);
  } catch (error) {
    if (error instanceof WorkerTimeout) {
      waitInterruption = { status: "timed_out", reason: error.message };
    } else if (error instanceof RequestError) {
      waitInterruption = { status: "failed", reason: error.message };
    } else {
      throw error;
    }
  }

  let inspection: Inspection;
  try {
    const inspected = call(["inspect", "--json", runId], waitInterruption ? 5_000 : 30_000);
    if (inspected.status !== 0) throw new RequestError("Fabro could not inspect the run");
    inspection = parseInspection(inspected.stdout, runId, evidence);
  } catch (error) {
    if (!waitInterruption) throw error;
    const detail = error instanceof WorkerTimeout ? error.message : reasonFor(error);
    return uncollected(waitInterruption, ` because no terminal run was confirmed: ${detail}`);
  }
  const { kind, sealFailed, sealSucceeded } = inspection;
  const collectSnapshot = () => {
    const collected = call(["artifact", "cp", `${runId}:${sourceArtifact}`, ".", "--stage", "seal@1", "--retry", "1"]);
    if (collected.status !== 0) throw new RequestError("Fabro could not collect the source artifact");
    collectSource(join(work, sourceArtifact), join(output, "source"));
    return `${basename(output)}/source/`;
  };

  const stop = reportedStop(inspection);
  if (!waitInterruption && kind === "succeeded" && waitExitCode === 0 && !stop && sealSucceeded) {
    return { status: "completed", reason: null, snapshot: collectSnapshot() };
  }
  const terminal = kind === "succeeded" || kind === "timed_out" || unsuccessfulKind(kind);
  const stopped: Stop = waitInterruption ?? stop ?? {
    status: "failed",
    reason: !terminal ? "Fabro did not confirm a terminal run"
      : waitExitCode !== 0 ? "Fabro wait failed" : "Fabro source collection could not proceed",
  };
  if (!terminal || !sealSucceeded) {
    if (!terminal) return uncollected(stopped, " because no terminal run was confirmed");
    if (!sealFailed) return uncollected(stopped, " because Fabro did not confirm a final seal");
    return uncollected(stopped, stopped.reason === sealFailureReason
      ? "" : " because Fabro confirmed the final seal failed");
  }
  try {
    return { ...stopped, snapshot: collectSnapshot() };
  } catch (error) {
    const reason = error instanceof WorkerTimeout ? error.message : reasonFor(error);
    return uncollected(stopped, `: ${reason}`);
  }
}

function parseForLaunch(value: unknown): { request: TaskRequest } | { error: unknown } {
  try {
    return { request: parseRequest(value) };
  } catch (error) {
    return { error };
  }
}

function makeOutput(root: string, request: TaskRequest | undefined): string {
  const reservedInputNames = new Set(
    [request?.requirements, request?.assets, request?.startingFiles].map(path => path?.split("/")[0]),
  );
  for (let name = outputDirectory; ; name = `${outputDirectory}-${randomBytes(8).toString("hex")}`) {
    if (reservedInputNames.has(name)) continue;
    const candidate = join(root, name);
    try {
      mkdirSync(candidate, { mode: 0o700 });
      return candidate;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
}

async function runAttempt(path: string): Promise<number> {
  const { root, value } = readAttempt(path);
  const attemptId = attemptIdentity(value);
  const resultPath = join(root, "result.json");
  if (!absent(resultPath)) throw new RequestError("Attempt already has a result");

  const task = parseForLaunch(value);
  const output = makeOutput(root, "request" in task ? task.request : undefined);
  const evidence = `${basename(output)}/evidence/`;
  const evidencePath = join(root, evidence);
  mkdirSync(evidencePath, { mode: 0o700 });
  const capture = new AttemptEvidence(evidencePath, attemptId);

  const commands: CommandRecord[] = [];
  let runId: string | null = null;
  let staging: string | undefined;
  let outcome: Outcome;
  try {
    if ("error" in task) throw task.error;
    const temporary = realpathSync(tmpdir());
    const fromAttempt = relative(root, temporary);
    if (fromAttempt !== ".." && !fromAttempt.startsWith(`..${sep}`)) {
      throw new RequestError("TMPDIR must be outside the attempt directory");
    }
    staging = mkdtempSync(join(temporary, "plain-doer-"));
    outcome = await execute(root, task.request, output, staging, commands, capture, id => {
      writeFileSync(join(root, evidence, "run-id"), `${id}\n`, { flag: "wx", mode: 0o600 });
      runId = id;
    });
  } catch (error) {
    outcome = {
      status: error instanceof WorkerTimeout ? "timed_out" : "failed",
      reason: error instanceof WorkerTimeout ? error.message : reasonFor(error),
      snapshot: null,
    };
  } finally {
    if (staging !== undefined) {
      try {
        if (runId !== null && commands.some(command => command.action === "wait")) {
          readRuntimeEvents(join(staging, "workflow"), runId, cliEnvironment(), capture, runtimeEvidenceMs);
        }
      } finally {
        try {
          rmSync(staging, { recursive: true, force: true });
        } catch {
          console.error("Could not remove private Fabro staging");
        }
      }
    }
  }

  if (process.env.SCB_FABRO_DISPOSE === "1" && runId !== null &&
      commands.some(command => command.action === "start")) {
    try {
      const { disposeRun } = await import("./disposal");
      disposeRun(runId, "plain-doer", evidencePath, root, cliEnvironment());
    } catch {
      const prior = outcome.reason ? outcome.reason + "; " : "";
      outcome = { status: "failed", snapshot: null, reason: prior + "Fabro worker cleanup unconfirmed; reconcile " + runId };
    }
  }
  capture.finish(outcome);
  writeFileSync(join(evidencePath, "execution.json"), JSON.stringify({
    runId, elapsedMs: capture.elapsedMs, commands,
  }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  const pending = join(output, ".result");
  writeFileSync(pending, JSON.stringify({ version: 1, attemptId, ...outcome, evidence }, null, 2) + "\n", {
    flag: "wx", mode: 0o600,
  });
  try {
    linkSync(pending, resultPath);
  } finally {
    rmSync(pending);
  }
  if (outcome.status === "completed") {
    console.log(`Completed: ${resultPath}`);
    return 0;
  }
  console.error(`${outcome.reason}: ${resultPath}`);
  return 1;
}

export async function main(args: string[]): Promise<number> {
  if (args.includes("--help")) {
    console.log(help);
    return 0;
  }
  const [path] = args;
  if (args.length !== 1 || !path?.trim() || path.startsWith("-")) {
    console.error("Expected one attempt directory. Use ./plain-doer/launch --help for usage.");
    return 2;
  }
  try {
    return await runAttempt(resolve(path));
  } catch (error) {
    console.error(error instanceof RequestError ? error.message : "Cannot read the attempt or publish result.json");
    return 1;
  }
}
