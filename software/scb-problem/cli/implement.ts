import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  accessSync, chmodSync, closeSync, constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, openSync,
  readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, isAbsolute, join, resolve } from "node:path";
import { inputDigest, realArtifact, verifyAttemptEvidence, type StagedInputs } from "./implementation-evidence.ts";
import { parseLineResult, within } from "./implementation-result.ts";
import { catalogRevision, readImplementationTask } from "./problems.ts";
import type { WorkRequest } from "./request.ts";
import { resolveSourceLink } from "./source-links.ts";

type Request = Extract<WorkRequest, { command: "implement" }>;
type Reply = { code: 0 | 1 | 2; text: string };
type LauncherExit =
  | { kind: "returned"; code: number }
  | { kind: "not-started"; reason: string }
  | { kind: "signaled"; reason: string }
  | { kind: "deadline"; reason: string; exitUnconfirmed?: true };
type FailureKind = "launcher" | "missing-result" | "malformed-result" | "mismatched-result"
  | "unusable-snapshot" | "invalid-evidence" | "retention";
type ControllerFailure = { kind: FailureKind; reason: string };
type ResultObservation = { kind: "rejected"; failure: ControllerFailure }
  | Extract<ReturnType<typeof parseLineResult>, { kind: "reported" }>;

const reject = (kind: FailureKind, reason: string): ResultObservation =>
  ({ kind: "rejected", failure: { kind, reason } });

const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);
const isMissing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === "ENOENT";
const isInaccessible = (error: unknown) => {
  const code = (error as NodeJS.ErrnoException)?.code;
  return code === "EACCES" || code === "EPERM";
};
const directory = (path: string) => mkdirSync(path, { mode: 0o700 });
const json = (path: string, value: unknown) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx", mode: 0o600 });

function canonicalDestination(path: string): string {
  try {
    lstatSync(path);
  } catch (error) {
    if (!isMissing(error) || path === dirname(path)) throw error;
    return resolve(canonicalDestination(dirname(path)), path.slice(dirname(path).length).replace(/^\//, ""));
  }
  if (!lstatSync(realpathSync(path)).isDirectory()) throw new Error("Expected a directory.");
  return realpathSync(path);
}

function validateDestination(source: string, output: string): string {
  const path = canonicalDestination(resolve(output));
  if (path === source || path.startsWith(source === "/" ? "/" : `${source}/`)) {
    throw new Error("Output would modify the supplied source.");
  }
  try {
    if (readdirSync(path).length > 0) throw new Error("Output directory is not empty.");
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
  return path;
}

function copyTree(from: string, to: string, omit?: string[], linkRoots: readonly string[] = [""]): void {
  const links: string[] = [];
  copyTreeEntries(from, to, links, omit);
  for (const path of links) {
    const sourceLink = join(from, path);
    let text: string;
    try {
      const tree = linkRoots.find((root) => root === "" || (path !== root && within(path, root)));
      if (tree === undefined) throw new Error("Links are only retained inside a source tree.");
      resolveSourceLink(join(from, tree), sourceLink, join(to, tree));
      text = readlinkSync(sourceLink);
    } catch (error) {
      if (!omit) throw new Error(`Cannot copy unsafe source link ${JSON.stringify(path)}: ${errorText(error)}`);
      omit.push(path);
      continue;
    }
    symlinkSync(text, join(to, path));
  }
}

function copyTreeEntries(from: string, to: string, links: string[], omit?: string[], prefix = ""): void {
  if (!lstatSync(from).isDirectory()) throw new Error(`Not a regular directory: ${from}`);
  directory(to);
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    const dst = join(to, name);
    const relative = prefix + name;
    let stat;
    try {
      stat = lstatSync(src);
      if (omit && stat.isDirectory()) accessSync(src, constants.R_OK | constants.X_OK);
      if (omit && stat.isFile() && stat.nlink === 1) accessSync(src, constants.R_OK);
    } catch (error) {
      if (!omit || !isInaccessible(error)) throw error;
      omit.push(relative);
      continue;
    }
    if (stat.isDirectory()) {
      copyTreeEntries(src, dst, links, omit, `${relative}/`);
    } else if (stat.isSymbolicLink()) {
      links.push(relative);
    } else if (stat.isFile() && (!omit || stat.nlink === 1)) {
      copyFileSync(src, dst);
      chmodSync(dst, 0o600 | (stat.mode & 0o111));
    } else if (omit) {
      omit.push(relative);
    } else {
      throw new Error(`Cannot copy unsafe source entry ${JSON.stringify(relative)}.`);
    }
  }
}

function removeScratch(work: string): void {
  const remove = () => rmSync(work, { recursive: true, force: true });
  try {
    remove();
  } catch (error) {
    if (!isInaccessible(error) && (error as NodeJS.ErrnoException)?.code !== "ENOTEMPTY") throw error;
    const makeRemovable = (path: string): void => {
      if (!lstatSync(path, { throwIfNoEntry: false })?.isDirectory()) return;
      chmodSync(path, 0o700);
      for (const name of readdirSync(path)) makeRemovable(join(path, name));
    };
    makeRemovable(work);
    remove();
  }
}

function verifySnapshot(root: string, path: string, omitted: readonly string[]): void {
  realArtifact(root, path, "directory");
  if (omitted.some((entry) => within(entry, path))) throw new Error("Rejected unsafe snapshot entries.");
}

function deadline(): number {
  const configured = process.env.SCB_IMPLEMENT_TIMEOUT_MS;
  if (configured === undefined) return 300_000;
  const ms = Number(configured);
  if (!/^[1-9]\d*$/.test(configured) || !Number.isInteger(ms) || ms > 3_600_000) {
    throw new Error("SCB_IMPLEMENT_TIMEOUT_MS must be an integer from 1 to 3600000.");
  }
  return ms;
}

function runLauncher(
  executable: string, attempt: string, home: string, scratch: string, output: string, timeoutMs: number,
): Promise<LauncherExit> {
  const stdout = openSync(join(output, "launcher.stdout"), "wx", 0o600);
  try {
    const stderr = openSync(join(output, "launcher.stderr"), "wx", 0o600);
    try {
      const child = spawn(executable, [attempt], {
        cwd: attempt,
        detached: false,
        stdio: ["ignore", stdout, stderr],
        env: {
          HOME: home, TMPDIR: scratch,
          PATH: (process.env.PATH ?? "/usr/bin:/bin").split(delimiter).filter(isAbsolute).join(delimiter) ||
            "/usr/bin:/bin",
        },
      });
      return new Promise((done) => {
        let deadlineFailure: string | null = null;
        let shutdownTimer: ReturnType<typeof setTimeout> | undefined;
        const finish = (exit: LauncherExit) => {
          clearTimeout(timer);
          clearTimeout(shutdownTimer);
          done(exit);
        };
        const timer = setTimeout(() => {
          deadlineFailure = `Controller deadline (${timeoutMs} ms) reached.`;
          try {
            if (!child.kill("SIGKILL")) deadlineFailure += " Launcher kill signal was not delivered.";
          } catch (error) {
            deadlineFailure += ` Cannot signal launcher: ${errorText(error)}.`;
          }
          shutdownTimer = setTimeout(() => {
            child.unref();
            finish({
              kind: "deadline",
              reason: `${deadlineFailure} Launcher exit unconfirmed; attempt collection and scratch cleanup deferred to the outer environment.`,
              exitUnconfirmed: true,
            });
          }, 1000);
        }, timeoutMs);
        child.on("error", (error) => {
          if (deadlineFailure !== null) {
            deadlineFailure += ` Launcher process error: ${errorText(error)}.`;
          } else {
            finish({ kind: "not-started", reason: `Cannot start launcher: ${errorText(error)}` });
          }
        });
        child.once("exit", (code, signal) => {
          if (deadlineFailure !== null) {
            finish({ kind: "deadline", reason: deadlineFailure });
          } else if (code === null) {
            finish({ kind: "signaled", reason: `Launcher stopped by ${signal}.` });
          } else {
            finish({ kind: "returned", code });
          }
        });
      });
    } finally {
      closeSync(stderr);
    }
  } finally {
    closeSync(stdout);
  }
}

function inspectResult(attempt: string, id: string, exitCode: number | null): ResultObservation {
  let message: string;
  try {
    const path = realArtifact(attempt, "result.json", "file");
    if (lstatSync(path).size > 65536) throw new Error("Malformed result: result.json is too large.");
    message = readFileSync(path, "utf8");
  } catch (error) {
    if (isMissing(error)) {
      const status = exitCode === null ? "" : ` (launcher exit ${exitCode})`;
      return reject("missing-result", `Missing result.json${status}.`);
    }
    return reject("malformed-result", `Malformed result.json: ${errorText(error)}`);
  }
  try {
    const parsed = parseLineResult(JSON.parse(message), id);
    if (parsed.kind === "mismatched") return reject("mismatched-result", parsed.reason);
    return parsed;
  } catch (error) {
    return reject("malformed-result", `Malformed result.json: ${errorText(error)}`);
  }
}

export async function implementCheckpoint(request: Request, executable: string): Promise<Reply> {
  const source = realpathSync(request.source);
  let output: string;
  try {
    output = validateDestination(source, request.output);
  } catch (error) {
    return { code: 2, text: `scb implement: Invalid --output ${JSON.stringify(request.output)}: ${errorText(error)}` };
  }
  const timeoutMs = deadline();
  const task = readImplementationTask(process.env.SCBENCH_PROBLEMS_PATH, request.problem, request.checkpoint);
  const id = randomUUID();
  const work = mkdtempSync(join(tmpdir(), "scb-implement-"));
  const attempt = join(work, id);
  const stage = `implementation of ${request.problem}/checkpoint_${request.checkpoint}`;
  const attemptPath = `attempts/${id}`;
  const retained = join(output, attemptPath);
  let exitUnconfirmed = false;
  try {
    const home = join(work, "home");
    const scratch = join(work, "tmp");
    for (const path of [home, scratch, attempt, join(attempt, "input"), join(attempt, "input/assets")]) {
      directory(path);
    }
    copyTree(source, join(attempt, "input/source"));
    writeFileSync(join(attempt, "input/task.md"), task.statement, { mode: 0o600 });
    for (const asset of task.assets) {
      const destination = join(attempt, "input/assets", asset.path);
      mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
      writeFileSync(destination, asset.bytes, { flag: "wx", mode: asset.executable ? 0o700 : 0o600 });
    }
    json(join(attempt, "request.json"), {
      version: 1, attemptId: id, requirements: "input/task.md",
      assets: "input/assets/", startingFiles: "input/source/",
    });

    const inputs: StagedInputs = {
      requirements: inputDigest(join(attempt, "input/task.md")),
      assets: inputDigest(join(attempt, "input/assets")),
      startingFiles: inputDigest(join(attempt, "input/source")),
      emptyStart: readdirSync(join(attempt, "input/source")).length === 0,
    };
    mkdirSync(output, { recursive: true, mode: 0o700 });
    if (readdirSync(output).length !== 0) throw new Error("Output is no longer empty.");
    directory(join(output, "attempts"));
    const omitted: string[] = [];
    const failures: ControllerFailure[] = [];
    const observe = async (): Promise<ResultObservation> => {
      try {
        const exit = await runLauncher(executable, attempt, home, scratch, output, timeoutMs);
        if (exit.kind === "not-started") return reject("launcher", exit.reason);
        if (exit.kind === "deadline" && exit.exitUnconfirmed) {
          exitUnconfirmed = true;
          return reject("launcher", exit.reason);
        }
        const report = inspectResult(attempt, id, exit.kind === "returned" ? exit.code : null);
        const processFailure = exit.kind !== "returned" ? exit.reason
          : exit.code !== 0 && report.kind === "reported" && report.result.status === "completed"
            ? `Launcher exit ${exit.code} contradicts its completed result.`
            : null;
        if (processFailure !== null) {
          if (report.kind === "rejected") {
            return reject("launcher", `${processFailure} ${report.failure.reason}`);
          }
          failures.push({ kind: "launcher", reason: processFailure });
        }
        return report;
      } catch (error) {
        return reject("launcher", errorText(error));
      }
    };
    const observation = await observe();
    if (observation.kind === "rejected") failures.push(observation.failure);
    const result = observation.kind === "reported" ? observation.result : null;
    let snapshot: string | null = null;
    let evidencePath: string | null = null;
    try {
      if (!exitUnconfirmed) {
        const linkRoots = result?.snapshot == null ? ["input/source"] : ["input/source", result.snapshot];
        copyTree(attempt, retained, omitted, linkRoots);
      }
      if (result?.snapshot != null) {
        try {
          verifySnapshot(retained, result.snapshot, omitted);
          snapshot = result.snapshot;
        } catch (error) {
          failures.push({ kind: "unusable-snapshot", reason: `Unusable snapshot: ${errorText(error)}` });
        }
      }
      if (result) {
        try {
          verifyAttemptEvidence(retained, id, result, inputs, omitted, snapshot);
          evidencePath = result.evidence;
        } catch (error) {
          failures.push({ kind: "invalid-evidence", reason: `Invalid attempt evidence: ${errorText(error)}` });
        }
      }
      if (result?.status === "completed" && snapshot !== null && failures.length === 0) {
        const pending = mkdtempSync(join(output, ".source-"));
        try {
          copyTree(join(retained, snapshot), join(pending, "tree"));
          renameSync(join(pending, "tree"), join(output, "source"));
        } finally {
          rmSync(pending, { recursive: true, force: true });
        }
      }
    } catch (error) {
      failures.push({ kind: "retention", reason: `Cannot retain implementation files: ${errorText(error)}` });
    }
    const controllerFailure = failures.length ? failures.map(({ reason }) => reason).join("; ") : null;
    json(join(output, "implementation.json"), {
      version: 1, catalogRevision, problem: request.problem, checkpoint: `checkpoint_${request.checkpoint}`,
      line: request.line, attemptId: id, attempt: exitUnconfirmed ? null : attemptPath, timeoutMs,
      lineOutcome: result?.status ?? null, lineReason: result?.reason ?? null, controllerFailure,
      controllerFailures: failures,
      evidence: evidencePath === null ? null : `${attemptPath}/${evidencePath}`,
      snapshot: snapshot === null ? null : `${attemptPath}/${snapshot}`, omitted,
    });

    const evidence = exitUnconfirmed
      ? `Retained output: ${output} (implementation.json; launcher.stdout and launcher.stderr; no collected attempt tree).`
      : `Retained output: ${output} (implementation.json; attempt files at ${attemptPath}/).`;
    if (controllerFailure !== null) {
      const reportedStop = result && result.status !== "completed" ? `line ${result.status}: ${result.reason}; ` : "";
      return { code: 1, text: `scb implement: ${stage}: ${reportedStop}${controllerFailure} ${evidence}` };
    }
    if (result?.status !== "completed") {
      const recovery = result?.snapshot ? "Recovered snapshot is not a completed implementation." : "No snapshot recovered.";
      return { code: 1, text: `scb implement: ${stage}: line ${result?.status}: ${result?.reason} ${recovery} ${evidence}` };
    }
    return { code: 0, text: `scb implement: completed ${stage}. Source: ${join(output, "source")}. ${evidence}` };
  } finally {
    if (!exitUnconfirmed) removeScratch(work);
  }
}
