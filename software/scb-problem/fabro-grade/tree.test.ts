import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pack, unpack } from "./tree.ts";

test("Fabro AC-2: preserve binary files, modes and empty directories", () => {
  const root = mkdtempSync(join(tmpdir(), "grade-transfer-"));
  try {
    const source = join(root, "source");
    const output = join(root, "output");
    mkdirSync(join(source, "empty"), { recursive: true, mode: 0o750 });
    writeFileSync(join(source, "file"), Buffer.from([0, 255]), { mode: 0o700 });
    unpack(pack(source), output);
    assert.deepEqual(pack(output), pack(source));
    symlinkSync("file", join(source, "link"));
    assert.throws(() => pack(source));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("Fabro AC-3: reject a result path outside its destination", () => {
  const root = mkdtempSync(join(tmpdir(), "grade-transfer-"));
  try {
    assert.throws(() => unpack([
      { path: "", bytes: null, mode: 448 },
      { path: "../escaped", bytes: "", mode: 384 },
    ], join(root, "grade")), /Invalid grader entry/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
