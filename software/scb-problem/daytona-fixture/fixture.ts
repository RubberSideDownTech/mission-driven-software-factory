import submissionPin from "../fixtures/submission-pin.json" with { type: "json" };
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const fixture = {
  problem: "eve_jump_planner",
  checkpointNumber: 1,
  checkpoint: "checkpoint_1",
  evaluatorRevision: "de70a479acce7b565d2d0c772f48d7c881c15510",
  catalogRevision: "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451",
  archiveSha256: submissionPin.sha256,
  collectionHash: "782001463429343f090cafdae40781ed6ee16ec250a47d8461445ad943ab68a6",
  environment: "scb-grade-fixture-offline",
} as const;

const reportPaths = ["evaluation.json", "evaluation/report.json"] as const;

const categoryDigests = {
  Core: "188b68c5b5b7e0c692b5f308b1ae2cc8bee3f732e06d93fee07ee4d398bd991e",
  Functionality: "2cc97871e8b69625771706068e307a74420672d462ecd4f467cf9d3cb555fea7",
} as const;

export type FixtureEvidence = Readonly<{
  submissionChecksum: string;
  cliExit: string;
  reportChecksums: string;
  evaluationBytes: ArrayLike<number>;
  nativeReportBytes: ArrayLike<number>;
}>;

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function checksumLine(digest: string, path: string): string {
  return `${digest}  ${path}\n`;
}

export function stageFixture(archivePath: string, stagingDirectory: string): void {
  const archive = readFileSync(archivePath);
  if (sha256(archive) !== fixture.archiveSha256) {
    throw new Error("Archive does not match the single allowlisted SCB submission.");
  }
  const payload = readFileSync(new URL("./grade-payload.sh", import.meta.url)).toString("base64");
  const args = [
    archive.toString("base64"), fixture.archiveSha256, fixture.evaluatorRevision,
    fixture.catalogRevision, fixture.problem, fixture.checkpointNumber,
  ].map((value) => `'${value}'`).join(" ");
  const command = [
    'env -i PATH="$PATH" TMPDIR="${TMPDIR:-/tmp}"',
    'SCB_ROOT="${SCB_ROOT:?}" SCBENCH_PROBLEMS_PATH="${SCBENCH_PROBLEMS_PATH:?}"',
    'UV_CACHE_DIR="${UV_CACHE_DIR:?}" UV_OFFLINE=1 UV_PYTHON_DOWNLOADS=never',
    `bash -c "$(printf %s '${payload}' | base64 -d)" -- ${args}`,
  ].join(" ");
  const graph = `digraph GradeFixture {
    graph [goal="Evaluate the allowlisted public SCB fixture offline", on_failure="exit"]
    start [shape=Mdiamond]
    grade [shape=parallelogram, timeout="150s", max_retries=0, script=${JSON.stringify(command)}]
    exit [shape=Msquare]
    start -> grade -> exit
}
`;
  const artifacts = [
    ...reportPaths, "submission.sha256", "reports.sha256", "toolchain.txt",
    "slop-code.exit", "slop-code.stdout", "slop-code.stderr",
  ];
  const workflow = `_version = 1

[workflow]
graph = "grade.fabro"

[run.environment]
id = "${fixture.environment}"

[environments.${fixture.environment}]
provider = "daytona"

[environments.${fixture.environment}.network]
mode = "block"

[environments.${fixture.environment}.lifecycle]
preserve = false
stop_on_terminal = true

[run.clone]
enabled = false

[run.run_branch]
enabled = false

[run.artifacts]
include = ${JSON.stringify(artifacts.map((path) => `results/${path}`))}
`;
  mkdirSync(stagingDirectory, { mode: 0o700 });
  writeFileSync(join(stagingDirectory, "grade.fabro"), graph, { flag: "wx" });
  writeFileSync(join(stagingDirectory, "workflow.toml"), workflow, { flag: "wx" });
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

export function verifyFixtureEvidence(directory: string) {
  const read = (path: string) => readFileSync(join(directory, path));
  return validateFixtureEvidence({
    submissionChecksum: read("submission.sha256").toString("utf8"),
    cliExit: read("slop-code.exit").toString("utf8"),
    evaluationBytes: read(reportPaths[0]),
    nativeReportBytes: read(reportPaths[1]),
    reportChecksums: read("reports.sha256").toString("utf8"),
  });
}

export function validateFixtureEvidence(evidence: FixtureEvidence) {
  if (evidence.submissionChecksum !== checksumLine(fixture.archiveSha256, "submission.tar")) {
    throw new Error("Wrong submission checksum.");
  }
  if (evidence.cliExit !== "0\n") {
    throw new Error("The SCB CLI did not complete successfully.");
  }

  const evaluationBytes = Buffer.from(evidence.evaluationBytes);
  const reportBytes = Buffer.from(evidence.nativeReportBytes);
  const checksums = checksumLine(sha256(evaluationBytes), reportPaths[0]) +
    checksumLine(sha256(reportBytes), reportPaths[1]);
  if (evidence.reportChecksums !== checksums) {
    throw new Error("Retrieved SCB report checksums do not match.");
  }
  const evaluation = object(JSON.parse(evaluationBytes.toString()), reportPaths[0]);
  if (evaluation.schema_version !== 1 || evaluation.problem_name !== fixture.problem ||
      evaluation.checkpoint_name !== fixture.checkpoint) {
    throw new Error("Evaluation has the wrong target or schema.");
  }
  if (evaluation.infrastructure_failure !== false || evaluation.pytest_exit_code !== 1 ||
      evaluation.pytest_collected !== 11 || evaluation.test_collection_hash !== fixture.collectionHash) {
    throw new Error("Evaluation did not complete the expected test collection.");
  }
  const passed = object(evaluation.pass_counts, "pass_counts");
  const total = object(evaluation.total_counts, "total_counts");
  const expectedCounts = { Core: [0, 2], Functionality: [0, 9], Regression: [0, 0], Error: [0, 0] };
  if (Object.keys(passed).length !== 4 || Object.keys(total).length !== 4 ||
      Object.entries(expectedCounts).some(([category, [pass, count]]) =>
        passed[category] !== pass || total[category] !== count)) {
    throw new Error("Evaluation has unexpected category counts.");
  }

  const tests = object(evaluation.tests, "evaluation tests");
  const names = new Map<string, "passed" | "failed">();
  const expectedGroups = Object.entries(categoryDigests);
  if (Object.keys(tests).length !== expectedGroups.length) {
    throw new Error("Unexpected evaluation test groups.");
  }
  for (const [category, expected] of expectedGroups) {
    const group = object(tests[`${fixture.checkpoint}-${category}`], category);
    if (!Array.isArray(group.skipped) || group.skipped.length !== 0) {
      throw new Error(`Unexpected skipped tests in ${category}.`);
    }
    for (const outcome of ["passed", "failed"] as const) {
      const expectedSize = outcome === "failed" ? total[category] : 0;
      const groupNames = group[outcome];
      if (!Array.isArray(groupNames) || groupNames.length !== expectedSize) {
        throw new Error(`Incomplete ${category} ${outcome} tests.`);
      }
      for (const name of groupNames) {
        if (typeof name !== "string" || !name || names.has(name)) {
          throw new Error(`Invalid or duplicate ${category} test name.`);
        }

        names.set(name, outcome);
      }
      if (outcome === "failed" && sha256(Buffer.from(JSON.stringify([...groupNames].sort()))) !== expected) {
        throw new Error(`${category} test identities do not match the pinned collection.`);
      }
    }
  }

  const report = object(JSON.parse(reportBytes.toString()), reportPaths[1]);
  const summary = object(report.summary, "native report summary");
  if (report.exitcode !== 1 || summary.failed !== 11 || (summary.passed ?? 0) !== 0 ||
      summary.total !== 11 || summary.collected !== 11 ||
      !Array.isArray(report.tests) || report.tests.length !== 11) {
    throw new Error("Native report does not account for all 11 tests.");
  }
  const nodeIds = new Set<string>();
  for (const value of report.tests) {
    const test = object(value, "native report test");
    const nodeId = test.nodeid;
    if (typeof nodeId !== "string" || !nodeId.includes("::") || nodeIds.has(nodeId)) {
      throw new Error("Native report has an invalid or duplicate test node ID.");
    }
    const name = nodeId.slice(nodeId.lastIndexOf("::") + 2);
    const outcome = names.get(name);
    if (outcome === undefined || test.outcome !== outcome) {
      throw new Error("Native report test disagrees with the evaluation.");
    }
    names.delete(name);
    nodeIds.add(nodeId);
  }
  return { evaluation, report };
}
