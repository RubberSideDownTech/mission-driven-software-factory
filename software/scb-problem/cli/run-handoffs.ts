import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  accessSync, constants, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, renameSync, statSync, writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { isWithin } from "../../scb-analysis/paths.ts";
import { allowedMs } from "./experiment-time.ts";
import { fixtureDeadlineMs, runLauncher, type LauncherDeadline } from "./launcher-limits.ts";
import { copySource, sourceDigest } from "./source-tree.ts";

export const controlledEvidence = "controlled-offline";

type TaskRequest = {
  version: 1;
  attemptId: string;
  requirements: string;
  assets: string;
  startingFiles: string;
};

type TaskResult =
  | { status: "completed"; snapshot: string; evidence: string }
  | { status: "failed" | "timed_out"; reason: string; snapshot: string | null; evidence: string };

type Target = { catalogRevision: string; problem: string; checkpoint: string };
type Submission = Target & { version: 1; snapshot: string };

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function relativePath(value: unknown): value is string {
  if (typeof value !== "string" || value.includes("\0") || isAbsolute(value)) return false;
  return value.split("/").some((part) => part !== "" && part !== ".");
}

export function decodeTaskResult(value: unknown, attemptId: string): TaskResult {
  if (!record(value) || value.version !== 1) throw new Error("Invalid v1 launcher result.");
  if (value.attemptId !== attemptId) throw new Error("Launcher result attempt ID mismatch.");
  const { status, snapshot, evidence, reason } = value;
  if (relativePath(evidence)) {
    if (status === "completed" && reason === null && relativePath(snapshot)) {
      return { status, snapshot, evidence };
    }
    if ((status === "failed" || status === "timed_out") && typeof reason === "string" && reason.trim() &&
        (snapshot === null || relativePath(snapshot))) {
      return { status, reason, snapshot, evidence };
    }
  }
  throw new Error("Invalid v1 launcher result fields.");
}

export function isCompletedFixtureEvaluation(value: unknown, target: Target): boolean {
  if (!record(value) || value.version !== 1 || value.evidenceKind !== controlledEvidence ||
      value.status !== "complete" || value.catalogRevision !== target.catalogRevision ||
      value.problem !== target.problem || value.checkpoint !== target.checkpoint) return false;
  const { passed, total } = value;
  return typeof passed === "number" && typeof total === "number" &&
    Number.isSafeInteger(passed) && Number.isSafeInteger(total) && total > 0 &&
    passed >= 0 && passed <= total;
}

export function writeJson(path: string, value: unknown, flag: "w" | "wx" = "wx"): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { flag, mode: 0o600 });
}

export function replaceJson(path: string, value: unknown): void {
  const pending = path + ".pending";
  writeJson(pending, value);
  renameSync(pending, path);
}

function readJson(path: string): unknown {
  const file = lstatSync(path);
  if (!file.isFile() || file.size > 1024 * 1024) throw new Error(`Expected a small regular JSON file: ${path}.`);
  return JSON.parse(readFileSync(path, "utf8"));
}

function digest(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

export function trustedExecutable(path: string, directory?: string) {
  if (!isAbsolute(path)) throw new Error("An executable path must be absolute.");
  const canonical = realpathSync(path);
  if (directory !== undefined && !isWithin(realpathSync(directory), canonical)) {
    throw new Error("Launcher resolves outside its assembly-line catalog directory.");
  }
  if (!statSync(canonical).isFile()) throw new Error(`Not a regular executable: ${canonical}.`);
  accessSync(canonical, constants.X_OK);
  return { path: canonical, sha256: digest(canonical) };
}

type Executable = ReturnType<typeof trustedExecutable>;

export function verifyExecutable(executable: Executable, role: string): void {
  if (!lstatSync(executable.path).isFile() || digest(executable.path) !== executable.sha256) {
    throw new Error(`${role} executable changed during the run.`);
  }
}

export class LauncherDeadlineError extends Error {
  constructor(timeoutMs: number, readonly observation: LauncherDeadline) {
    const cleanup = observation.directCleanup === "reaped"
      ? "The direct launcher was stopped and reaped."
      : "Direct launcher cleanup could not be confirmed.";
    super(`Launcher controller deadline (${timeoutMs} ms). ${cleanup} Any result.json was left unselected.`);
  }
}

function invoke(executable: Executable, directory: string, role: string): number {
  verifyExecutable(executable, role);
  const result = spawnSync(executable.path, [directory], {
    cwd: directory,
    env: {
      HOME: directory,
      TMPDIR: directory,
      PATH: process.env.PATH ?? "/usr/bin:/bin",
    },
    timeout: fixtureDeadlineMs,
    killSignal: "SIGKILL",
    maxBuffer: 1024 * 1024,
  });
  verifyExecutable(executable, role);
  if (result.error) throw new Error(`${role} process could not complete: ${result.error.message}`);
  if (result.status === null) throw new Error(`${role} process stopped: ${result.signal ?? "no exit status"}.`);
  return result.status;
}

function containedDirectory(root: string, path: string): string {
  if (realpathSync(root) !== root || !lstatSync(root).isDirectory()) {
    throw new Error("The launcher attempt directory changed.");
  }
  accessSync(root, constants.X_OK);
  let directory = root;
  let symlinkCount = 0;
  const pending = path.split("/").reverse();
  while (pending.length > 0) {
    const part = pending.pop();
    if (!part || part === ".") continue;
    if (part === "..") {
      if (directory === root) throw new Error(`Launcher result path escapes the attempt directory: ${path}.`);
      directory = dirname(directory);
      accessSync(directory, constants.X_OK);
      continue;
    }

    const next = join(directory, part);
    const entry = lstatSync(next, { throwIfNoEntry: false });
    if (!entry) throw new Error(`Launcher result path has a missing component: ${next}.`);
    if (entry.isSymbolicLink()) {
      const target = readlinkSync(next);
      if (isAbsolute(target)) throw new Error(`Absolute symlink in launcher result path: ${path}.`);
      if (++symlinkCount > 40) throw new Error(`Too many symlink traversals in launcher result path: ${path}.`);
      pending.push(...target.split("/").reverse());
      continue;
    }
    if (!entry.isDirectory()) {
      throw new Error(`Launcher result path traverses a non-directory: ${next}.`);
    }
    accessSync(next, constants.X_OK);
    directory = next;
  }
  if (directory === root) throw new Error(`Launcher result path must name a directory below the attempt: ${path}.`);
  return directory;
}

export async function launchTask(
  launcher: Executable, directory: string, attemptId: string, task: string,
  assets: readonly { path: string; mode: number; bytes: Buffer }[], startingSource: string | null,
  dispatch: () => { controllerMs: number; seconds?: number; deadline: number },
): Promise<TaskResult> {
  const request: TaskRequest = {
    version: 1, attemptId, requirements: "input/task.md", assets: "input/assets/", startingFiles: "input/source/",
  };
  mkdirSync(join(directory, "input"), { mode: 0o700 });
  const assetDirectory = join(directory, request.assets);
  mkdirSync(assetDirectory, { mode: 0o700 });
  for (const asset of assets) {
    const components = asset.path.split("/");
    const file = components.pop()!;
    const parent = join(assetDirectory, ...components);
    mkdirSync(parent, { recursive: true, mode: 0o700 });
    writeFileSync(join(parent, file), asset.bytes, { flag: "wx", mode: asset.mode });
  }
  const source = join(directory, request.startingFiles);
  if (startingSource === null) mkdirSync(source, { mode: 0o700 });
  else copySource(startingSource, source);
  writeFileSync(join(directory, request.requirements), task, { flag: "wx", mode: 0o600 });
  writeJson(join(directory, "request.json"), request);
  verifyExecutable(launcher, "Launcher");
  const { controllerMs, seconds, deadline } = dispatch();
  const timeoutMs = allowedMs(deadline, controllerMs);
  const observation = await runLauncher(launcher.path, directory, timeoutMs, seconds);
  if (observation.kind === "deadline") throw new LauncherDeadlineError(timeoutMs, observation);
  verifyExecutable(launcher, "Launcher");
  const { exit } = observation;
  if ("error" in exit) throw new Error(`Launcher process could not complete: ${exit.error.message}`);
  if (exit.status === null) throw new Error(`Launcher process stopped: ${exit.signal ?? "no exit status"}.`);
  const result = decodeTaskResult(readJson(join(directory, "result.json")), attemptId);
  if (exit.status !== 0 && result.status === "completed") {
    throw new Error(`Launcher exited ${exit.status} despite reporting completion.`);
  }
  const evidence = containedDirectory(directory, result.evidence);
  if (result.status === "completed") {
    return { ...result, evidence, snapshot: containedDirectory(directory, result.snapshot) };
  }
  const snapshot = result.snapshot === null ? null : containedDirectory(directory, result.snapshot);
  return { ...result, evidence, snapshot };
}

export function rejectDeclaredAssets(source: string, assetPaths: readonly string[]): void {
  for (const path of assetPaths) {
    try {
      lstatSync(join(source, path));
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT" || code === "ENOTDIR") continue;
      throw error;
    }
    throw new Error(`Launcher returned a declared asset as authored source: ${path}.`);
  }
}

export function stageSubmission(
  directory: string, target: Target, snapshotDirectory: string, assetPaths: readonly string[],
): string {
  const submission: Submission = { version: 1, ...target, snapshot: "source/" };
  const source = join(directory, submission.snapshot);
  copySource(snapshotDirectory, source);
  rejectDeclaredAssets(source, assetPaths);
  writeJson(join(directory, "submission.json"), submission);
  return source;
}

export function evaluateFixture(executable: Executable, directory: string, target: Target, source: string): void {
  const before = sourceDigest(source);
  const exit = invoke(executable, directory, "Controlled evaluator");
  if (exit !== 0) throw new Error(`Controlled evaluator exited ${exit}.`);
  if (before !== sourceDigest(source)) throw new Error("Controlled evaluator changed the staged source.");
  if (!isCompletedFixtureEvaluation(readJson(join(directory, "evaluation.json")), target)) {
    throw new Error("No complete matching controlled evaluation was returned.");
  }
}
