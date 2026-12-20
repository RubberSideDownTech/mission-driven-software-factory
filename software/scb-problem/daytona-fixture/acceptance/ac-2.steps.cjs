const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, relative, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");
const { fixture, stageFixture, verifyFixtureEvidence } = require("../fixture.ts");

const syntheticSubmission = require("../../fixtures/synthetic-submission.cjs");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

function run(world, file, args, timeout, env = world.fixtureEnv) {
  const result = spawnSync(file, args, {
    cwd: world.fixtureStage, env, timeout, killSignal: "SIGKILL", encoding: "utf8",
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  return result;
}

Given("the synthetic submission staged for offline grading", function () {
  this.fixtureWorkspace = mkdtempSync(join(tmpdir(), "scb-daytona-fixture-"));
  this.fixtureStage = join(this.fixtureWorkspace, "stage");
  this.fixtureEnv = {
    PATH: process.env.PATH ?? "/usr/bin:/bin",
    FABRO_TELEMETRY: "off",
    HOME: join(this.fixtureWorkspace, "home"),
    TMPDIR: join(this.fixtureWorkspace, "tmp"),
  };
  mkdirSync(this.fixtureEnv.HOME, { mode: 0o700 });
  mkdirSync(this.fixtureEnv.TMPDIR, { mode: 0o700 });
  const archive = join(this.fixtureWorkspace, "submission.tar");
  writeFileSync(archive, syntheticSubmission());
  stageFixture(archive, this.fixtureStage);
});

function checkedGradeCommand(stage) {
  const graph = readFileSync(join(stage, "grade.fabro"), "utf8");
  const scripts = [...graph.matchAll(/\bscript=("(?:[^"\\]|\\.)*")\]/g)];
  assert.equal(scripts.length, 1, "The rendered graph must contain exactly one script.");
  const command = JSON.parse(scripts[0][1]);
  assert.doesNotMatch(command, /\bslop-code\b/, "The graph must not invoke another grader outside the payload.");
  const embedded = command.match(/bash -c "\$\(printf %s '([A-Za-z0-9+/=]+)' \| base64 -d\)"/);
  assert.ok(embedded, "The rendered command must decode the staged payload.");
  const payload = Buffer.from(embedded[1], "base64").toString("utf8");
  const cliReferences = payload.split("\n").filter((line) => /\bslop-code\b/.test(line));
  assert.deepEqual(cliReferences, [
    'test -x "$SCB_ROOT/.venv/bin/slop-code"',
    'timeout --foreground --kill-after=5s 145s slop-code eval-snapshot \\',
    '    > "$results/slop-code.stdout" 2> "$results/slop-code.stderr" || status=$?',
    'printf \'%s\\n\' "$status" > "$results/slop-code.exit"',
    '    printf \'SCB CLI exited %s; see results/slop-code.stderr\\n\' "$status" >&2',
  ], "The payload must invoke only the PATH-selected grader, not a direct or additional CLI.");
  return command;
}

function installCliRecorder(workspace, pinnedCli) {
  const bin = join(workspace, "recorder-bin");
  const log = join(workspace, "slop-code-argv");
  const quote = (value) => `'${value.replaceAll("'", "'\\''")}'`;
  mkdirSync(bin, { mode: 0o700 });
  writeFileSync(join(bin, "slop-code"), [
    "#!/bin/bash",
    "set -eu",
    "umask 077",
    `target=${quote(pinnedCli)}`,
    `printf '%s\\0' "$PWD" "$target" "$@" >> ${quote(log)}`,
    'exec "$target" "$@"',
    "",
  ].join("\n"), { mode: 0o700, flag: "wx" });
  return { bin, log };
}

When("the staged grade command runs in the isolated offline runner", { timeout: 180000 }, function () {
  assert.equal(process.env.UV_OFFLINE, "1", "Provision the offline runner with UV_OFFLINE=1.");
  const env = { ...this.fixtureEnv, UV_OFFLINE: "1" };
  for (const key of ["SCB_ROOT", "SCBENCH_PROBLEMS_PATH", "UV_CACHE_DIR"]) {
    assert.ok(process.env[key], `The offline runner must provision ${key}.`);
    env[key] = realpathSync(process.env[key]);
  }
  this.pinnedScbRoot = env.SCB_ROOT;
  this.pinnedCli = join(env.SCB_ROOT, ".venv/bin/slop-code");
  const command = checkedGradeCommand(this.fixtureStage);
  const recorder = installCliRecorder(this.fixtureWorkspace, this.pinnedCli);
  this.fixtureCliLog = recorder.log;
  env.PATH = `${recorder.bin}:${env.PATH}`;
  const result = run(this, "bash", ["-c", command], 165000, env);
  const workerResults = join(this.fixtureStage, "results");
  const stderr = join(workerResults, "slop-code.stderr");
  assert.equal(result.status, 0, [result.stdout, result.stderr,
    existsSync(stderr) ? readFileSync(stderr, "utf8") : ""].join("\n"));
  this.retrievedFixture = join(this.fixtureWorkspace, "retrieved");
  cpSync(workerResults, this.retrievedFixture, { recursive: true });
});

Then("the pinned SCB CLI was called exactly once for eve_jump_planner checkpoint 1", function () {
  const recorded = readFileSync(this.fixtureCliLog, "utf8").split("\0");
  const submission = recorded[3];
  assert.ok(submission, "The recorded call must identify its submission directory.");
  const scratch = dirname(submission);
  assert.match(relative(this.fixtureEnv.TMPDIR, scratch), /^scb-fixture\.[A-Za-z0-9]{8}$/);
  assert.deepEqual(recorded, [
    this.pinnedScbRoot, this.pinnedCli, "eval-snapshot", join(scratch, "submission"),
    "-o", join(scratch, "eval"), "-p", "eve_jump_planner", "-c", "1",
    "-e", "configs/environments/local-py.yaml", "",
  ], "Expected exactly one complete invocation of the pinned grader.");
});

Then("the retrieved native evidence shows 11 collected tests with 0 passed and 11 failed", function () {
  const { evaluation, report } = verifyFixtureEvidence(this.retrievedFixture);
  assert.equal(evaluation.test_collection_hash, fixture.collectionHash);
  assert.equal(evaluation.infrastructure_failure, false);
  assert.equal(evaluation.pytest_exit_code, 1);
  assert.equal(report.exitcode, 1);
  assert.deepEqual(
    Object.fromEntries(["failed", "passed", "total", "collected"].map((key) => [key, report.summary[key] ?? 0])),
    { failed: 11, passed: 0, total: 11, collected: 11 },
  );
  assert.equal(report.tests.length, 11);
  const toolchain = readFileSync(join(this.retrievedFixture, "toolchain.txt"), "utf8");
  assert.ok(toolchain.includes(`evaluatorRevision=${fixture.evaluatorRevision}\n`));
  assert.ok(toolchain.includes(`catalogRevision=${fixture.catalogRevision}\n`));
});

function refreshReportChecksums(directory) {
  writeFileSync(join(directory, "reports.sha256"), ["evaluation.json", "evaluation/report.json"]
    .map((path) => `${sha256(join(directory, path))}  ${path}\n`).join(""));
}

Then("independent verification rejects wrong targets, wrong counts, and partial or mismatched reports", function () {
  const cases = [
    ["evaluation.json", (data) => { data.problem_name = "file_backup"; }, /wrong target/],
    ["evaluation.json", (data) => { data.checkpoint_name = "checkpoint_2"; }, /wrong target/],
    ["evaluation.json", (data) => { data.pass_counts.Core = 1; }, /category counts/],
    ["evaluation.json", (data) => { data.infrastructure_failure = true; }, /did not complete/],
    ["evaluation.json", (data) => { data.tests["checkpoint_1-Core"].failed = []; }, /Incomplete/],
    ["evaluation/report.json", (data) => { data.tests.pop(); }, /all 11 tests/],
    ["evaluation/report.json", (data) => { data.tests[0].nodeid = "other.py::test_other"; }, /disagrees/],
  ];
  for (const [index, [path, mutate, expected]] of cases.entries()) {
    const copy = join(this.fixtureWorkspace, `modified-${index}`);
    cpSync(this.retrievedFixture, copy, { recursive: true });
    const file = join(copy, path);
    const data = json(file);
    mutate(data);
    writeFileSync(file, JSON.stringify(data));
    assert.throws(() => verifyFixtureEvidence(copy), /report checksums do not match/);
    refreshReportChecksums(copy);
    assert.throws(() => verifyFixtureEvidence(copy), expected);
  }
  const incomplete = join(this.fixtureWorkspace, "missing-native-report");
  cpSync(this.retrievedFixture, incomplete, { recursive: true });
  rmSync(join(incomplete, "evaluation/report.json"));
  assert.throws(() => verifyFixtureEvidence(incomplete), { code: "ENOENT" });
});

Then("independent verification rejects a matching report pair that substitutes a Core test identity", function () {
  const copy = join(this.fixtureWorkspace, "substituted-identity");
  cpSync(this.retrievedFixture, copy, { recursive: true });
  const evaluationPath = join(copy, "evaluation.json");
  const reportPath = join(copy, "evaluation/report.json");
  const evaluation = json(evaluationPath);
  const report = json(reportPath);
  const core = evaluation.tests["checkpoint_1-Core"];
  const original = report.tests.find(({ nodeid }) => nodeid.endsWith(`::${core.failed[0]}`));
  assert.equal(original?.outcome, "failed");
  core.failed[0] = "test_substitute";
  original.nodeid = "synthetic.py::test_substitute";
  writeFileSync(evaluationPath, JSON.stringify(evaluation));
  writeFileSync(reportPath, JSON.stringify(report));
  refreshReportChecksums(copy);

  assert.throws(() => verifyFixtureEvidence(copy), /Core test identities do not match/);
});

When("Fabro validates the staged fixture graph", { timeout: 20000 }, function () {
  this.fixtureValidation = run(this, "fabro", ["validate", "--no-upgrade-check", "grade.fabro"], 15000);
});

Then("the scripted fixture graph passes validation without producing grading results", function () {
  assert.equal(this.fixtureValidation.status, 0,
    `${this.fixtureValidation.stdout}\n${this.fixtureValidation.stderr}`);
  assert.equal(existsSync(join(this.fixtureStage, "results")), false);
});

After({ tags: "@scb_daytona_fixture_ac2" }, function () {
  if (this.fixtureWorkspace) rmSync(this.fixtureWorkspace, { recursive: true, force: true });
});
