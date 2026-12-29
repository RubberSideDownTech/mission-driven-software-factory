import { execFileSync, spawnSync } from "node:child_process";
import {
  accessSync, chmodSync, closeSync, constants, copyFileSync, lstatSync,
  mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync,
  renameSync, rmSync, statSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, join } from "node:path";
import { reconcileInventory } from "../../scb-analysis/inventory.ts";
import { evaluatorRevision } from "../../scb-analysis/pins.ts";
import { asObject } from "../../scb-analysis/reconstruction.ts";
import { qualityMetrics, scorer as qualityScorer } from "../../scb-analysis/quality.ts";
import { directoryLocation, isWithin } from "../../scb-analysis/paths.ts";
import { catalogRevision } from "./problems.ts";
import type { WorkRequest } from "./request.ts";
import { prepareGuardedUv } from "./guarded-uv.ts";

export { evaluatorRevision };
const { version: scorerVersion, options: scoreOptions } = qualityScorer;
type Request = Extract<WorkRequest, { command: "evaluate" }>;

class InvalidInput extends Error {}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function overlaps(a: string, b: string): boolean {
  return isWithin(a, b) || isWithin(b, a);
}

function exists(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

function requireEmptyOutput(path: string): void {
  if (exists(path) && (!lstatSync(path).isDirectory() || readdirSync(path).length !== 0)) {
    throw new InvalidInput(`--output must be new or empty: ${path}`);
  }
}

function requestPaths(request: Request) {
  let source: string;
  try {
    source = directoryLocation(request.source);
    if (!statSync(source).isDirectory()) throw new Error("not a directory");
    accessSync(source, constants.R_OK | constants.X_OK);
  } catch (error) {
    throw new InvalidInput(`Unreadable --source ${request.source}: ${message(error)}`);
  }
  let output: string;
  try {
    output = directoryLocation(request.output, { allowMissing: true });
    requireEmptyOutput(output);
  } catch (error) {
    throw new InvalidInput(`Invalid --output ${request.output}: ${message(error)}`);
  }
  if (overlaps(source, output)) throw new InvalidInput("--output must not overlap --source");
  return { source, output };
}

function copyTree(from: string, to: string): void {
  const directoryMode = lstatSync(from).mode & 0o777;
  mkdirSync(to, { mode: 0o700 });
  for (const entry of readdirSync(from)) {
    const input = join(from, entry);
    const target = join(to, entry);
    const stat = lstatSync(input);
    if (stat.isDirectory()) {
      copyTree(input, target);
    } else if (stat.isFile()) {
      copyFileSync(input, target, constants.COPYFILE_EXCL);
      chmodSync(target, stat.mode & 0o777);
    } else {
      throw new Error(`Cannot snapshot a link or special file: ${input}`);
    }
  }
  chmodSync(to, directoryMode);
}

function configuredPath(name: string): string {
  const path = process.env[name];
  if (!path) throw new Error(`Set ${name} to the provisioned offline checkout`);
  return realpathSync(path);
}

type ProcessContext = { cwd: string; env: NodeJS.ProcessEnv };

function query(file: string, args: string[], context: ProcessContext): string {
  return execFileSync(file, args, { ...context, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function pinnedCheckout(root: string, revision: string, context: ProcessContext) {
  const git = (...args: string[]) =>
    query("git", ["-C", root, "-c", `safe.directory=${root}`, "-c", "core.fsmonitor=false", ...args], context);
  if (git("rev-parse", "--show-toplevel").trim() !== root ||
      git("rev-parse", "HEAD").trim() !== revision) {
    throw new Error(`${root} must be the checkout root at ${revision}`);
  }
  try {
    git("diff", "--quiet", "--no-ext-diff", "--no-textconv", "HEAD", "--");
  } catch {
    throw new Error(`Could not verify that tracked files at ${root} match ${revision}`);
  }
  return git;
}

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function runLogged(
  file: string, args: string[], context: ProcessContext, stdout: string, stderr: string,
) {
  const out = openSync(stdout, "wx");
  try {
    const err = openSync(stderr, "wx");
    try {
      return spawnSync(file, args, { ...context, stdio: ["ignore", out, err] });
    } finally {
      closeSync(err);
    }
  } finally {
    closeSync(out);
  }
}

const evaluationPrefix = "scb-evaluate-";

function regularFile(path: string) {
  return exists(path) && lstatSync(path).isFile();
}

function nativeReports(nativeOutput: string) {
  if (!exists(nativeOutput) || !lstatSync(nativeOutput).isDirectory()) return [];
  const files = [join(nativeOutput, "evaluation.json")];
  const reports = join(nativeOutput, "evaluation");
  if (exists(reports) && lstatSync(reports).isDirectory()) files.push(join(reports, "report.json"));
  return files.filter(regularFile);
}

export function retainInterruptedEvaluation(workerRoot: string) {
  const output = join(workerRoot, "grade");
  if (!exists(output) || !lstatSync(output).isDirectory()) return;
  const pending = readdirSync(workerRoot, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith(evaluationPrefix));
  if (pending.length !== 1) return;
  const work = join(workerRoot, pending[0].name);
  const audit = join(work, "uv-guard.jsonl");
  if (regularFile(audit)) renameSync(audit, join(output, "uv-guard.jsonl"));
  const diagnostics = join(output, "diagnostics");
  if (!exists(diagnostics)) mkdirSync(diagnostics, { mode: 0o700 });
  if (!lstatSync(diagnostics).isDirectory()) return;
  for (const report of nativeReports(join(work, "eval"))) {
    const name = basename(report);
    renameSync(report, join(diagnostics, name));
    const interruptedCopy = join(output, name);
    if (regularFile(interruptedCopy)) unlinkSync(interruptedCopy);
  }
}

export function retainEvaluation(nativeOutput: string, output: string, guard: { audit: string; verify(): void }) {
  let destination = output;
  try {
    guard.verify();
  } catch (error) {
    destination = join(output, "diagnostics");
    mkdirSync(destination, { mode: 0o700 });
    writeFileSync(join(destination, "rejection.txt"), message(error) + "\n", { flag: "wx" });
    throw error;
  } finally {
    if (regularFile(guard.audit)) copyFileSync(guard.audit, join(output, "uv-guard.jsonl"), constants.COPYFILE_EXCL);
    for (const report of nativeReports(nativeOutput)) {
      copyFileSync(report, join(destination, basename(report)), constants.COPYFILE_EXCL);
    }
  }
}

export function validateVerdict(path: string, reportPath: string, request: Request): void {
  const verdict = asObject(JSON.parse(readFileSync(path, "utf8")));
  const report = asObject(JSON.parse(readFileSync(reportPath, "utf8")));
  reconcileInventory(verdict, report, { problem: request.problem, checkpoint: `checkpoint_${request.checkpoint}` });
}

function grade(request: Request, source: string, output: string, work: string, claimed: () => void) {
  const scb = configuredPath("SCB_ROOT");
  const catalog = configuredPath("SCBENCH_PROBLEMS_PATH");
  const scoreVenv = realpathSync(process.env.SCB_CHECK_VENV ?? join(scb, ".venv"));
  const uvCache = process.env.UV_CACHE_DIR ? realpathSync(process.env.UV_CACHE_DIR) : undefined;
  for (const root of [scb, catalog, scoreVenv, ...(uvCache ? [uvCache] : [])]) {
    if (overlaps(root, output)) throw new InvalidInput("--output overlaps the offline runtime");
  }
  if (uvCache && overlaps(uvCache, source)) throw new InvalidInput("--source overlaps the uv cache");

  const home = join(work, "home");
  mkdirSync(home);
  const env = {
    HOME: home,
    PATH: process.env.PATH ?? "/usr/bin:/bin",
    TMPDIR: work,
    SCBENCH_PROBLEMS_PATH: catalog,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_OPTIONAL_LOCKS: "0",
    UV_OFFLINE: "1",
    UV_PYTHON_DOWNLOADS: "never",
    PIP_NO_INDEX: "1",
    ...(uvCache ? { UV_CACHE_DIR: uvCache } : {}),
  };
  const context = { cwd: work, env };
  const catalogGit = pinnedCheckout(catalog, catalogRevision, context);
  const statement = `${request.problem}/checkpoint_${request.checkpoint}.md`;
  catalogGit("ls-files", "--error-unmatch", "--", statement);
  if (!lstatSync(join(catalog, statement)).isFile()) {
    throw new Error(`Missing pinned checkpoint statement: ${statement}`);
  }
  pinnedCheckout(scb, evaluatorRevision, context);
  if (!Bun.which("uvx")) throw new Error("The offline grader requires uvx on PATH");
  const evaluator = join(scb, ".venv/bin/slop-code");
  const scorer = join(scoreVenv, "bin/scb-check");
  accessSync(evaluator, constants.X_OK);
  accessSync(scorer, constants.X_OK);
  const installedVersion = query(join(scoreVenv, "bin/python"), ["-I", "-c",
    'from importlib.metadata import version; print(version("scb-check"))',
  ], context).trim();
  if (installedVersion !== scorerVersion) {
    throw new Error(`Expected scb-check ${scorerVersion}, found ${installedVersion}`);
  }

  const snapshot = join(work, "snapshot");
  const graderInput = join(work, "grader-source");
  const scorerInput = join(work, "scorer-source");
  copyTree(source, snapshot);
  copyTree(snapshot, graderInput);
  copyTree(snapshot, scorerInput);
  const guardedUv = prepareGuardedUv(work, snapshot, uvCache);
  requireEmptyOutput(output);
  mkdirSync(output, { recursive: true, mode: 0o700 });
  claimed();
  copyTree(snapshot, join(output, "source"));
  writeFileSync(join(output, "submission.json"), JSON.stringify({
    version: 1, catalogRevision, problem: request.problem,
    checkpoint: `checkpoint_${request.checkpoint}`, snapshot: "source/",
  }, null, 2) + "\n", { flag: "wx" });
  writeFileSync(join(output, "tools.json"), JSON.stringify({
    evaluatorRevision, environment: "configs/environments/local-py.yaml",
    scorer: { tool: "scb-check", version: scorerVersion, options: scoreOptions, scope: "source/" },
  }, null, 2) + "\n", { flag: "wx" });

  const nativeOutput = join(work, "eval");
  const evaluation = runLogged(evaluator, [
    "eval-snapshot", graderInput, "-o", nativeOutput, "-p", request.problem,
    "-c", String(request.checkpoint), "-e", "configs/environments/local-py.yaml",
  ], { cwd: scb, env: { ...env, PATH: guardedUv.path, BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0" } },
  join(output, "evaluation.stdout.log"), join(output, "evaluation.stderr.log"));
  retainEvaluation(nativeOutput, output, guardedUv);
  if (evaluation.error) throw evaluation.error;
  if (evaluation.status !== 0) throw new Error(`SCB evaluator stopped (${evaluation.signal ?? evaluation.status})`);
  validateVerdict(join(output, "evaluation.json"), join(output, "report.json"), request);

  const quality = join(output, "quality.json");
  const diagnostics = join(output, "quality.stderr.log");
  const scorerBin = dirname(scorer);
  for (const tool of ["sg", "ast-grep"]) accessSync(join(scorerBin, tool), constants.X_OK);
  const scoring = runLogged(scorer, [...scoreOptions, scorerInput], {
    cwd: work, env: { ...env, PATH: scorerBin + delimiter + env.PATH },
  }, quality, diagnostics);
  if (scoring.error) throw scoring.error;
  if (scoring.status !== 0) throw new Error(`SCB quality scorer stopped (${scoring.signal ?? scoring.status})`);
  const report = object(JSON.parse(readFileSync(quality, "utf8"))) ?? null;
  const metrics = qualityMetrics(report, readFileSync(diagnostics, "utf8"));
  if (metrics.unavailable) throw new Error(metrics.unavailable);
}

export function requireOfflineGrader(): void {
  if (process.env.SCB_OFFLINE_GRADER !== "1" || typeof process.getuid !== "function" || process.getuid() === 0) {
    throw new Error("Requires a pre-isolated offline non-root grader (see scb evaluate --help)");
  }
}

export function evaluate(request: Request, isolated?: (request: Request) => void): { code: 0 | 1 | 2; text: string } {
  const target = `${request.problem}/checkpoint_${request.checkpoint}`;
  let work: string | undefined;
  let retained: string | undefined;
  try {
    const { source, output } = requestPaths(request);
    if (isolated) {
      isolated({ ...request, source, output });
      return { code: 0, text: `Evaluation completed for ${target}. Evidence: ${output}` };
    }
    requireOfflineGrader();
    const tempRoot = realpathSync(tmpdir());
    if (isWithin(source, tempRoot) || isWithin(output, tempRoot)) {
      throw new InvalidInput("The grader TMPDIR must be outside --source and --output");
    }
    work = mkdtempSync(join(tempRoot, evaluationPrefix));
    grade(request, source, output, work, () => { retained = output; });
    return { code: 0, text: `Evaluation completed for ${target}. Evidence: ${output}` };
  } catch (error) {
    const code = error instanceof InvalidInput ? 2 : 1;
    const detail = retained ? ` Evidence: ${retained}` : "";
    return { code, text: `${target}: ${message(error)}.${detail}` };
  } finally {
    if (work) rmSync(work, { recursive: true, force: true });
  }
}
