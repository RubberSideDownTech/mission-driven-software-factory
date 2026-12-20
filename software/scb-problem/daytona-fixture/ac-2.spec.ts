import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixture, stageFixture, validateFixtureEvidence, type FixtureEvidence } from "./fixture.ts";

test("AC-2: staging never embeds bytes outside the fixture allowlist", () => {
  const workspace = mkdtempSync(join(tmpdir(), "scb-fixture-allowlist-"));
  try {
    const archive = join(workspace, "submission.tar");
    const destination = join(workspace, "staged");
    writeFileSync(archive, "Unapproved bytes.");
    expect(() => stageFixture(archive, destination)).toThrow("single allowlisted SCB submission");
    expect(existsSync(destination)).toBe(false);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});

test("AC-2: matching counts and reports cannot substitute different test identities", () => {
  const core = ["synthetic_one", "synthetic_two"];
  const functionality = Array.from({ length: 9 }, (_, i) => `synthetic_other_${i}`);

  function evidence(): FixtureEvidence {
    const evaluationBytes = Buffer.from(JSON.stringify({
      schema_version: 1,
      problem_name: fixture.problem,
      checkpoint_name: fixture.checkpoint,
      infrastructure_failure: false,
      pytest_exit_code: 1,
      pytest_collected: 11,
      test_collection_hash: fixture.collectionHash,
      pass_counts: { Core: 0, Functionality: 0, Regression: 0, Error: 0 },
      total_counts: { Core: 2, Functionality: 9, Regression: 0, Error: 0 },
      tests: {
        "checkpoint_1-Core": { passed: [], failed: core, skipped: [] },
        "checkpoint_1-Functionality": { passed: [], failed: functionality, skipped: [] },
      },
    }));
    const nativeReportBytes = Buffer.from(JSON.stringify({
      exitcode: 1,
      summary: { failed: 11, passed: 0, total: 11, collected: 11 },
      tests: [
        ...[...core, ...functionality].map((name) => ({
          nodeid: `test_fixture.py::${name}`, outcome: "failed",
        })),
      ],
    }));
    const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
    return {
      evaluationBytes,
      nativeReportBytes,
      submissionChecksum: `${fixture.archiveSha256}  submission.tar\n`,
      cliExit: "0\n",
      reportChecksums: `${digest(evaluationBytes)}  evaluation.json\n` +
        `${digest(nativeReportBytes)}  evaluation/report.json\n`,
    };
  }

  expect(() => validateFixtureEvidence(evidence())).toThrow("Core test identities do not match");
});
