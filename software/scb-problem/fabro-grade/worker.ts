import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseWorkRequest } from "../cli/request.ts";
import { messageLimit, pack, unpack } from "./tree.ts";

if (process.getuid?.() !== 65534) throw new Error("Expected the unprivileged grader account");
const { problem, checkpoint, source } = JSON.parse(readFileSync("/opt/scb-job/request.json", "utf8"));
if (typeof problem !== "string" || typeof checkpoint !== "string") throw new Error("Invalid target");
const root = mkdtempSync("/tmp/evaluation-");
const args = ["--problem", problem, "--checkpoint", checkpoint, "--source", join(root, "source"), "--output", join(root, "grade")];
if (!parseWorkRequest("evaluate", args).ok) throw new Error("Invalid evaluation request");
unpack(source, join(root, "source"));
cpSync("/opt/scb-lab/seed", join(root, "cache"), { recursive: true, verbatimSymlinks: true });
const evaluation = spawnSync("/opt/scb-job/software/scb-problem/scb", ["evaluate", ...args], {
  cwd: root, timeout: 420_000, killSignal: "SIGKILL", stdio: ["ignore", "ignore", "inherit"],
  env: {
    PATH: "/opt/scb-lab/bin:/opt/scb-lab/python/bin:/usr/local/bin:/usr/bin:/bin",
    HOME: root, TMPDIR: root, SCB_ROOT: "/opt/scb-lab/scb", SCB_CHECK_VENV: "/opt/scb-lab/check",
    SCBENCH_PROBLEMS_PATH: "/opt/scb-lab/problems", SCB_REAL_UV: "/opt/scb-lab/bin/uv",
    SCB_WRITE_GUARD: "/opt/scb-lab/guard", UV_CACHE_DIR: join(root, "cache"), SCB_OFFLINE_GRADER: "1",
  },
});
if (evaluation.error || evaluation.status !== 0) {
  for (const log of ["evaluation.stdout.log", "evaluation.stderr.log", "quality.stderr.log"]) {
    const path = join(root, "grade", log);
    if (existsSync(path)) console.error(log + ": " + readFileSync(path, "utf8").slice(-4096));
  }
  throw new Error("SCB evaluation or scoring failed");
}
const report = JSON.stringify(pack(join(root, "grade")));
if (Buffer.byteLength(report) > messageLimit) throw new Error("Grade package exceeds transfer limit");
writeFileSync("scb-result.json", report, { flag: "wx", mode: 0o600 });
