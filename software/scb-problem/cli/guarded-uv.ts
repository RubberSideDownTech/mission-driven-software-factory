import { once } from "node:events";
import { buffer } from "node:stream/consumers";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  accessSync, appendFileSync, closeSync, constants, cpSync, existsSync, mkdirSync, mkdtempSync,
  openSync, readFileSync, realpathSync, writeFileSync, writeSync,
} from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";
import { guardReceipt, isMissingOptionalRequirements, isRequirementsAdd, readGuardReceipt } from "./uv-setup-policy.ts";

type GuardConfig = {
  guard: string;
  uv: string;
  scratch: string;
  snapshot: string;
  audit: string;
  canaries: string[];
};

type Phase = "setup" | "submission" | "metrics";
type AuditStart =
  | { id: string; event: "start"; phase: "setup"; args: string[] }
  | { id: string; event: "start"; phase: Exclude<Phase, "setup"> };
type AuditEntry =
  | AuditStart
  | { id: string; event: "checked"; status: number; setupException?: "missing-optional-requirements" };

const maxBuffer = 32 * 1024 * 1024;

function configuredExecutable(name: string): string {
  const path = process.env[name];
  if (!path || !isAbsolute(path)) throw new Error(`${name} must name an absolute executable`);
  const executable = realpathSync(path);
  accessSync(executable, constants.X_OK);
  return executable;
}

function shellWord(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

export function prepareGuardedUv(work: string, snapshot: string, cacheSeed: string | undefined) {
  const scratch = join(work, "uv-private");
  const bin = join(work, "guarded-bin");
  mkdirSync(scratch, { mode: 0o700 });
  mkdirSync(bin, { mode: 0o700 });
  for (const directory of ["home", "tmp", "projects"]) mkdirSync(join(scratch, directory));
  mkdirSync(join(work, "uv-current-projects"), { mode: 0o700 });
  const cache = join(scratch, "cache");
  if (cacheSeed) cpSync(cacheSeed, cache, { recursive: true, verbatimSymlinks: true });
  else mkdirSync(cache);

  const canaries = ["native-report", "score-input", "retained-output"].map((name) => {
    const directory = join(work, "guard-canaries", name);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, "existing"), "untouched\n", { flag: "wx" });
    return directory;
  });
  const config: GuardConfig = {
    guard: configuredExecutable("SCB_WRITE_GUARD"),
    uv: configuredExecutable("SCB_REAL_UV"),
    scratch,
    snapshot,
    audit: join(work, "uv-guard.jsonl"),
    canaries,
  };
  const configPath = join(work, "uv-guard-config.json");
  writeFileSync(configPath, JSON.stringify(config), { flag: "wx", mode: 0o600 });
  writeFileSync(config.audit, "", { flag: "wx", mode: 0o600 });
  writeFileSync(join(bin, "uv"), `#!/bin/sh
exec ${[process.execPath, import.meta.path, "forward", configPath].map(shellWord).join(" ")} "$@"
`, { flag: "wx", mode: 0o700 });

  const originalPath = process.env.PATH ?? "/usr/bin:/bin";
  const preflight = invokeGuard(guardCommand(config, configPath, [], {
    PATH: originalPath,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
  }, work));
  if (preflight.receipt?.status !== 0) {
    throw new Error(`The offline uv write guard did not pass preflight: ${preflight.stderr.toString().trim()}`);
  }
  return {
    audit: config.audit,
    path: `${bin}${delimiter}${originalPath}`,
    verify: () => verifyAudit(config.audit),
  };
}

function guardCommand(
  config: GuardConfig, configPath: string, args: string[], env: NodeJS.ProcessEnv, cwd: string,
) {
  const command = [
    config.scratch, process.execPath, import.meta.path, "inside", configPath, ...args,
  ];
  return {
    file: config.guard, command, cwd,
    env: {
      ...env,
      HOME: join(config.scratch, "home"),
      TMPDIR: join(config.scratch, "tmp"),
      UV_CACHE_DIR: join(config.scratch, "cache"),
      UV_OFFLINE: "1",
      UV_PYTHON_DOWNLOADS: "never",
      PIP_NO_INDEX: "1",
      BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    },
  };
}

function invokeGuard({ file, command, cwd, env }: ReturnType<typeof guardCommand>) {
  const result = spawnSync(file, command, {
    cwd, env,
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer,
  });
  return {
    receipt: result.error || result.signal
      ? null
      : readGuardReceipt(result.stdout ?? Buffer.alloc(0), result.status),
    stderr: result.stderr ?? Buffer.from(result.error?.message ?? ""),
  };
}

function phaseFor(args: readonly string[]): Phase {
  if (args[0] === "init" || args[0] === "add") return "setup";
  if (args[0] === "run") return args[1] === "ruff" || args[1] === "ty" ? "metrics" : "submission";
  throw new Error(`Unexpected uv operation from the pinned evaluator: ${args[0] ?? "(none)"}`);
}

function projectDirectory(config: GuardConfig, configPath: string, parentCwd: string, operation: string): string {
  const key = createHash("sha256").update(parentCwd).digest("hex");
  const projects = join(config.scratch, "projects");
  const selection = join(configPath, "..", "uv-current-projects", key);
  if (operation === "init") {
    const freshProject = join(mkdtempSync(join(projects, `${key}-`)), "work");
    cpSync(config.snapshot, freshProject, { recursive: true, errorOnExist: true, force: false });
    writeFileSync(selection, freshProject, { mode: 0o600 });
    return freshProject;
  }
  if (existsSync(selection)) return readFileSync(selection, "utf8");
  const projectWithoutSetup = join(projects, key);
  if (!existsSync(projectWithoutSetup)) {
    cpSync(config.snapshot, projectWithoutSetup, { recursive: true, errorOnExist: true, force: false });
  }
  return projectWithoutSetup;
}

async function waitWithSignals(child: ReturnType<typeof spawn>) {
  const interrupt = () => child.kill("SIGINT");
  const terminate = () => child.kill("SIGTERM");
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", terminate);
  try {
    await once(child, "exit");
    return child.exitCode;
  } finally {
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", terminate);
  }
}

async function streamSubmission({ file, command, cwd, env }: ReturnType<typeof guardCommand>) {
  const guard = spawn(file, command, {
    cwd, env, stdio: ["inherit", "inherit", "inherit", "pipe"],
  });
  const receipt = guard.stdio[3];
  if (!receipt || !("readable" in receipt)) throw new Error("Missing guard receipt pipe");
  const [status, confirmation] = await Promise.all([waitWithSignals(guard), buffer(receipt)]);
  const checked = readGuardReceipt(confirmation, status);
  return { receipt: checked?.stdout.length === 0 ? checked : null, stderr: Buffer.alloc(0) };
}

async function forward(config: GuardConfig, configPath: string, args: string[]) {
  const record = (entry: AuditEntry) => appendFileSync(config.audit, `${JSON.stringify(entry)}\n`);
  const id = randomUUID();
  const phase = phaseFor(args);
  record(phase === "setup" ? { id, event: "start", phase, args } : { id, event: "start", phase });

  const parentCwd = process.cwd();
  const cwd = phase === "metrics" ? parentCwd : projectDirectory(config, configPath, parentCwd, args[0]);

  const command = guardCommand(config, configPath, args, {
    ...process.env,
    PATH: process.env.PATH?.split(delimiter).slice(1).join(delimiter),
  }, cwd);
  const { receipt, stderr } = phase === "submission" ? await streamSubmission(command) : invokeGuard(command);
  writeSync(2, stderr);
  if (!receipt) {
    writeSync(2, "The offline uv write guard did not confirm protected execution\n");
    return 120;
  }
  const { status, stdout } = receipt;
  if (phase === "setup" && isMissingOptionalRequirements(args, receipt, stderr, config.snapshot, cwd)) {
    record({ id, event: "checked", status, setupException: "missing-optional-requirements" });
  } else {
    record({ id, event: "checked", status });
  }
  writeSync(1, stdout);
  return status;
}

function requireDenied(path: string, flags: string): void {
  try {
    const descriptor = openSync(path, flags, 0o600);
    closeSync(descriptor);
  } catch (error) {
    if (["EACCES", "EPERM"].includes((error as NodeJS.ErrnoException).code ?? "")) return;
    throw error;
  }
  throw new Error(`The uv write guard allowed a protected canary write: ${path}`);
}

async function inside(config: GuardConfig, args: string[]) {
  writeFileSync(join(config.scratch, "tmp", randomUUID()), "scratch write allowed\n", { flag: "wx" });
  for (const directory of config.canaries) {
    requireDenied(join(directory, "existing"), "r+");
    requireDenied(join(directory, "new"), "wx");
  }
  if (args.length === 0) {
    writeSync(1, guardReceipt(0));
    return 0;
  }
  if (phaseFor(args) === "submission") {
    const uv = spawn(config.uv, args, { stdio: "inherit" });
    const code = await waitWithSignals(uv);
    const status = code ?? (uv.signalCode === "SIGINT" ? 130 : uv.signalCode === "SIGTERM" ? 143 : null);
    if (status === null) throw new Error(`Real uv stopped (${uv.signalCode})`);
    writeSync(3, guardReceipt(status));
    return status;
  }
  const result = spawnSync(config.uv, args, { stdio: ["ignore", "pipe", "pipe"], maxBuffer });
  if (result.stderr) writeSync(2, result.stderr);
  if (result.error || result.status === null) {
    throw result.error ?? new Error(`Real uv stopped (${result.signal})`);
  }
  writeSync(1, guardReceipt(result.status));
  if (result.stdout) writeSync(1, result.stdout);
  return result.status;
}

function verifyAudit(path: string): void {
  const pending = new Map<string, AuditStart>();
  let checked = 0;
  for (const line of readFileSync(path, "utf8").trim().split("\n").filter(Boolean)) {
    const entry = JSON.parse(line) as AuditEntry;
    if (entry.event === "start") {
      pending.set(entry.id, entry);
    } else {
      const start = pending.get(entry.id);
      if (!start) throw new Error("The pinned evaluator did not complete guarded uv setup");
      const acceptedException = entry.setupException === "missing-optional-requirements"
        && start.phase === "setup" && isRequirementsAdd(start.args) && entry.status === 2;
      if (entry.setupException !== undefined ? !acceptedException : start.phase === "setup" && entry.status !== 0) {
        throw new Error("The pinned evaluator did not complete guarded uv setup");
      }
      pending.delete(entry.id);
      checked += 1;
    }
  }
  if (pending.size || !checked) throw new Error("The pinned evaluator did not complete guarded uv execution");
}

if (import.meta.main) {
  try {
    const [mode, configPath, ...args] = process.argv.slice(2);
    const config = JSON.parse(readFileSync(configPath, "utf8")) as GuardConfig;
    if (mode !== "inside" && mode !== "forward") throw new Error("Invalid guarded uv invocation");
    process.exitCode = mode === "inside" ? await inside(config, args) : await forward(config, configPath, args);
  } catch (error) {
    writeSync(2, `${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 120;
  }
}
