import { execFileSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Transfer } from "../../available-assembly-lines/plain-doer/transfer.ts";
import { allowedMs } from "../cli/experiment-time.ts";
import { resultArtifacts } from "./result.ts";
import { messageLimit, pack } from "./tree.ts";
import type { WorkRequest } from "../cli/request.ts";

export function checkRuntime(directory = process.env.SCB_FABRO_RUNTIME ?? "/opt", deadline = Infinity) {
  const runtime = join(directory, "grade.tar.xz");
  const digest = readFileSync(join(directory, "grade.sha256"), "utf8").split(" ")[0];
  const size = Number(readFileSync(join(directory, "grade.kib"), "utf8"));
  if (!/^[a-f0-9]{64}$/.test(digest) || !Number.isSafeInteger(size) || size < 1 ||
      !statSync(runtime).isFile()) throw new Error("Invalid offline installation package");
  if (execFileSync("sha256sum", [runtime], { timeout: allowedMs(deadline, 30000), killSignal: "SIGKILL", encoding: "utf8" }).split(" ")[0] !== digest) {
    throw new Error("Offline installation package changed");
  }
  return { digest, size };
}

const scratchKiB = 1024 * 1024;

export function installationKiB(archiveBytes: number, runtimeKiB: number) {
  const archiveKiB = Math.ceil(archiveBytes / 1024);
  const unpackTransfer = archiveKiB * 2;
  const installRuntime = archiveKiB + runtimeKiB;
  const required = Math.max(unpackTransfer, installRuntime) + scratchKiB;
  if (!Number.isSafeInteger(required)) throw new Error("Invalid installation space requirement");
  return required;
}

export function stage(work: string, request: Extract<WorkRequest, { command: "evaluate" }>, env: NodeJS.ProcessEnv,
  directory = process.env.SCB_FABRO_RUNTIME ?? "/opt", limits = { selected: false, execution: 420, node: 550, controller: 600 }) {
  const startup = limits.selected ? performance.now() + (limits.controller - limits.node - 30) * 1000 : Infinity;
  const { digest, size } = checkRuntime(directory, startup);
  const { problem, checkpoint, source } = request;
  const data = JSON.stringify({ problem, checkpoint: String(checkpoint), evaluationSeconds: limits.execution, source: pack(source) });
  if (Buffer.byteLength(data) > messageLimit) throw new Error("Submission exceeds transfer limit");
  writeFileSync(join(work, "request.json"), data, { flag: "wx", mode: 0o600 });
  const repo = resolve(import.meta.dir, "../../..");
  execFileSync("git", ["-C", repo, "archive", "--output", join(work, "cli.tar"), "HEAD",
    ".devcontainer/offline/guard.c", "software/scb-problem/scb", "software/scb-problem/cli", "software/scb-analysis",
    "software/scb-problem/fabro-grade/result.ts", "software/scb-problem/fabro-grade/worker.ts", "software/scb-problem/fabro-grade/tree.ts",
    ":(exclude)software/scb-problem/cli/acceptance", ":(exclude)software/scb-analysis/tests",
    ":(exclude)**/*.spec.ts",
  ], { env, timeout: allowedMs(startup, 15000), killSignal: "SIGKILL", stdio: "ignore" });
  const archive = join(work, "package.tar");
  execFileSync("tar", ["-cf", archive, "-C", directory, "grade.tar.xz", "-C", work, "cli.tar", "request.json"],
    { env, timeout: allowedMs(startup, 30000), killSignal: "SIGKILL", stdio: "ignore" });
  const transfer = Transfer.fromArchive(archive);
  const required = installationKiB(statSync(archive).size, size);
  const script = readFileSync(join(import.meta.dir, "bootstrap.sh")).toString("base64");
  const command = `bash -c "$(printf %s '${script}' | base64 -d)" -- ${transfer.remote} ${transfer.chunks} ${transfer.digest} ${digest} ${required} ${scratchKiB} ${limits.selected ? "experiment" : "single"}`;
  const graph = `digraph ScbGrade {
  graph [goal="Install and run the offline SCB grader", on_failure="exit"]
  start [shape=Mdiamond]
  grade [shape=parallelogram, timeout="${limits.node}s", max_retries=0, script=${JSON.stringify(command)}]
  exit [shape=Msquare]
  start -> grade -> exit
}
`;
  const workflow = readFileSync(join(import.meta.dir, "workflow.toml"), "utf8");
  writeFileSync(join(work, "workflow.toml"), workflow + "\n[run.artifacts]\ninclude = " + JSON.stringify(resultArtifacts) + "\n", { flag: "wx" });
  writeFileSync(join(work, "task.fabro"), graph, { flag: "wx" });
  return transfer;
}
