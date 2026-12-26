import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type RunMode = "fixture" | "pinned" | "isolated";

export const fixtureDeadlineMs = 15_000;
export const launcherDisposalCeilingMs = 120_000;

export function launcherDeadlineMs(mode: RunMode): number {
  return mode === "fixture" ? fixtureDeadlineMs : 600_000;
}

type LauncherExit =
  | { status: number | null; signal: NodeJS.Signals | null }
  | { error: Error };

type DirectLauncher = {
  pid: number | undefined;
  exited: Promise<LauncherExit>;
  kill: () => void;
  unref: () => void;
};

export type LauncherDeadline = {
  kind: "deadline";
  pid: number | null;
  directCleanup: "reaped" | "unconfirmed";
};

type LauncherObservation = LauncherDeadline | { kind: "exit"; exit: LauncherExit };

async function waitWithin<T>(event: Promise<T>, milliseconds: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const elapsed = new Promise<undefined>((resolve) => {
      timer = setTimeout(resolve, milliseconds, undefined);
    });
    return await Promise.race([event, elapsed]);
  } finally {
    clearTimeout(timer);
  }
}

export async function superviseLauncher(
  launcher: DirectLauncher, timeoutMs: number, wait: typeof waitWithin = waitWithin,
): Promise<LauncherObservation> {
  const exit = await wait(launcher.exited, timeoutMs);
  if (exit !== undefined) return { kind: "exit", exit };

  try {
    launcher.kill();
  } catch {
  }
  const stopped = await wait(launcher.exited, launcherDisposalCeilingMs);
  launcher.unref();
  return {
    kind: "deadline",
    pid: launcher.pid ?? null,
    directCleanup: stopped !== undefined && "status" in stopped ? "reaped" : "unconfirmed",
  };
}

export function launcherEnvironment(scratch: string, executionSeconds?: number) {
  return {
    ...(executionSeconds === undefined ? {} : { PLAIN_DOER_EXECUTION_SECONDS: String(executionSeconds) }),
    HOME: scratch, TMPDIR: scratch, PATH: process.env.PATH ?? "/usr/bin:/bin",
    ...(process.env.SCB_FABRO_DISPOSE === "1" ? { SCB_FABRO_DISPOSE: "1" } : {}),
  };
}

export async function runLauncher(file: string, directory: string, timeoutMs: number, executionSeconds?: number): Promise<LauncherObservation> {
  const scratch = mkdtempSync(join(tmpdir(), "scb-launch-"));
  const child = spawn(file, [directory], {
    cwd: directory,
    env: launcherEnvironment(scratch, executionSeconds),
    stdio: "ignore",
  });
  const exited = new Promise<LauncherExit>((resolve) => {
    child.once("exit", (status, signal) => resolve({ status, signal }));
    child.on("error", (error) => {
      if (child.pid === undefined) resolve({ error });
    });
  });
  const observation = await superviseLauncher({
    pid: child.pid,
    exited,
    kill: () => { child.kill("SIGKILL"); },
    unref: () => { child.unref(); },
  }, timeoutMs);
  if (observation.kind === "exit" || observation.directCleanup === "reaped") {
    rmSync(scratch, { recursive: true, force: true });
  }
  return observation;
}
