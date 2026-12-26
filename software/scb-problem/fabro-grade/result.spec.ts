import { expect, test } from "bun:test";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectResult, resultArtifacts, writeResult } from "./result.ts";
import { messageLimit } from "./tree.ts";

const MiB = 1024 * 1024;

function fixture(check: (directory: string) => void) {
  const directory = mkdtempSync(join(tmpdir(), "grade-result-"));
  try {
    check(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("AC-4: reconstruct complete results through Fabro's per-artifact ceiling", () => {
  for (const size of [1, 8 * MiB, 10 * MiB + 1, messageLimit]) {
    fixture(worker => fixture(controller => {
      const original = Buffer.alloc(size, 42);
      original[size - 1] = 255;
      writeResult(worker, original);
      const received = collectResult(controller, name => {
        expect(resultArtifacts).toContain(name);
        const item = join(worker, name);
        expect(readFileSync(item).length).toBeLessThanOrEqual(10 * MiB);
        copyFileSync(item, join(controller, name));
      });
      expect(received.equals(original)).toBe(true);
    }));
  }
});

test("AC-3: reject missing, truncated and altered artifacts before unpacking", () => {
  fixture(directory => {
    const collect = () => collectResult(directory, () => {});
    expect(collect).toThrow();
    writeResult(directory, Buffer.alloc(8 * MiB + 2, 1));
    const last = join(directory, "scb-result.1");
    rmSync(last);
    expect(collect).toThrow();
    writeFileSync(last, Buffer.from([1]));
    expect(collect).toThrow(/Truncated/);
    writeFileSync(last, Buffer.from([1, 2]));
    expect(collect).toThrow(/digest/);
  });
});

test("AC-3: reject out-of-bounds packages and do not fetch worker-selected names", () => {
  fixture(directory => {
    expect(() => writeResult(directory, Buffer.alloc(messageLimit + 1))).toThrow(/size/);
    for (const bytes of [0, 1.5, messageLimit + 1, "1"]) {
      writeFileSync(join(directory, "scb-result.json"), JSON.stringify({ bytes, sha256: "a".repeat(64) }));
      const names: string[] = [];
      expect(() => collectResult(directory, name => names.push(name))).toThrow(/manifest/);
      expect(names).toEqual(["scb-result.json"]);
    }
  });
});
