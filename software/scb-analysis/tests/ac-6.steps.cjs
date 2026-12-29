const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const {
  chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync,
  statSync, symlinkSync, utimesSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const root = resolve(__dirname, "../../..");
const executable = join(root, "software/scb-problem/scb");
const archive = require("./synthetic-trial.cjs");
const fixtures = join(root, "stories/fixtures/scb-handoffs");

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function put(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

function copy(staged, source, destination = source) {
  const path = join(staged, destination);
  mkdirSync(dirname(path), { recursive: true });
  copyFileSync(join(archive, source), path);
}

function stage(world) {
  world.interruptionWorkspace = mkdtempSync(join(tmpdir(), "scb-analysis-ac6-"));
  mkdirSync(join(world.interruptionWorkspace, "home"));
  return join(world.interruptionWorkspace, "before-relocation");
}

function relocate(world, staged) {
  const trial = join(world.interruptionWorkspace, "trial");
  renameSync(staged, trial);
  return trial;
}

Given("the relocated AC-6 archive with three completed grades", function () {
  const staged = stage(this);
  const index = json(join(archive, "problem-run.json"));
  copy(staged, "problem-run.json");
  for (const row of index.results) {
    for (const field of ["verdict", "submission", "digest"]) copy(staged, row[field]);
  }
  relocate(this, staged);
});

function passingDiagnostic(original) {
  const tests = Object.fromEntries(Object.entries(original.tests).map(([name, group]) => [
    name, { passed: [...group.passed, ...group.failed], failed: [], skipped: group.skipped },
  ]));
  return { ...original, tests, pytest_exit_code: 0, pass_counts: original.total_counts };
}

function relocateEvidenceSplit(world, caseName, interrupted = false) {
  const staged = stage(world);
  const { run, attempt, measurement } = json(join(fixtures, "v1.json"));
  const split = json(join(fixtures, "evidence-split.json"));
  const example = split.examples[0];
  const launcherCase = split.cases.find(({ name }) => name === caseName);
  assert.ok(launcherCase);
  const archived = json(join(archive, "problem-run.json"));
  const [first, second] = run.results;

  copy(staged, archived.results[0].verdict, first.verdict);
  for (const field of ["submission", "digest"]) copy(staged, archived.results[0][field], first[field]);
  put(join(staged, "attempts", "a1", "attempt.json"), { ...attempt, attemptId: "a1" });
  const attemptDirectory = join(staged, "attempts", launcherCase.expectedAttemptId);
  const { outcome, ...partial } = example.attempt;
  world.ac6Attempt = caseName === "reported" ? example.attempt : { ...partial, outcome: null };
  put(join(attemptDirectory, "attempt.json"), world.ac6Attempt);
  mkdirSync(join(attemptDirectory, world.ac6Attempt.startingFiles), { recursive: true });
  put(join(attemptDirectory, example.attempt.nativeEvidence.path), example.native);
  if (typeof launcherCase.result === "string") {
    writeFileSync(join(attemptDirectory, "result.json"), launcherCase.result);
  } else if (launcherCase.result !== null) {
    put(join(attemptDirectory, "result.json"), launcherCase.result);
  }

  if (caseName !== "reported") {
    run.reason = launcherCase.controllerFailure;
    Object.assign(second, {
      implementation: null, evaluation: "skipped", purpose: null,
      verdict: null, submission: null, digest: null,
    });
  } else {
    for (const field of ["submission", "digest"]) copy(staged, archived.results[1][field], second[field]);
    mkdirSync(join(attemptDirectory, launcherCase.result.snapshot), { recursive: true });
    mkdirSync(join(attemptDirectory, launcherCase.result.evidence), { recursive: true });
    const original = json(join(archive, archived.results[1].verdict));
    if (interrupted) {
      second.evaluation = "interrupted";
      second.verdict = "checkpoint_2/grader/partial-evaluation.json";
      put(join(staged, second.verdict), { ...original, infrastructure_failure: true });
    } else {
      put(join(staged, second.verdict), passingDiagnostic(original));
    }
  }
  world.ac6Measurement = {
    ...measurement,
    quality: { ...measurement.quality, report: null },
    graderAttempts: caseName === "reported"
      ? [{ ...measurement.graderAttempts[0], elapsedMs: null, chargeUsd: 0 }]
      : [],
  };
  put(join(staged, second.evidence, "measurement.json"), world.ac6Measurement);
  put(join(staged, "problem-run.json"), run);
  world.ac6Trial = relocate(world, staged);
  world.ac6Case = launcherCase;
  world.ac6StopReason = run.reason;
}

Given("a relocated evidence-split-01 package with a {string} launcher result", function (caseName) {
  relocateEvidenceSplit(this, caseName);
});

Given("checkpoint one failed tests and checkpoint two timed out with a diagnostic file showing 19 of 19 passes", function () {
  relocateEvidenceSplit(this, "reported");
  const index = json(join(this.ac6Trial, "problem-run.json"));
  const [first, second] = index.results;
  assert.equal(json(join(this.ac6Trial, first.verdict)).pytest_exit_code, 1);
  this.diagnosticPath = second.verdict;
  const verdict = json(join(this.ac6Trial, this.diagnosticPath));
  assert.equal(verdict.pytest_exit_code, 0);
  assert.deepEqual(verdict.pass_counts, verdict.total_counts);
  assert.equal(Object.values(verdict.total_counts).reduce((sum, n) => sum + n, 0), 19);
});

Given("the index selects that file as a valid verdict", function () {
  assert.equal(json(join(this.ac6Trial, "problem-run.json")).results[1].evaluation, "valid");
});

Given("the index links to that file but records an interrupted evaluation", function () {
  const path = join(this.ac6Trial, "problem-run.json");
  const index = json(path);
  index.results[1].evaluation = "interrupted";
  put(path, index);
});

function launcherResultPath(world) {
  return join(world.ac6Trial, "attempts", world.ac6Case.expectedAttemptId, "result.json");
}

function matchingLauncherResult() {
  return json(join(fixtures, "v1.json")).result;
}

Given("a relocated evidence-split-01 package with a matching v1 timeout result whose reason is empty", function () {
  relocateEvidenceSplit(this, "malformed");
  const result = { ...matchingLauncherResult(), reason: "" };
  assert.equal(result.version, 1);
  assert.equal(result.attemptId, this.ac6Case.expectedAttemptId);
  assert.equal(result.status, "timed_out");
  put(launcherResultPath(this), result);
  this.ac6LauncherObservation = ["malformed", /invalid status, reason or evidence links/i];
});

Given("a relocated evidence-split-01 package whose launcher result path leads outside the run", function () {
  relocateEvidenceSplit(this, "deadline");
  const outside = join(this.interruptionWorkspace, "outside-result.json");
  const matching = matchingLauncherResult();
  assert.equal(matching.attemptId, this.ac6Case.expectedAttemptId);
  put(outside, matching);
  const path = launcherResultPath(this);
  symlinkSync("../../../outside-result.json", path);
  const old = new Date("2000-01-01T00:00:00Z");
  const { mtime } = statSync(outside);
  utimesSync(outside, old, mtime);
  const { atimeMs } = statSync(outside);
  assert.deepEqual(json(path), matching);
  assert.ok(statSync(outside).atimeMs > atimeMs, "A read of the outside result must be observable");
  utimesSync(outside, old, mtime);
  this.ac6OutsideResult = { path: outside, atimeMs };
  this.ac6LauncherObservation = ["unavailable", /could not be safely resolved/i];
});

Given("a relocated evidence-split-01 package whose launcher result path is {string}", function (condition) {
  relocateEvidenceSplit(this, "deadline");
  const path = launcherResultPath(this);
  if (condition === "looping") {
    symlinkSync("result.json", path);
    assert.throws(() => readFileSync(path), { code: "ELOOP" });
    this.ac6LauncherObservation = ["unavailable", /could not be safely resolved/i];
    return;
  }

  assert.equal(condition, "inaccessible");
  this.ac6RestrictedDirectory = join(this.ac6Trial, "restricted");
  put(join(this.ac6RestrictedDirectory, "result.json"), matchingLauncherResult());
  symlinkSync("../../restricted/result.json", path);
  chmodSync(this.ac6RestrictedDirectory, 0o600);
  assert.throws(() => readFileSync(path), { code: "EACCES" },
    "Run the permission test as the unprivileged test user");
  this.ac6LauncherObservation = ["unavailable", /permission denied/i];
});

Given("a relocated evidence-split-01 package whose diagnostic evaluation was interrupted", function () {
  relocateEvidenceSplit(this, "reported", true);
});

When("the analyst opens the AC-6 report through scb analyze", function () {
  const cwd = this.interruptionWorkspace;
  const result = spawnSync(executable, ["analyze", "--run", "./trial", "--output", "./analysis"], {
    cwd,
    env: {
      HOME: join(cwd, "home"),
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      TMPDIR: cwd,
      BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    },
    encoding: "utf8",
    timeout: 5000,
    killSignal: "SIGKILL",
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  this.ac6Report = json(join(cwd, "analysis", "report.json"));
});

Then("the archived run is complete with failing grades and no observed controller duration", function () {
  const { run, checkpoints } = this.ac6Report;
  assert.equal(run.status, "complete");
  assert.equal(run.reason, null);
  assert.equal(run.elapsedMs, null);
  assert.deepEqual(checkpoints.map(({ checkpoint }) => checkpoint), ["checkpoint_1", "checkpoint_2", "checkpoint_3"]);
  for (const { verdict, correctness } of checkpoints) {
    assert.equal(verdict.selected, true);
    assert.equal(verdict.data.pytest_exit_code, 1);
    assert.equal(correctness.kind, "normal");
    assert.ok(correctness.counts.strict.passed < correctness.counts.strict.total);
  }
});

function stoppedCheckpoint(world) {
  const { run, checkpoints } = world.ac6Report;
  assert.equal(run.status, "stopped");
  assert.equal(run.reason, world.ac6StopReason);
  assert.equal(checkpoints[0].correctness.kind, "normal");
  assert.equal(checkpoints[0].verdict.data.pytest_exit_code, 1);
  assert.equal(checkpoints[1].checkpoint, "checkpoint_2");
  return checkpoints[1];
}

function assertReportedTimeout(checkpoint, launcherCase) {
  assert.equal(checkpoint.implementation, "timed_out");
  assert.equal(checkpoint.purpose, "diagnostic");
  assert.deepEqual(checkpoint.attempts[0].launcherResult, {
    path: "attempts/a2/result.json",
    state: "reported",
    outcome: "timed_out",
    reason: launcherCase.result.reason,
    snapshot: launcherCase.result.snapshot,
    evidence: launcherCase.result.evidence,
  });
}

Then("checkpoint two keeps the timeout and a diagnostic grade of 19 out of 19", function () {
  const checkpoint = stoppedCheckpoint(this);
  assertReportedTimeout(checkpoint, this.ac6Case);
  assert.equal(checkpoint.verdict.selected, true);
  assert.equal(checkpoint.verdict.path, this.diagnosticPath);
  assert.equal(checkpoint.verdict.evaluation, "valid");
  assert.equal(checkpoint.verdict.data.pytest_exit_code, 0);
  assert.equal(checkpoint.correctness.kind, "diagnostic");
  assert.deepEqual(checkpoint.correctness.counts.strict, { passed: 19, total: 19, passRate: 1 });
  assert.equal(this.ac6Report.correctness.observedDiagnosticCheckpoints, 1);
});

Then("checkpoint two keeps the timeout and the file link but has no diagnostic grade", function () {
  const checkpoint = stoppedCheckpoint(this);
  assertReportedTimeout(checkpoint, this.ac6Case);
  assert.deepEqual(checkpoint.verdict, {
    indexVersion: 1, evaluation: "interrupted", selected: false, path: this.diagnosticPath,
  });
  assert.equal(checkpoint.correctness.kind, "unavailable");
  assert.equal(Object.hasOwn(checkpoint.correctness, "counts"), false);
  assert.equal(this.ac6Report.correctness.observedDiagnosticCheckpoints, 0);
});

Then("the stopped run has one normal grade and zero strict solves out of three planned checkpoints", function () {
  const summary = this.ac6Report.correctness;
  assert.equal(summary.observedNormalCheckpoints, 1);
  assert.equal(summary.observedUnknownPurposeCheckpoints, 0);
  for (const metric of ["strict", "isolated", "core"]) {
    assert.deepEqual(summary[metric], { solved: 0, total: 3, percent: 0 });
  }
  assert.equal(summary.wholeProblemStatus, "not_solved");
});

Then("the report keeps the controller reason and partial attempt evidence without a line outcome", function () {
  const checkpoint = stoppedCheckpoint(this);
  assert.equal(checkpoint.implementation, null);
  assert.equal(checkpoint.verdict.evaluation, "skipped");
  assert.equal(checkpoint.correctness.kind, "unavailable");
  assert.equal(Object.hasOwn(checkpoint.correctness, "counts"), false);
  const [attempt] = checkpoint.attempts;
  assert.equal(attempt.attemptId, this.ac6Case.expectedAttemptId);
  assert.deepEqual(attempt.record, { path: "attempts/a2/attempt.json", data: this.ac6Attempt });
  const { nativeEvidence } = attempt.record.data;
  assert.ok(json(join(this.ac6Trial, dirname(attempt.record.path), nativeEvidence.path)).runId);
  const expected = this.ac6LauncherObservation ?? {
    deadline: ["unavailable", /missing or unreadable/i],
    missing: ["unavailable", /missing or unreadable/i],
    malformed: ["malformed", /not a JSON object/i],
    mismatched: ["mismatched", /attempt ID does not match/i],
  }[this.ac6Case.name];
  assert.equal(attempt.launcherResult.path, "attempts/a2/result.json");
  assert.equal(attempt.launcherResult.state, expected[0]);
  assert.equal(attempt.launcherResult.outcome, null);
  assert.match(attempt.launcherResult.reason, expected[1]);
  assert.equal(Object.hasOwn(attempt.launcherResult, "snapshot"), false);
});

Then("the launcher result outside the run was not read", function () {
  const { path, atimeMs } = this.ac6OutsideResult;
  assert.equal(statSync(path).atimeMs, atimeMs);
});

Then("the report shows the matching timeout and links to the interrupted evaluation without publishing a grade", function () {
  const checkpoint = stoppedCheckpoint(this);
  assertReportedTimeout(checkpoint, this.ac6Case);
  assert.deepEqual(checkpoint.verdict, {
    indexVersion: 1, evaluation: "interrupted", selected: false,
    path: "checkpoint_2/grader/partial-evaluation.json",
  });
  assert.equal(json(join(this.ac6Trial, checkpoint.verdict.path)).infrastructure_failure, true);
  assert.equal(checkpoint.correctness.kind, "unavailable");
  assert.equal(Object.hasOwn(checkpoint.correctness, "counts"), false);
  assert.equal(this.ac6Report.correctness.observedDiagnosticCheckpoints, 0);
});

Then("the third checkpoint has not started and has no grade", function () {
  const checkpoint = this.ac6Report.checkpoints[2];
  assert.equal(checkpoint.checkpoint, "checkpoint_3");
  assert.equal(checkpoint.implementation, "not_started");
  assert.equal(checkpoint.verdict.evaluation, "not_started");
  assert.equal(checkpoint.verdict.selected, false);
  assert.equal(checkpoint.correctness.kind, "unavailable");
  assert.equal(Object.hasOwn(checkpoint.correctness, "counts"), false);
  assert.deepEqual(checkpoint.attempts, []);
  assert.equal(checkpoint.measurement, null);
});

Then("missing measurements remain distinct from recorded zeros", function () {
  const { run, checkpoints } = this.ac6Report;
  assert.equal(run.elapsedMs, null);
  const second = checkpoints[1];
  assert.equal(second.attempts[0].record.data.chargeUsd, null);
  assert.equal(second.attempts[0].record.data.tokens.cached, 0);
  assert.equal(second.attempts[0].record.data.tokens.reasoning, null);
  assert.deepEqual(second.measurement.data, this.ac6Measurement);
});

After({ tags: "@scb_analysis_ac6" }, function () {
  if (this.ac6RestrictedDirectory) chmodSync(this.ac6RestrictedDirectory, 0o700);
  if (this.interruptionWorkspace) rmSync(this.interruptionWorkspace, { recursive: true, force: true });
});
