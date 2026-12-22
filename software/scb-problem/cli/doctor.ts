import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gradeIsolated, recordFabroRelease } from "./isolated-grade.ts";
import { launcherEnvironment } from "./launcher-limits.ts";
import { assemblyLineDirectory, executableLauncher, readAssemblyLine } from "./preflight.ts";
import { readRunPlan } from "./problems.ts";
import { parseWorkRequest } from "./request.ts";
import { isolatedGrader } from "./run.ts";
import { sourceDigest } from "./source-tree.ts";

class ProbeFailure extends Error {}

function temporaryProbe(probe: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "scb-doctor-"));
  try {
    probe(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function probeTarget() {
  const parsed = parseWorkRequest("run", ["--problem", "cfgpipe", "--assembly-line", "plain-doer", "--output", "."]);
  if (!parsed.ok || parsed.request.command !== "run") throw new Error("Invalid probe target");
  return parsed.request;
}

function catalog() {
  const plan = readRunPlan(process.env.SCBENCH_PROBLEMS_PATH, probeTarget().problem);
  if (!plan.ok || plan.checkpoints.length !== 6) throw new Error("Expected six pinned checkpoints");
  for (const checkpoint of plan.checkpoints) plan.statement(checkpoint);
}

function launcher(root: string) {
  const line = readAssemblyLine(probeTarget().line);
  if (line.status !== "compatible" || line.launcher !== "plain-doer/launch") throw new ProbeFailure("Missing plain-doer");
  executableLauncher(line.launcher);
  const env = { ...launcherEnvironment(root), FABRO_NO_UPGRADE_CHECK: "true" };
  for (const tool of ["bun", "git", "find", "stat", "install", "cp", "tar"]) {
    if (!Bun.which(tool, { PATH: env.PATH })) throw new ProbeFailure("Missing " + tool);
  }
  function fabro(...args: string[]) {
    const result = spawnSync("fabro", [...args, "--json"], {
      cwd: root, env, timeout: 15000, killSignal: "SIGKILL", encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    });
    if (result.status !== 0) throw new ProbeFailure("Fabro " + args[0] + " failed");
    return JSON.parse(result.stdout);
  }
  const version = fabro("version");
  for (const build of [version.client, version.server]) {
    if (build?.git_sha !== "526d61b" || build.version !== "0.423.0-nightly.0") throw new ProbeFailure("Wrong or unreachable Fabro build");
  }
  const workflow = join(assemblyLineDirectory, "plain-doer/workflow.toml");
  if (fabro("preflight", workflow).ok !== true) throw new ProbeFailure("Fabro preflight failed");
}

function grade(root: string) {
  if (process.env.SCB_RUN_MODE !== "isolated") throw new ProbeFailure("Expected isolated mode");
  const executable = isolatedGrader();
  const source = join(root, "source");
  const output = join(root, "grader");
  mkdirSync(source);
  const marker = randomUUID();
  writeFileSync(join(source, "cfgpipe.py"), `import json
print("${marker}")
def roundtrip(value):
    return json.loads(json.dumps(value))
`);
  const digest = sourceDigest(source);
  const parsed = parseWorkRequest("evaluate", [
    "--problem", "cfgpipe", "--checkpoint", "1", "--source", source, "--output", output,
  ]);
  if (!parsed.ok || parsed.request.command !== "evaluate") throw new Error("Invalid probe target");
  gradeIsolated(executable, parsed.request, root);
  if (process.env.SCB_FABRO_DISPOSE === "1") recordFabroRelease(output, new Set(), "grader");
  const read = (file: string) => JSON.parse(readFileSync(join(output, file), "utf8"));
  const verdict = read("evaluation.json");
  const report = read("report.json");
  const quality = read("quality.json");
  if (quality.ast_grep_flagged_loc !== 1) throw new ProbeFailure("Expected one AST-Grep probe finding");
  if (sourceDigest(join(output, "source")) !== digest || verdict.pytest_exit_code !== 1 ||
      verdict.pytest_collected !== 37 || report.summary?.failed !== 37 ||
      !Array.isArray(report.tests) || !report.tests.some((test: unknown) => JSON.stringify(test).includes(marker)) ||
      quality.files_scanned !== 1) throw new ProbeFailure("Unexpected grade or score");
}

export function doctor() {
  const results: string[] = [];
  let code: 0 | 1 = 0;
  function check(name: string, action: () => void, remedy: string) {
    try {
      action();
      results.push("OK " + name);
    } catch (error) {
      code = 1;
      const detail = error instanceof ProbeFailure ? error.message + ". " : "";
      results.push("FAIL " + name + ": " + detail + remedy);
    }
  }
  check("cfgpipe catalog", catalog, "Check SCBENCH_PROBLEMS_PATH and all pinned statements. See scb problems --help.");
  check("plain-doer and Fabro", () => temporaryProbe(launcher),
    "Check launcher tools, Fabro 526d61b server access with a fresh HOME, workflow preflight and TMPDIR. See scb doctor --help.");
  check("isolated grade and score", () => temporaryProbe(grade),
    "Check the devcontainer offline package, scb-grader registration, capacity and disposal; outside the lab check SCB_RUN_MODE=isolated and SCB_ISOLATED_GRADER. See scb run --help.");
  results.push("Before dispatch, confirm remote registration, subscription access, billing limits, isolation and cleanup controls.");
  return { code, text: results.join("\n") };
}
