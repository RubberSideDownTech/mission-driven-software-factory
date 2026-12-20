import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launcherDeadlineMs, runLauncher, superviseLauncher } from "./launcher-limits.ts";

test("AC-13: the ordinary and fixture launch policies have distinct finite deadlines", () => {
  expect(launcherDeadlineMs("pinned")).toBe(600_000);
  expect(launcherDeadlineMs("isolated")).toBe(600_000);
  expect(launcherDeadlineMs("fixture")).toBe(15_000);
});

test("AC-3: the launched line has private scratch outside the attempt", async () => {
  const attempt = mkdtempSync(join(tmpdir(), "scb-task-"));
  try {
    const launcher = join(attempt, "launch");
    const created = spawnSync("/bin/sh", ["-c",
      "printf '%s\\n' '#!/bin/sh' 'test -d \"$TMPDIR\" && test \"$TMPDIR\" != \"$1\" && test \"$HOME\" = \"$TMPDIR\"' > \"$1\" && chmod 700 \"$1\"",
      "install", launcher,
    ]);
    expect(created.status).toBe(0);
    expect(await runLauncher(launcher, attempt, 2000)).toMatchObject({ kind: "exit", exit: { status: 0 } });
  } finally {
    rmSync(attempt, { recursive: true, force: true });
  }
});

test("AC-13: a real direct launcher is reaped on deadline without waiting for its stdout", async () => {
  const attempt = mkdtempSync(join(tmpdir(), "scb-launcher-limit-"));
  try {
    const processResult = await runLauncher("/bin/sh", attempt, 100);
    expect(processResult).toEqual({ kind: "exit", exit: { status: 0, signal: null } });

    const executable = join(attempt, "launch");
    const created = spawnSync("/bin/sh", ["-c",
      "printf '%s\\n' '#!/bin/sh' 'exec sleep 30' > \"$1\" && chmod 700 \"$1\"",
      "install", executable,
    ]);
    expect(created.status).toBe(0);
    const result = await runLauncher(executable, attempt, 100);
    expect(result).toMatchObject({ kind: "deadline", directCleanup: "reaped" });
    if (result.kind !== "deadline" || result.pid === null) throw new Error("Expected the stopped launcher PID.");
    expect(() => process.kill(result.pid!, 0)).toThrow();
  } finally {
    rmSync(attempt, { recursive: true, force: true });
  }
});

test("AC-13: unconfirmed cleanup stops waiting at the disposal ceiling without a second dispatch", async () => {
  const operations: Array<number | string> = [];
  const result = await superviseLauncher({
    pid: 42,
    exited: new Promise(() => {}),
    kill: () => { operations.push("kill"); },
    unref: () => { operations.push("unref"); },
  }, launcherDeadlineMs("pinned"), async (_, milliseconds) => {
    operations.push(milliseconds);
    return undefined;
  });
  expect(operations).toEqual([600_000, "kill", 120_000, "unref"]);
  expect(result).toEqual({ kind: "deadline", pid: 42, directCleanup: "unconfirmed" });
});
