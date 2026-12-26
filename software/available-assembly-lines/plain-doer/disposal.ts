import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function validateDump(directory: string, id: string, environment: string) {
  const run = JSON.parse(readFileSync(join(directory, "run.json"), "utf8"));
  const config = run.spec?.settings?.run?.environment;
  const status = run.status?.kind;
  if (run.spec?.run_id !== id || config?.id !== environment || config.provider !== "daytona" ||
      config.lifecycle?.preserve !== false || config.lifecycle.stop_on_terminal !== true ||
      !["succeeded", "failed", "cancelled", "timed_out"].includes(status)) {
    throw new Error("Expected a terminal non-preserving Daytona run");
  }
  const box = run.sandbox?.instance;
  const sandboxId = box?.runtime?.id;
  const events = readFileSync(join(directory, "events.jsonl"), "utf8").trim().split("\n");
  const releases = events.map(line => JSON.parse(line)).filter(event =>
    event.run_id === id && event.item?.record?.body?.event === "scope.released");
  const release = releases[0]?.item.record.body;
  if (releases.length !== 1 || release.provider !== "daytona" ||
      (box && (box.provider !== "daytona" || !sandboxId || release.instance !== sandboxId)) ||
      (status === "succeeded" && (!box || release.outcome !== "succeeded"))) {
    throw new Error("Expected a matching Daytona release event");
  }
  const problems = release.problems;
  if (problems !== undefined && (!Array.isArray(problems) || problems.length !== 0)) {
    throw new Error("Unresolved Daytona release problems; reconcile the archived run before removal");
  }
  return { runId: id, sandboxId: sandboxId ?? null, status };
}

export function verifyRemoval(response: string, id: string) {
  const result = JSON.parse(response);
  if (!Array.isArray(result.removed) || result.removed.length !== 1 || result.removed[0] !== id ||
      !Array.isArray(result.errors) || result.errors.length !== 0) throw new Error("Unconfirmed Fabro removal");
}

export function disposeRun(id: string, environment: "scb-grader" | "plain-doer", destination: string,
  cwd: string, env: NodeJS.ProcessEnv) {
  if (!/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(id)) throw new Error("Expected a full Fabro run ID");
  const archive = join("/home/vscode/.factory-traces/scb", id);
  mkdirSync(archive, { mode: 0o700, recursive: true });
  const call = (args: string[]) => execFileSync("fabro", args, {
    cwd, env, encoding: "utf8", timeout: 30000, killSignal: "SIGKILL", stdio: ["ignore", "pipe", "ignore"],
  });
  const dumped = JSON.parse(call(["dump", id, "--output", archive, "--json"]));
  if (dumped.run_id !== id) throw new Error("Fabro dump did not match the new run");
  const proof = validateDump(archive, id, environment);
  verifyRemoval(call(["rm", "--json", id]), id);
  const receipt = JSON.stringify({ ...proof, archive, removed: true }) + "\n";
  writeFileSync(join(archive, "release.json"), receipt, { flag: "wx", mode: 0o600 });
  writeFileSync(join(destination, "fabro-release.json"), receipt, { flag: "wx", mode: 0o600 });
  return proof;
}
