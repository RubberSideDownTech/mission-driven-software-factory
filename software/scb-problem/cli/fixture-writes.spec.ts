import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import {
  closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fixtureAccess, prepareGuardedUv } from "./guarded-uv.ts";
import { withPrivateFixtureParent } from "./fixture-parent.ts";

function setup() {
  const work = mkdtempSync(join(tmpdir(), "guarded-writes-"));
  const session = join(work, "pytest-of-user", "pytest-0");
  const active = join(session, "test_output0");
  const other = join(session, "test_elsewhere0");
  for (const path of [active, other]) mkdirSync(path, { recursive: true });
  return { work, session, active, other };
}

function prepare(work: string, snapshot: string, guard: string, uv: string) {
  const env = { SCB_REAL_UV: process.env.SCB_REAL_UV, SCB_WRITE_GUARD: process.env.SCB_WRITE_GUARD };
  try {
    execFileSync("gcc", ["-Wall", "-Werror", "-O2", resolve(import.meta.dir, "../../../.devcontainer/offline/guard.c"), "-o", guard]);
    process.env.SCB_REAL_UV = uv;
    process.env.SCB_WRITE_GUARD = guard;
    return prepareGuardedUv(work, snapshot, undefined);
  } finally {
    for (const [name, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

test("AC-2: private temporary writes require the isolated grader's mount setup", () => {
  const { work } = setup();
  const previous = process.env.SCB_PRIVATE_TMP;
  try {
    process.env.SCB_PRIVATE_TMP = "1";
    expect(() => prepare(work, join(work, "snapshot"), join(work, "guard"), "/bin/true"))
      .toThrow("private /tmp");
  } finally {
    if (previous === undefined) delete process.env.SCB_PRIVATE_TMP;
    else process.env.SCB_PRIVATE_TMP = previous;
    rmSync(work, { recursive: true, force: true });
  }
});

test("AC-2: select only real pytest directories named by the evaluator", () => {
  const { work, session, active, other } = setup();
  try {
    const output = join(active, "output");
    expect(fixtureAccess(work, work, [output, "--file=" + output]).directories).toEqual([active]);
    expect(fixtureAccess(work, active, ["relative"]).directories).toEqual([active]);
    expect(fixtureAccess(work, work, [session, join(session, "missing0"), work, work + "-other"]).directories).toEqual([]);
    const alias = join(session, "alias0");
    symlinkSync(other, alias);
    expect(() => fixtureAccess(work, work, [join(alias, "new")])).toThrow("Invalid pytest fixture");
    const nested = join(active, "nested");
    mkdirSync(nested);
    expect(() => fixtureAccess(work, nested, ["../../test_elsewhere0/new"])).toThrow("Ambiguous");
    symlinkSync(other, join(nested, "cross"));
    expect(() => fixtureAccess(work, nested, ["cross/../result"])).toThrow("Ambiguous");
    const escape = join(session, "alias");
    symlinkSync(work, escape);
    expect(() => fixtureAccess(work, work, [escape + "/../test_elsewhere0/new"])).toThrow("Ambiguous");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("AC-2: the protected child can write its fixture but not siblings or evidence", () => {
  const { work, session, active, other } = setup();
  const snapshot = join(work, "snapshot");
  const guard = join(work, "guard");
  const uv = join(work, "synthetic-uv");
  try {
    mkdirSync(snapshot);
    writeFileSync(uv, `#!${process.execPath}
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
const target = process.argv.at(-1);
const output = target === ".." ? target + "/result" : target;
if (process.env.EXPECTED_CWD) {
  assert.equal(process.cwd(), process.env.EXPECTED_CWD);
  assert.equal(readFileSync(process.env.UV_PROJECT + "/marker", "utf8"), "project");
}
assert.equal(readFileSync(output + ".input", "utf8"), "read me");
writeFileSync(output, "create", { flag: "wx" });
writeFileSync(output, "modify");
assert.equal(readFileSync(output, "utf8"), "modify");
unlinkSync(output);
assert.throws(() => mkdirSync(process.env.SIBLING), { code: "EACCES" });
for (const path of JSON.parse(process.env.PROTECTED)) {
  assert.throws(() => writeFileSync(path, "unexpected"), { code: "EACCES" });
}
`, { mode: 0o700 });
    const wrapped = prepare(work, snapshot, guard, uv);
    const output = join(active, "result");
    writeFileSync(join(snapshot, "marker"), "project");
    writeFileSync(output + ".input", "read me");
    writeFileSync(output, "ordinary write");
    unlinkSync(output);
    const sibling = active + "-extra";
    const protectedFiles = [join(other, "file"), join(session, "new"), join(snapshot, "file"), guard,
      join(work, "report.json"), wrapped.audit, join(active, "alias", "file")];
    symlinkSync(other, join(active, "alias"));
    const childEnv = { PATH: wrapped.path, PROTECTED: JSON.stringify(protectedFiles), SIBLING: sibling };
    const launch = join(work, "guarded-bin", "uv");
    execFileSync(launch, ["run", "example", output], { cwd: work, env: childEnv });
    execFileSync(launch, ["run", "example", "result"], {
      cwd: active, env: { ...childEnv, EXPECTED_CWD: active },
    });
    execFileSync(launch, ["run", "example", "test_output0/result"], {
      cwd: session, env: { ...childEnv, EXPECTED_CWD: session },
    });
    const nested = join(active, "nested");
    mkdirSync(nested);
    for (const path of ["../result", "..", "./../result", "../nested/../result"]) {
      execFileSync(launch, ["run", "example", path], {
        cwd: nested, env: { ...childEnv, EXPECTED_CWD: nested },
      });
    }
    wrapped.verify();
    const records = readFileSync(wrapped.audit, "utf8").trim().split("\n").map(line => JSON.parse(line));
    expect(records.filter(entry => entry.event === "checked").map(e => e.fixtureCount)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    for (const file of [output, sibling, ...protectedFiles.filter(f => f !== wrapped.audit && f !== guard)]) {
      expect(existsSync(file)).toBe(false);
    }
    const alias = join(session, "unsafe0");
    symlinkSync(other, alias);
    const rejected = spawnSync(launch, ["run", "example", join(alias, "output")], {
      cwd: work, env: { PATH: wrapped.path },
    });
    expect(rejected.status).toBe(120);
    expect(rejected.stderr.toString()).toContain("Invalid pytest fixture");
    expect(() => wrapped.verify()).toThrow("did not complete guarded uv execution");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("AC-2: the evaluator can read private sibling output after the command, including a nonzero exit", async () => {
  const { work, session, active, other } = setup();
  const guard = join(work, "guard");
  const snapshot = join(work, "snapshot");
  const scratch = join(work, "scratch");
  const shared = openSync(session, "r");
  try {
    mkdirSync(snapshot);
    mkdirSync(scratch);
    const wrapped = prepare(work, snapshot, guard, "/bin/true");
    const sibling = active + "-output";
    const otherFile = join(other, "file");
    const sentinel = join(session, "untouched");
    writeFileSync(otherFile, "protected");
    writeFileSync(sentinel, "original");
    writeFileSync(join(active, "input"), "source");
    const before = readFileSync(wrapped.audit);
    for (const code of [7, 0]) {
      const { result: status, siblingOutputs } = await withPrivateFixtureParent([active], async grants => {
        const child = spawnSync(guard, [scratch, ...grants.flatMap(p => ["--fixture", p]), "/bin/sh", "-ec", `
          test "$PWD" = "$1"
          test ! -e "$1-output" && test ! -e "$2" && test ! -e "$3" || exit 21
          mkdir "$1-output"
          cp input "$1-output/result"
          cp "$1-output/result" "result-$6"
          if (echo unexpected >> "$4") 2>/dev/null; then exit 22; fi
          if (echo unexpected >> "$5/file") 2>/dev/null; then exit 23; fi
          test "$(cat /proc/self/fd/3/untouched)" = original
          if (echo unexpected > /proc/self/fd/3/new) 2>/dev/null; then exit 24; fi
          exit "$6"
        `, "check", active, other, sentinel, wrapped.audit, snapshot, String(code)],
        { cwd: active, env: { PATH: "/usr/bin:/bin" }, stdio: ["ignore", "pipe", "pipe", shared] });
        expect(child.stderr.toString()).toBe("");
        return child.status;
      });
      expect(status).toBe(code);
      expect(siblingOutputs).toBe(1);
      expect(readFileSync(join(active, "result-" + code), "utf8")).toBe("source");
      expect(readFileSync(join(sibling, "result"), "utf8")).toBe("source");
      rmSync(sibling, { recursive: true });
      expect(readFileSync(otherFile, "utf8")).toBe("protected");
      expect(readFileSync(sentinel, "utf8")).toBe("original");
      expect(readFileSync(wrapped.audit)).toEqual(before);
      expect(existsSync(join(snapshot, "file"))).toBe(false);
    }
    await expect(withPrivateFixtureParent([active, other], async () => {
      expect(readFileSync(otherFile, "utf8")).toBe("protected");
      mkdirSync(sibling);
      throw new Error("lost command");
    })).rejects.toThrow("lost command");
    expect(existsSync(sibling)).toBe(false);
    expect(readFileSync(sentinel, "utf8")).toBe("original");
    expect(readFileSync(otherFile, "utf8")).toBe("protected");
    expect(readFileSync(join(active, "input"), "utf8")).toBe("source");
    await expect(withPrivateFixtureParent([active], async () => {
      renameSync(active, sibling);
      mkdirSync(active);
    })).rejects.toThrow("Active fixture replaced");
    expect(readFileSync(otherFile, "utf8")).toBe("protected");
    expect(readFileSync(sentinel, "utf8")).toBe("original");
  } finally {
    closeSync(shared);
    rmSync(work, { recursive: true, force: true });
  }
});

test("AC-2: sibling handoff cannot overwrite another entry or introduce links or pytest names", async () => {
  const { work, active, other } = setup();
  try {
    const output = active + "-output";
    mkdirSync(output);
    const overlapping = active + "_more0";
    mkdirSync(overlapping);
    for (const target of [output, other, active + "-extra0", active + "-current", overlapping + "-output"]) {
      await expect(withPrivateFixtureParent([active], async () => {
        mkdirSync(target);
        writeFileSync(join(target, "file"), "unexpected");
      })).rejects.toThrow("Unsafe sibling");
      expect(existsSync(join(target, "file"))).toBe(false);
    }
    await expect(withPrivateFixtureParent([active], async () => {
      mkdirSync(active + ".result");
      symlinkSync(other, active + ".result/link");
    })).rejects.toThrow("Unsafe sibling");
    expect(existsSync(active + ".result")).toBe(false);
    await expect(withPrivateFixtureParent([active], async () => {
      const directory = active + ".bytes";
      mkdirSync(directory);
      writeFileSync(join(directory, "\uFFFD"), "ordinary");
      symlinkSync(other, Buffer.concat([Buffer.from(directory + "/"), Buffer.from([255])]));
    })).rejects.toThrow("Unsafe sibling");
    expect(existsSync(active + ".bytes")).toBe(false);
    expect(existsSync(overlapping)).toBe(true);
    expect(existsSync(output)).toBe(true);
    expect(existsSync(other)).toBe(true);
    expect(existsSync(active)).toBe(true);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("AC-2: implicit launches use the one confirmed installation or stop regardless of argument form", () => {
  const { work, session, active, other } = setup();
  const snapshot = join(work, "snapshot");
  const guard = join(work, "guard");
  const uv = join(work, "synthetic-uv");
  try {
    mkdirSync(snapshot);
    writeFileSync(join(snapshot, "requirements.txt"), "example\n");
    writeFileSync(uv, `#!/bin/sh
set -eu
case "$1" in
  init) echo '[project]' > pyproject.toml ;;
  add) cp requirements.txt installed ;;
  run) project=\${UV_PROJECT:-$PWD}; cp "$project/installed" "\${3:-result}" || exit 8; exit 7 ;;
  sync) test "$2" = "--check" && test -f installed ;;
  *) exit 9 ;;
esac
`, { mode: 0o700 });
    const wrapped = prepare(work, snapshot, guard, uv);
    const invoke = (cwd: string, ...args: string[]) => spawnSync(join(work, "guarded-bin", "uv"), args, {
      cwd, env: { PATH: wrapped.path },
    });
    expect(invoke(work, "init").status).toBe(0);
    expect(invoke(work, "add", "-r", "requirements.txt").status).toBe(0);
    expect(invoke(active, "run", "example").status).toBe(7);
    expect(readFileSync(join(active, "result"), "utf8")).toBe("example\n");
    expect(invoke(session, "run", "example", "test_output0/relative").status).toBe(7);
    expect(invoke(session, "run", "example", join(active, "absolute")).status).toBe(7);
    for (const file of ["relative", "absolute"]) {
      expect(readFileSync(join(active, file), "utf8")).toBe("example\n");
    }
    expect(invoke(session, "run", "example").status).toBe(7);
    expect(existsSync(join(session, "result"))).toBe(false);
    wrapped.verify();
    const audit = readFileSync(wrapped.audit, "utf8").trim().split("\n").map(line => JSON.parse(line));
    const installed = audit.find(entry => entry.event === "checked" && entry.project);
    expect(audit.filter(entry => entry.implicitProject).map(entry => [entry.fixtureCount ?? 0, entry.project]))
      .toEqual([1, 1, 1, 0].map(count => [count, installed.project]));
    expect(audit.at(-1)).toEqual({ event: "environment", project: installed.project, status: 0 });
    expect(invoke(work, "init").status).toBe(0);
    const missing = invoke(other, "run", "example");
    expect(missing.status).toBe(120);
    expect(missing.stderr.toString()).toContain("No confirmed requirements installation");
    expect(invoke(session, "run", "example", join(other, "result")).status).toBe(120);
    expect(invoke(work, "add", "-r", "requirements.txt").status).toBe(0);
    expect(invoke(active, "init").status).toBe(0);
    const ambiguous = invoke(other, "run", "example");
    expect(ambiguous.status).toBe(120);
    expect(ambiguous.stderr.toString()).toContain("unique guarded project");
    expect(invoke(session, "run", "example", join(other, "result")).status).toBe(120);
    expect(existsSync(join(other, "result"))).toBe(false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("AC-2: distinguish native guard rejection from a missing receipt in the forwarder", () => {
  const { work } = setup();
  const snapshot = join(work, "snapshot");
  const guard = join(work, "guard");
  try {
    mkdirSync(snapshot);
    const wrapped = prepare(work, snapshot, guard, "/bin/true");
    const launch = join(work, "guarded-bin", "uv");
    renameSync(guard, guard + ".real");
    writeFileSync(guard, `#!/bin/sh
shift
status=0
"$0.real" "$0.missing" "$@" || status=$?
echo "$status" > "$0.status"
exit "$status"
`, { mode: 0o700 });
    const unconfirmed = spawnSync(launch, ["run", "example"], { cwd: work, env: { PATH: wrapped.path } });
    expect(readFileSync(guard + ".status", "utf8").trim()).toBe("125");
    expect(unconfirmed.status).toBe(120);
    expect(unconfirmed.stderr.toString()).toContain("did not confirm protected execution");
    expect(() => wrapped.verify()).toThrow("did not complete guarded uv execution");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
