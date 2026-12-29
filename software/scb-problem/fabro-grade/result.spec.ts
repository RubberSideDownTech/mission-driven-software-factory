import { expect, test } from "bun:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { retainEvaluation } from "../cli/evaluate.ts";
import { collectResult, restoreGrade, resultArtifacts, writeGrade, writeResult } from "./result.ts";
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

for (const rejected of [true, false]) {
  test(`AC-3/4: ${rejected ? "retain rejected native output only as diagnostics" : "restore a verified grade"} after removal`, () => {
    fixture(worker => fixture(controller => {
      const grade = join(worker, "grade");
      const native = join(worker, "native");
      const audit = join(worker, "audit");
      mkdirSync(grade);
      mkdirSync(join(native, "evaluation"), { recursive: true });
      writeFileSync(join(native, "evaluation.json"), "native verdict");
      writeFileSync(join(native, "evaluation/report.json"), "test report");
      writeFileSync(audit, "launch records\n");
      const retain = () => retainEvaluation(native, grade, {
        audit,
        verify() {
          writeFileSync(audit, `environment ${rejected ? "rejected" : "verified"}\n`, { flag: "a" });
          if (rejected) throw new Error("missing dependency");
        },
      });
      if (rejected) expect(retain).toThrow("missing dependency");
      else retain();
      writeGrade(worker, grade, rejected ? "incomplete" : "complete");
      const data = collectResult(controller, name => copyFileSync(join(worker, name), join(controller, name)));
      rmSync(worker, { recursive: true });
      const output = join(controller, "output");
      mkdirSync(output);
      writeFileSync(join(output, "fabro-release.json"), "receipt");
      const restore = () => restoreGrade(data, output);
      if (rejected) {
        expect(restore).toThrow("Diagnostic evidence");
        for (const name of ["evaluation.json", "report.json", "quality.json"]) {
          expect(existsSync(join(output, name))).toBe(false);
          expect(existsSync(join(output, "incomplete", name))).toBe(false);
        }
      } else restore();
      const evidence = rejected ? join(output, "incomplete") : output;
      const reports = rejected ? join(evidence, "diagnostics") : output;
      if (rejected) expect(readFileSync(join(reports, "rejection.txt"), "utf8")).toBe("missing dependency\n");
      expect(readFileSync(join(output, "fabro-release.json"), "utf8")).toBe("receipt");
      expect(readFileSync(join(reports, "evaluation.json"), "utf8")).toBe("native verdict");
      expect(readFileSync(join(reports, "report.json"), "utf8")).toBe("test report");
      expect(readFileSync(join(evidence, "uv-guard.jsonl"), "utf8")).toBe(
        `launch records\nenvironment ${rejected ? "rejected" : "verified"}\n`,
      );
    }));
  });
}
