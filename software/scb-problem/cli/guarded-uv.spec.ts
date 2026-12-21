import { expect, test } from "bun:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { text } from "node:stream/consumers";

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  test(`AC-2: watch output precedes exit and ${signal} reaches the guarded command`, async () => {
    const root = mkdtempSync(join(tmpdir(), "guard-stream-"));
    const config = join(root, "config.json");
    const audit = join(root, "audit");
    const uv = join(root, "test-uv");
    const snapshot = join(root, "snapshot");
    const guard = join(root, "test-guard");
    mkdirSync(snapshot);
    for (const dir of ["home", "tmp", "projects"]) mkdirSync(join(root, dir));
    writeFileSync(guard, '#!/bin/sh\nshift\nexec "$@"\n', { mode: 0o700 });
    writeFileSync(uv, `#!${process.execPath}
process.on("${signal}", () => process.exit(7));
process.stdout.write("ready\\n");
setTimeout(() => process.exit(8), 2000);
`, { mode: 0o700 });
    writeFileSync(config, JSON.stringify({ guard, uv, scratch: root, snapshot, audit, canaries: [] }));
    try {
      const child = spawn(process.execPath, [join(import.meta.dir, "guarded-uv.ts"), "forward", config, "run", "watch"]);
      const exited = once(child, "exit");
      const errors = text(child.stderr);
      const [message] = await once(child.stdout, "data");
      expect(message.toString()).toBe("ready\n");
      child.kill(signal);
      expect(await exited).toEqual([7, null]);
      expect(await errors).toBe("");
      const [start, checked] = readFileSync(audit, "utf8").trim().split("\n").map(line => JSON.parse(line));
      expect(start.phase).toBe("submission");
      expect(checked).toEqual({ event: "checked", id: start.id, status: 7 });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}
