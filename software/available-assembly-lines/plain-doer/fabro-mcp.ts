import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Readable } from "node:stream";
import type { AttemptEvidence } from "./evidence";
import { RequestError } from "./request";

const protocolVersion = "2025-06-18";
const runTitle = "Plain doer task";
export const preparationLimitMs = 15_000;
const maxReplyBytes = 128 * 1024;

export class WorkerTimeout extends Error {}

export type CommandRecord = {
  action: string;
  exitCode: number | null;
  timedOut: boolean;
  signal?: NodeJS.Signals;
};

function invalidReply(): never {
  throw new RequestError("Fabro MCP returned an invalid or ambiguous reply");
}

function object(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) invalidReply();
  return value as Record<string, unknown>;
}

function selectedEnvironment(config: string): string {
  try {
    const settings = object(Bun.TOML.parse(config));
    const selected = object(object(settings.run).environment).id;
    const defined = object(settings.environments);
    if (typeof selected !== "string" || !/^[a-z][a-z0-9-]{0,62}$/u.test(selected)
        || Object.keys(defined).length !== 1 || !Object.hasOwn(defined, selected)) invalidReply();
    object(defined[selected]);
    return selected;
  } catch {
    throw new RequestError("The line workflow must select its sole defined environment");
  }
}

function isMissingEnvironment(result: Record<string, unknown>, environmentId: string): boolean {
  if (!Array.isArray(result.content) || result.content.length !== 1) return false;
  const [entry] = result.content;
  return entry?.type === "text"
    && (entry.text === "environment_not_found" || entry.text === `environment \`${environmentId}\` not found`);
}

async function* replies(stdout: Readable): AsyncGenerator<unknown> {
  let pending = Buffer.alloc(0);
  let totalBytes = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for await (const chunk of stdout) {
    if (!Buffer.isBuffer(chunk)) invalidReply();
    totalBytes += chunk.length;
    if (totalBytes > maxReplyBytes) invalidReply();
    const newline = chunk.indexOf(10);
    if (newline < 0) {
      pending = Buffer.concat([pending, chunk]);
      continue;
    }
    if (newline !== chunk.length - 1) invalidReply();
    const frame = Buffer.concat([pending, chunk.subarray(0, newline)]);
    pending = Buffer.alloc(0);
    let value: unknown;
    try {
      value = JSON.parse(decoder.decode(frame)) as unknown;
    } catch {
      invalidReply();
    }
    yield value;
  }
  if (pending.length !== 0) invalidReply();
}

export async function createUnstartedRun(
  work: string, env: NodeJS.ProcessEnv, commands: CommandRecord[],
  evidence: Pick<AttemptEvidence, "commandStarted" | "commandFinished" | "recordDiagnostic">,
  title = runTitle,
): Promise<{ runId: string; workflowVersionId: string; environmentId: string }> {
  const files = {
    "workflow.toml": readFileSync(join(work, "workflow.toml"), "utf8"),
    "task.fabro": readFileSync(join(work, "task.fabro"), "utf8"),
  };
  const environmentId = selectedEnvironment(files["workflow.toml"]);
  const started = evidence.commandStarted("mcp start", preparationLimitMs);
  const child = spawn("fabro", ["mcp", "start", "--no-upgrade-check"], {
    cwd: work, env, stdio: ["pipe", "pipe", "ignore"],
  });
  let exited = false;
  let timedOut = false;
  let processError: NodeJS.ErrnoException | undefined;
  const finished = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>(resolve => {
    child.once("exit", (code, signal) => {
      exited = true;
      resolve({ code, signal });
    });
    child.once("error", error => {
      processError = error;
      exited = true;
      resolve({ code: null, signal: null });
    });
  });
  child.stdin.on("error", () => {});
  const deadline = setTimeout(() => {
    timedOut = true;
    if (!exited) child.kill("SIGKILL");
    child.stdin.destroy();
    child.stdout.destroy();
  }, preparationLimitMs);
  const incoming = replies(child.stdout);
  const send = (message: object) => new Promise<void>((resolve, reject) => {
    child.stdin.write(`${JSON.stringify(message)}\n`, error => error ? reject(error) : resolve());
  });
  let nextId = 0;
  const request = async (method: string, params: object, refusal: string) => {
    const id = ++nextId;
    await send({ jsonrpc: "2.0", id, method, params });
    const reply = await incoming.next();
    if (reply.done) invalidReply();
    const envelope = object(reply.value);
    if (envelope.jsonrpc !== "2.0" || envelope.id !== id || Object.hasOwn(envelope, "method")) invalidReply();
    const hasResult = Object.hasOwn(envelope, "result");
    const hasError = Object.hasOwn(envelope, "error");
    if (hasResult === hasError) invalidReply();
    if (hasError) throw new RequestError(refusal);
    return object(envelope.result);
  };
  const call = async (
    name: string, args: object, refusal: string, explainRefusal?: (result: Record<string, unknown>) => string,
  ) => {
    const result = await request("tools/call", { name, arguments: args }, refusal);
    if (result.isError === true) throw new RequestError(explainRefusal?.(result) ?? refusal);
    if (Object.hasOwn(result, "isError") && result.isError !== false) invalidReply();
    return object(result.structuredContent);
  };

  try {
    const initialized = await request("initialize", {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: "plain-doer", version: "1" },
    }, "Fabro MCP refused initialization");
    if (initialized.protocolVersion !== protocolVersion && initialized.protocolVersion !== "2025-11-25") {
      invalidReply();
    }
    object(object(initialized.capabilities).tools);
    await send({ jsonrpc: "2.0", method: "notifications/initialized" });

    const registered = await call("fabro_workflow_version_create", {
      entrypoint: "workflow.toml", files,
    }, "Fabro MCP refused to register the workflow");
    const version = registered.workflow_version_id;
    if (typeof version !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u.test(version)) invalidReply();

    const createRefusal = "Fabro MCP refused to create the unstarted run; verify subscription access and Fabro configuration";
    const created = await call("fabro_run_create", {
      runs: [{
        workflow_version_id: version,
        title,
        environment_id: environmentId,
        target: { kind: "none" },
        args: { preserve_sandbox: false },
        start: false,
      }],
    }, createRefusal, result => isMissingEnvironment(result, environmentId)
      ? `Fabro environment ${environmentId} is not registered; ask an operator to provision the dedicated environment`
      : createRefusal);
    if (!Array.isArray(created.runs) || created.runs.length !== 1) invalidReply();
    const run = object(created.runs[0]);
    const id = run.run_id;
    if (typeof id !== "string" || !/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/u.test(id)
        || run.workflow_version_id !== version || run.start_requested !== false
        || run.status !== "submitted" || run.parent_id !== null || run.children_count !== 0) invalidReply();

    child.stdin.end();
    if (!(await incoming.next()).done) invalidReply();
    if ((await finished).code !== 0) throw new RequestError("Fabro MCP did not exit cleanly");
    return { runId: id, workflowVersionId: version, environmentId };
  } catch (error) {
    if (timedOut) throw new WorkerTimeout("Fabro MCP preparation exceeded its controller time limit");
    const refusal = error instanceof RequestError ? error : new RequestError("Cannot finish Fabro MCP preparation");
    evidence.recordDiagnostic("mcp start", refusal.message);
    throw refusal;
  } finally {
    child.stdin.destroy();
    child.stdout.destroy();
    if (!exited) child.kill("SIGKILL");
    const { code, signal } = await finished;
    clearTimeout(deadline);
    const command: CommandRecord = {
      action: "mcp start", exitCode: code, timedOut,
      ...(!timedOut && signal ? { signal } : {}),
    };
    commands.push(command);
    evidence.commandFinished(command, started, processError);
  }
}
