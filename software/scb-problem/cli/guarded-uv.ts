import { once } from "node:events";
import { withPrivateFixtureParent } from "./fixture-parent.ts";
import { buffer } from "node:stream/consumers";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  accessSync, appendFileSync, closeSync, constants, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync,
  openSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, unlinkSync, writeFileSync, writeSync,
} from "node:fs";
import { delimiter, dirname, isAbsolute, join, resolve } from "node:path";
import {
  guardReceipt, isExistingProject, isMissingOptionalRequirements, isProjectInit, isRequirementsAdd, readGuardReceipt,
} from "./uv-setup-policy.ts";

type GuardConfig = {
  guard: string;
  uv: string;
  scratch: string;
  snapshot: string;
  audit: string;
  canaries: string[];
  privateTmp: boolean;
};

type Phase = "setup" | "submission" | "metrics";
type AuditStart =
  | { id: string; event: "start"; phase: "setup"; args: string[] }
  | { id: string; event: "start"; phase: Exclude<Phase, "setup"> };
type AuditEntry =
  | AuditStart
  | { id: string; event: "checked"; status: number; project?: string; explicitProject?: true; implicitProject?: true;
      fixtureCount?: number; privateTmp?: true; privateFixtureParent?: true; siblingOutputs?: number;
      setupException?: "missing-optional-requirements" | "existing-project" };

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

const privateTmpSlot = "/scb-private/active";

function acquireTmp(config: GuardConfig) {
  if (!config.privateTmp) return () => {};
  if (!lstatSync("/tmp").isSymbolicLink() || readlinkSync("/tmp") !== privateTmpSlot ||
      realpathSync(dirname(privateTmpSlot)) !== dirname(privateTmpSlot)) {
    throw new Error("Expected the grader's private /tmp");
  }
  mkdirSync(privateTmpSlot, { mode: 0o700 });
  return () => rmSync(privateTmpSlot, { recursive: true });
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
    privateTmp: process.env.SCB_PRIVATE_TMP === "1",
  };
  const configPath = join(work, "uv-guard-config.json");
  writeFileSync(configPath, JSON.stringify(config), { flag: "wx", mode: 0o600 });
  writeFileSync(config.audit, "", { flag: "wx", mode: 0o600 });
  writeFileSync(join(bin, "uv"), `#!/bin/sh
exec ${[process.execPath, import.meta.path, "forward", configPath].map(shellWord).join(" ")} "$@"
`, { flag: "wx", mode: 0o700 });

  const originalPath = process.env.PATH ?? "/usr/bin:/bin";
  const guardEnv = { PATH: originalPath, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
  const fixture = join(work, "guard-canaries", "writable");
  mkdirSync(fixture);
  const release = acquireTmp(config);
  try {
    const preflight = invokeGuard(guardCommand(config, configPath, [], guardEnv, work, [fixture], config.privateTmp));
    if (preflight.receipt?.status !== 0) {
      throw new Error(`The offline uv write guard did not pass preflight: ${preflight.stderr.toString().trim()}`);
    }
  } finally {
    release();
  }
  return {
    audit: config.audit,
    path: `${bin}${delimiter}${originalPath}`,
    verify() {
      const projects = verifyAudit(config.audit);
      for (const project of projects) {
        if (realpathSync(project) !== project) throw new Error("The guarded project moved");
        const command = guardCommand(config, configPath, ["sync", "--check"], guardEnv, project);
        const { receipt, stderr } = invokeGuard(command);
        appendFileSync(config.audit, JSON.stringify({
          event: "environment", project, status: receipt?.status ?? null,
        }) + "\n");
        if (receipt?.status !== 0) {
          throw new Error(`Could not confirm offline project dependencies: ${stderr.toString().trim()}`);
        }
      }
    },
  };
}

function staysInFixture(cwd: string, fixture: string, argument: string) {
  if (isAbsolute(argument)) return false;
  const parts = argument.split("/");
  const lastParent = parts.lastIndexOf("..");
  let current = cwd;
  for (const part of parts.slice(0, lastParent + 1)) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (current === fixture) return false;
      current = dirname(current);
    } else {
      current = join(current, part);
      if (!existsSync(current) || !lstatSync(current).isDirectory()) return false;
    }
  }
  return true;
}

export function fixtureAccess(work: string, cwd: string, args: readonly string[]) {
  const prefix = join(work, "pytest-of-");
  const selected = new Set<string>();
  let preserveCwd = false;
  let cwdFixture: string | undefined;
  for (const value of [cwd, ...args]) {
    const argument = value.replace(/^--?[\w-]+=/, "");
    const path = resolve(cwd, argument);
    if (!path.startsWith(prefix)) continue;
    if (argument.split("/").includes("..")) {
      if (cwdFixture && staysInFixture(cwd, cwdFixture, argument)) continue;
      throw new Error("Ambiguous pytest fixture path");
    }
    const [user, session, leaf] = path.slice(prefix.length).split("/");
    if (!user || !/^pytest-[0-9]+$/.test(session) || !leaf || !/[0-9]$/.test(leaf)) continue;
    const fixture = join(prefix + user, session, leaf);
    if (!existsSync(fixture)) continue;
    if (!lstatSync(fixture).isDirectory() || realpathSync(fixture) !== fixture) {
      throw new Error("Invalid pytest fixture directory");
    }
    selected.add(fixture);
    if (value === cwd) cwdFixture = fixture;
    if (value === cwd || !isAbsolute(argument)) preserveCwd = true;
  }
  return { directories: [...selected], preserveCwd };
}

function guardCommand(
  config: GuardConfig, configPath: string, args: string[], env: NodeJS.ProcessEnv, cwd: string,
  fixtures: readonly string[] = [], privateTmp = false,
) {
  const command = [
    config.scratch, ...fixtures.flatMap(path => ["--fixture", path]),
    ...(privateTmp ? ["--fixture", privateTmpSlot] : []),
    process.execPath, import.meta.path, "inside", configPath, ...args,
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

export function confirmRequirements(audit: string, project: string) {
  const adds = new Set<string>();
  for (const line of readFileSync(audit, "utf8").split("\n").filter(Boolean)) {
    const entry = JSON.parse(line) as AuditEntry;
    if (entry.event === "start" && entry.phase === "setup" && isRequirementsAdd(entry.args)) {
      adds.add(entry.id);
    } else if (entry.event === "checked" && adds.delete(entry.id)
      && entry.status === 0 && entry.project === project && !entry.setupException) {
      return;
    }
  }
  throw new Error("No confirmed requirements installation for the selected project");
}

function projectKey(cwd: string) {
  return createHash("sha256").update(cwd).digest("hex");
}

function projectSelections(configPath: string) {
  return join(dirname(configPath), "uv-current-projects");
}

function implicitProject(config: GuardConfig, configPath: string, cwd: string, requireSetup: boolean) {
  const current = projectSelections(configPath);
  const key = projectKey(cwd);
  const keys = readdirSync(current);
  const selected = keys.includes(key) ? key : keys.length === 1 ? keys[0] : undefined;
  if (!selected) throw new Error("Cannot identify a unique guarded project for this launch");
  const project = readFileSync(join(current, selected), "utf8");
  if (requireSetup) confirmRequirements(config.audit, project);
  return project;
}

function projectDirectory(config: GuardConfig, configPath: string, parentCwd: string, operation: string,
  requireSetup = false): string {
  const key = projectKey(parentCwd);
  const projects = join(config.scratch, "projects");
  const selection = join(projectSelections(configPath), key);
  if (operation === "init") {
    const freshProject = join(mkdtempSync(join(projects, `${key}-`)), "work");
    cpSync(config.snapshot, freshProject, { recursive: true, errorOnExist: true, force: false });
    writeFileSync(selection, freshProject, { mode: 0o600 });
    return freshProject;
  }
  if (existsSync(selection)) {
    const selected = readFileSync(selection, "utf8");
    if (requireSetup) confirmRequirements(config.audit, selected);
    return selected;
  }
  if (requireSetup) throw new Error("No guarded dependency setup for the selected project");
  const projectWithoutSetup = join(projects, key);
  if (!existsSync(projectWithoutSetup)) {
    cpSync(config.snapshot, projectWithoutSetup, { recursive: true, errorOnExist: true, force: false });
  }
  return projectWithoutSetup;
}

function projectSelector(args: string[], uvProject?: string) {
  if (args[1] === "--project") {
    return {
      target: args[2], commandIndex: 3,
      redirect: (path: string) => ["run", "--project", path, ...args.slice(3)],
    };
  }
  if (args[1]?.startsWith("--project=")) {
    return {
      target: args[1].slice("--project=".length), commandIndex: 2,
      redirect: (path: string) => ["run", `--project=${path}`, ...args.slice(2)],
    };
  }
  if (uvProject !== undefined) return { target: uvProject, commandIndex: 1, redirect: () => args };
}

export function projectInvocation(
  args: string[], snapshot: string, select: (path: string, requireSetup: boolean) => string, uvProject?: string,
  chooseImplicit?: (requireSetup: boolean) => string,
) {
  if (args[0] !== "run" || phaseFor(args) !== "submission") return { args };
  const selector = projectSelector(args, uvProject);
  const metadata = ["pyproject.toml", "requirements.txt"].filter(name => existsSync(join(snapshot, name)));
  const requiresSetup = metadata.includes("requirements.txt") && lstatSync(join(snapshot, "requirements.txt")).size > 0;
  if (!requiresSetup && !metadata.includes("pyproject.toml")) return { args };

  if (!selector) {
    if (!chooseImplicit) return { args };
    requireCommand(args, 1);
    return { args, project: checkedProject(chooseImplicit(requiresSetup)) };
  }
  requireCommand(args, selector.commandIndex);
  const { target } = selector;
  if (!target || !isAbsolute(target) || realpathSync(target) !== target || !lstatSync(target).isDirectory()) {
    throw new Error("Cannot identify the selected project");
  }
  for (const name of metadata) {
    const original = join(snapshot, name);
    const file = join(target, name);
    if (!lstatSync(original).isFile() || !lstatSync(file).isFile() || !readFileSync(file).equals(readFileSync(original))) {
      throw new Error("The selected project differs from the submitted dependency files");
    }
  }
  const project = checkedProject(select(target, requiresSetup));
  return { args: selector.redirect(project), project };
}

function requireCommand(args: string[], index: number) {
  const command = args[index];
  if (command === "--" ? !args[index + 1] : !command || (command.startsWith("-") && command !== "-")) {
    throw new Error("Cannot identify the selected project with these uv options");
  }
}

function checkedProject(project: string) {
  if (realpathSync(project) !== project || !lstatSync(join(project, "pyproject.toml")).isFile()) {
    throw new Error("No regular guarded project for the selected environment");
  }
  return project;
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
  const release = phase === "submission" ? acquireTmp(config) : () => {};
  let result;
  try {
    result = await runGuarded(config, configPath, args, phase);
  } finally {
    release();
  }
  if (!result.receipt) {
    writeSync(2, "The offline uv write guard did not confirm protected execution\n");
    return 120;
  }
  const { receipt, stderr, fixtures, project, invocation, implicitLaunch } = result;
  const { status, stdout } = receipt;
  const checked = {
    id, event: "checked" as const, status, ...(fixtures.length ? { fixtureCount: fixtures.length } : {}),
    ...(phase === "submission" && config.privateTmp ? { privateTmp: true as const } : {}),
    ...(config.privateTmp && fixtures.length ? { privateFixtureParent: true as const, siblingOutputs: result.siblingOutputs } : {}),
  };
  if (phase === "setup" && isMissingOptionalRequirements(args, receipt, stderr, config.snapshot, project)) {
    record({ ...checked, setupException: "missing-optional-requirements" });
  } else if (phase === "setup" && isExistingProject(args, receipt, stderr, config.snapshot, project)) {
    record({ ...checked, setupException: "existing-project" });
  } else if (phase === "setup" && isRequirementsAdd(args) && status === 0) {
    record({ ...checked, project });
  } else if (invocation.project) {
    if (implicitLaunch) record({ ...checked, project: invocation.project, implicitProject: true });
    else record({ ...checked, project: invocation.project, explicitProject: true });
  } else if (phase === "submission" && status !== 0) {
    record({ ...checked, project });
  } else {
    record(checked);
  }
  writeSync(1, stdout);
  return status;
}

async function runGuarded(config: GuardConfig, configPath: string, args: string[], phase: Phase) {
  const parentCwd = process.cwd();
  const { directories: fixtures, preserveCwd } = phase === "submission"
    ? fixtureAccess(dirname(configPath), parentCwd, args)
    : { directories: [], preserveCwd: false };
  const implicitLaunch = phase === "submission" && !projectSelector(args, process.env.UV_PROJECT);
  const invocation = projectInvocation(args, config.snapshot, (target, requireSetup) =>
    projectDirectory(config, configPath, target, "run", requireSetup), process.env.UV_PROJECT,
    implicitLaunch ? required => implicitProject(config, configPath, parentCwd, required) : undefined);
  const project = phase === "metrics" ? parentCwd : implicitLaunch && invocation.project
    ? invocation.project : projectDirectory(config, configPath, parentCwd, args[0]);
  const command = (grants: string[]) => guardCommand(config, configPath, invocation.args, {
    ...process.env,
    ...(invocation.project && process.env.UV_PROJECT !== undefined ? { UV_PROJECT: invocation.project } : {}),
    ...(implicitLaunch && preserveCwd ? { UV_PROJECT: project } : {}),
    PATH: process.env.PATH?.split(delimiter).slice(1).join(delimiter),
  }, preserveCwd ? parentCwd : project, grants, phase === "submission" && config.privateTmp);
  const launch = (grants: string[]) => streamSubmission(command(grants));
  const { result, siblingOutputs } = phase === "submission" && config.privateTmp
    ? await withPrivateFixtureParent(fixtures, launch)
    : { result: phase === "submission" ? await launch(fixtures) : invokeGuard(command([])), siblingOutputs: 0 };
  writeSync(2, result.stderr);
  return { ...result, siblingOutputs, fixtures, project, invocation, implicitLaunch };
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
    if (config.privateTmp) {
      const fixed = "/tmp/scb-write-check";
      writeFileSync(fixed, "first", { flag: "wx" });
      if (readFileSync(fixed, "utf8") !== "first") throw new Error("Failed private /tmp readback");
    }
    const probe = join(dirname(config.scratch), "guard-canaries", "writable", randomUUID());
    writeFileSync(probe, "initial", { flag: "wx" });
    writeFileSync(probe, "changed");
    unlinkSync(probe);
    writeSync(1, guardReceipt(0));
    return 0;
  }
  const environmentCheck = args.length === 2 && args[0] === "sync" && args[1] === "--check";
  if (!environmentCheck && phaseFor(args) === "submission") {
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

export function verifyAudit(path: string): Set<string> {
  const failedProjects = new Set<string>();
  const selectedProjects = new Set<string>();
  let existingProject = false;
  const pending = new Map<string, AuditStart>();
  let checked = 0;
  for (const line of readFileSync(path, "utf8").trim().split("\n").filter(Boolean)) {
    const entry = JSON.parse(line) as AuditEntry;
    if (entry.event === "start") {
      pending.set(entry.id, entry);
    } else {
      const start = pending.get(entry.id);
      if (!start) throw new Error("The pinned evaluator did not complete guarded uv setup");
      const acceptedException = start.phase === "setup" && entry.status === 2 && (
        (entry.setupException === "missing-optional-requirements" && isRequirementsAdd(start.args)) ||
        (entry.setupException === "existing-project" && isProjectInit(start.args))
      );
      if (entry.setupException !== undefined ? !acceptedException : start.phase === "setup" && entry.status !== 0) {
        throw new Error("The pinned evaluator did not complete guarded uv setup");
      }
      if (entry.setupException === "existing-project") existingProject = true;
      if (entry.explicitProject || entry.implicitProject) {
        if (start.phase !== "submission" || !entry.project) throw new Error("Missing explicit guarded project");
        selectedProjects.add(entry.project);
      }
      if (start.phase === "submission" && entry.status !== 0) {
        if (!entry.project) throw new Error("Missing guarded project");
        failedProjects.add(entry.project);
      }
      pending.delete(entry.id);
      checked += 1;
    }
  }
  if (pending.size || !checked) throw new Error("The pinned evaluator did not complete guarded uv execution");
  if (existingProject) for (const project of failedProjects) selectedProjects.add(project);
  return selectedProjects;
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
