import { expect, test } from "bun:test";
import { confirmRequirements, projectInvocation, verifyAudit } from "./guarded-uv.ts";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { text } from "node:stream/consumers";

function syntheticForwarder(root: string, script: string) {
  const config = join(root, "config.json");
  const audit = join(root, "audit");
  const uv = join(root, "test-uv");
  const snapshot = join(root, "snapshot");
  const guard = join(root, "test-guard");
  mkdirSync(snapshot);
  for (const dir of ["home", "tmp", "projects", "uv-current-projects"]) mkdirSync(join(root, dir));
  writeFileSync(guard, '#!/bin/sh\nshift\nexec "$@"\n', { mode: 0o700 });
  writeFileSync(uv, script, { mode: 0o700 });
  writeFileSync(config, JSON.stringify({ guard, uv, scratch: root, snapshot, audit, canaries: [] }));
  return { args: [join(import.meta.dir, "guarded-uv.ts"), "forward", config], snapshot, audit };
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  test(`AC-2: watch output precedes exit and ${signal} reaches the guarded command`, async () => {
    const root = mkdtempSync(join(tmpdir(), "guard-stream-"));
    const { args, audit } = syntheticForwarder(root, `#!${process.execPath}
process.on("${signal}", () => process.exit(7));
process.stdout.write("ready\\n");
setTimeout(() => process.exit(8), 2000);
`);
    try {
      const child = spawn(process.execPath, [...args, "run", "watch"]);
      const exited = once(child, "exit");
      const errors = text(child.stderr);
      const [message] = await once(child.stdout, "data");
      expect(message.toString()).toBe("ready\n");
      child.kill(signal);
      expect(await exited).toEqual([7, null]);
      expect(await errors).toBe("");
      const [start, checked] = readFileSync(audit, "utf8").trim().split("\n").map(line => JSON.parse(line));
      expect(start.phase).toBe("submission");
      expect(checked.project.startsWith(join(root, "projects") + "/")).toBe(true);
      expect(checked).toEqual({ event: "checked", id: start.id, status: 7, project: checked.project });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}

test("AC-2: UV_PROJECT selects and audits the guarded environment, not the launch directory", () => {
  const root = mkdtempSync(join(tmpdir(), "guard-env-"));
  try {
    const { args, snapshot, audit } = syntheticForwarder(root, `#!/bin/sh
printf '%s\\n' "$PWD" "$UV_PROJECT" "$@"
exit "$RESULT"
`);
    const native = join(root, "native project");
    const elsewhere = join(root, "elsewhere");
    mkdirSync(native);
    mkdirSync(elsewhere);
    for (const dir of [snapshot, native]) {
      writeFileSync(join(dir, "pyproject.toml"), "[project]\n");
      writeFileSync(join(dir, "requirements.txt"), "package\n");
    }
    const invoke = (cwd: string, command: string[], status: number, project?: string) => {
      const result = spawnSync(process.execPath, [...args, ...command], {
        cwd, encoding: "utf8", env: { PATH: process.env.PATH, UV_PROJECT: project, RESULT: String(status) },
      });
      expect(result.stderr).toBe("");
      expect(result.status).toBe(status);
      return result.stdout.trimEnd().split("\n");
    };
    const [mirror] = invoke(native, ["init"], 0);
    invoke(native, ["add", "-r", "requirements.txt"], 0);
    const command = ["run", "app.py", "--project", "application option", "--", "--project=another"];
    for (const status of [0, 7]) {
      const [cwd, project, ...actual] = invoke(elsewhere, command, status, native);
      expect(cwd).not.toBe(mirror);
      expect(project).toBe(mirror);
      expect(actual).toEqual(command);
      expect([...verifyAudit(audit)]).toEqual([mirror]);
    }
    const cli = ["run", "--project", native, ...command.slice(1)];
    expect(invoke(elsewhere, cli, 0, elsewhere).slice(1)).toEqual([
      mirror, "run", "--project", mirror, ...command.slice(1),
    ]);
    const [fresh] = invoke(native, ["init"], 0);
    expect(fresh).not.toBe(mirror);
    invoke(elsewhere, ["add", "-r", "requirements.txt"], 0);
    const denied = spawnSync(process.execPath, [...args, ...command], {
      cwd: elsewhere, encoding: "utf8", env: { PATH: process.env.PATH, UV_PROJECT: native, RESULT: "0" },
    });
    expect(denied.status).toBe(120);
    expect(denied.stderr).toContain("No confirmed requirements installation");
    expect(denied.stdout).toBe("");
    expect(() => verifyAudit(audit)).toThrow("guarded uv execution");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-2: audit every failing preinitialized environment once, without interpreting program exits", () => {
  const root = mkdtempSync(join(tmpdir(), "scb-environments-"));
  const path = join(root, "audit");
  const init = { id: "init", event: "start", phase: "setup", args: ["init"] };
  const warning = { id: "init", event: "checked", status: 2, setupException: "existing-project" };
  const submissions = ["one", "two", "one", "ok"].flatMap((project, i) => [
    { id: String(i), event: "start", phase: "submission" },
    { id: String(i), event: "checked", status: project === "ok" ? 0 : 1, project },
  ]);
  const audit = (...events: unknown[]) => {
    writeFileSync(path, events.map(event => JSON.stringify(event)).join("\n"));
    return verifyAudit(path);
  };
  try {
    expect([...audit(init, warning, ...submissions)]).toEqual(["one", "two"]);
    expect(audit(...submissions).size).toBe(0);
    expect(() => audit(init, ...submissions)).toThrow("guarded uv execution");
    expect(() => audit(init, { ...warning, status: 1 })).toThrow("guarded uv setup");
    expect(() => audit({ ...init, args: ["add", "-r", "requirements.txt"] }, warning)).toThrow("guarded uv setup");
    expect(() => audit(init, { ...warning, setupException: "missing-optional-requirements" })).toThrow("guarded uv setup");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-2: redirect only the launcher's project selector and preserve application arguments", () => {
  const root = mkdtempSync(join(tmpdir(), "scb-selected-project-"));
  const snapshot = join(root, "source");
  const native = join(root, "native");
  const mirror = join(root, "guarded");
  const script = ["app.py", "--project", "application-option"];
  const args = ["run", "--project", native, ...script];
  try {
    for (const dir of [snapshot, native, mirror]) mkdirSync(dir);
    const unexpected = () => { throw new Error("unexpected selection"); };
    expect(projectInvocation(args, snapshot, unexpected)).toEqual({ args });
    for (const dir of [snapshot, native, mirror]) writeFileSync(join(dir, "pyproject.toml"), "[project]\n");
    const select = (path: string, required: boolean) => {
      expect(path).toBe(native);
      expect(required).toBe(false);
      return mirror;
    };
    expect(projectInvocation(args, snapshot, select)).toEqual({
      args: ["run", "--project", mirror, ...script], project: mirror,
    });
    expect(projectInvocation(["run", `--project=${native}`, ...script], snapshot, select)).toEqual({
      args: ["run", `--project=${mirror}`, ...script], project: mirror,
    });
    expect(() => projectInvocation(["run", "--project", native, "--project", mirror, ...script],
      snapshot, unexpected)).toThrow("identify");
    for (const untouched of [["run", ...script], ["add", "-r", "requirements.txt"], ["run", "ruff"]]) {
      expect(projectInvocation(untouched, snapshot, unexpected)).toEqual({ args: untouched });
    }
    for (const dir of [snapshot, native]) writeFileSync(join(dir, "requirements.txt"), "package\n");
    const guarded = projectInvocation(args, snapshot, (path, required) => {
      expect(required).toBe(true);
      expect(path).toBe(native);
      return mirror;
    });
    expect(guarded.project).toBe(mirror);
    writeFileSync(join(native, "pyproject.toml"), "# changed\n");
    expect(() => projectInvocation(args, snapshot, unexpected)).toThrow("differs");
    rmSync(join(native, "pyproject.toml"));
    symlinkSync(join(snapshot, "pyproject.toml"), join(native, "pyproject.toml"));
    expect(() => projectInvocation(args, snapshot, unexpected)).toThrow("differs");
    expect(() => projectInvocation(["run", "--project", "."], snapshot, unexpected)).toThrow("identify");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-2: only a canonical matching UV_PROJECT can select a submission project", () => {
  const root = mkdtempSync(join(tmpdir(), "scb-env-selector-"));
  const snapshot = join(root, "source");
  const native = join(root, "native");
  const alias = join(root, "alias");
  const mirror = join(root, "mirror");
  const args = ["run", "--", "app.py", "--project", "application-option"];
  const unexpected = () => { throw new Error("unexpected selection"); };
  try {
    for (const dir of [snapshot, native, mirror]) mkdirSync(dir);
    symlinkSync(native, alias);
    expect(projectInvocation(args, snapshot, unexpected, native)).toEqual({ args });
    for (const dir of [snapshot, native, mirror]) writeFileSync(join(dir, "pyproject.toml"), "[project]\n");
    const select = (path: string, required: boolean) => {
      expect(path).toBe(native);
      expect(required).toBe(false);
      return mirror;
    };
    expect(projectInvocation(args, snapshot, select, native)).toEqual({ args, project: mirror });
    expect(projectInvocation(["run", `--project=${native}`, "app.py"], snapshot, select, alias)).toEqual({
      args: ["run", `--project=${mirror}`, "app.py"], project: mirror,
    });
    for (const untouched of [["init"], ["add", "-r", "requirements.txt"], ["run", "ruff"], ["run", "ty"]]) {
      expect(projectInvocation(untouched, snapshot, unexpected, native)).toEqual({ args: untouched });
    }
    for (const target of ["", ".", alias, `${native}/..`, join(native, "pyproject.toml")]) {
      expect(() => projectInvocation(args, snapshot, unexpected, target)).toThrow("identify");
    }
    for (const command of [
      [], ["--"], ["--no-project", "app.py"], ["--project", native, "--project", alias, "app.py"],
      ["--quiet", "--project", alias, "app.py"],
    ]) {
      expect(() => projectInvocation(["run", ...command], snapshot, unexpected, native)).toThrow("identify");
    }
    writeFileSync(join(native, "pyproject.toml"), "# changed\n");
    expect(() => projectInvocation(args, snapshot, unexpected, native)).toThrow("differs");
    rmSync(join(native, "pyproject.toml"));
    symlinkSync(join(snapshot, "pyproject.toml"), join(native, "pyproject.toml"));
    expect(() => projectInvocation(args, snapshot, unexpected, native)).toThrow("differs");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-2: even a zero exit from an explicitly selected project requires environment confirmation", () => {
  const root = mkdtempSync(join(tmpdir(), "scb-selected-audit-"));
  const path = join(root, "audit");
  try {
    const begin = { event: "start", id: "task", phase: "submission" };
    const end = { event: "checked", id: "task", status: 0, explicitProject: true };
    const audit = (project?: string) => {
      writeFileSync(path, JSON.stringify(begin) + "\n" + JSON.stringify({ ...end, project }));
      return verifyAudit(path);
    };
    expect([...audit("selected")]).toEqual(["selected"]);
    expect(() => audit()).toThrow("explicit guarded project");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-2: require a completed requirements add in the exact selected mirror before launch", () => {
  const root = mkdtempSync(join(tmpdir(), "scb-selected-requirements-"));
  const path = join(root, "audit");
  try {
    const start = { id: "a", event: "start", phase: "setup", args: ["add", "-r", "requirements.txt"] };
    const receipt = { id: "a", event: "checked", project: "selected", status: 0 };
    const confirm = (...events: unknown[]) => {
      writeFileSync(path, events.map(event => JSON.stringify(event)).join("\n"));
      confirmRequirements(path, "selected");
    };
    for (const events of [
      [{ ...start, args: ["init"] }, receipt], [start], [receipt, start], [start, { ...receipt, id: "b" }],
      [start, { ...receipt, status: 1 }], [start, { ...receipt, project: "other" }],
    ]) expect(() => confirm(...events)).toThrow("No confirmed requirements installation");
    expect(() => confirm(start, receipt, { id: "next", event: "start", phase: "submission" })).not.toThrow();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
