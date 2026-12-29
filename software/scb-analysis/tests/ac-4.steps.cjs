const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const {
  copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const root = resolve(__dirname, "../../..");
const executable = join(root, "software/scb-problem/scb");
const archive = require("./synthetic-trial.cjs");
const fixture = join(root, "stories/fixtures/scb-handoffs/v1.json");

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function put(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

function copy(source, destination) {
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}

function stage(world) {
  world.correctnessWorkspace = mkdtempSync(join(tmpdir(), "scb-analysis-ac4-"));
  mkdirSync(join(world.correctnessWorkspace, "home"));
  return join(world.correctnessWorkspace, "before-relocation");
}

function relocate(world, staged) {
  renameSync(staged, join(world.correctnessWorkspace, "trial"));
}

Given("the relocated eve_jump_planner archive and an extra unselected verdict copy", function () {
  const staged = stage(this);
  const index = json(join(archive, "problem-run.json"));
  copy(join(archive, "problem-run.json"), join(staged, "problem-run.json"));
  for (const row of index.results) {
    for (const field of ["verdict", "submission", "digest"]) {
      copy(join(archive, row[field]), join(staged, row[field]));
    }
  }
  const first = index.results[0];
  const selected = json(join(archive, first.verdict));
  put(join(staged, first.checkpoint, "grader", "evaluation.json"), {
    ...selected, pytest_exit_code: 0, pass_counts: selected.total_counts,
  });
  relocate(this, staged);
});

Given("a pinned normal grade where both collected tests passed and the extra test {word}", function (extra) {
  assert.ok(["failed", "passed"].includes(extra));
  const passed = extra === "passed" ? 3 : 2;
  const ids = ["a", "b", "example[two words]"];
  const staged = stage(this);
  const { run } = json(fixture);
  const row = run.results[0];
  row.verdict = "linked/evaluation.json";
  run.results = [row];
  run.checkpoints = [row.checkpoint];
  run.evidenceKind = "pinned-offline";
  run.status = "complete";
  run.reason = null;
  put(join(staged, "problem-run.json"), run);
  put(join(staged, row.verdict), syntheticVerdict(row.checkpoint, [
    ["Core", ids.slice(0, passed), ids.slice(passed)],
  ], {
    pytest_collected: 2, test_collection_hash: "21c861ee3c28c30696410069a40f51ef53f37f036b701bcf587195119ea07c64",
    pass_counts: { Core: passed, Regression: 0, Functionality: 0, Error: 0 },
    total_counts: { Core: 3, Regression: 0, Functionality: 0, Error: 0 },
  }));
  const report = {
    exitcode: extra === "failed" ? 1 : 0,
    summary: { passed, failed: 3 - passed, total: 3, collected: 3 },
    tests: [ids[1], ids[0], ids[2]].map((id, i) => {
      const outcome = i === 2 ? extra : "passed";
      return {
        nodeid: "test_checkpoint_1.py::" + id, keywords: [], outcome,
        setup: { outcome: "passed" }, call: { outcome }, teardown: { outcome: "passed" },
      };
    }),
  };
  put(join(staged, "linked/report.json"), report);
  put(join(staged, "checkpoint_1/grader/report.json"), report);
  relocate(this, staged);
});

Given("the selected evidence has {string}", function (problem) {
  const folder = join(this.correctnessWorkspace, "trial/linked");
  const path = join(folder, "evaluation.json");
  const verdict = json(path);
  const indexPath = join(this.correctnessWorkspace, "trial/problem-run.json");
  const index = json(indexPath);
  if (problem === "an absent execution report") return rmSync(join(folder, "report.json"));
  if (problem === "a hash but no pinned run marker or execution report") {
    delete index.evidenceKind;
    put(indexPath, index);
    return rmSync(join(folder, "report.json"));
  }
  if (problem === "a different catalog revision") return put(indexPath, { ...index, revision: "other" });
  if (problem === "a different evaluator revision") return put(indexPath, { ...index, evaluatorRevision: "other" });
  if (problem === "a pinned run with no collection hash") delete verdict.test_collection_hash;
  else if (problem === "a different collection hash") verdict.test_collection_hash = "a".repeat(64);
  else if (problem === "an unexplained count") verdict.pytest_collected++;
  else if (problem === "a changed result with no change in totals") {
    verdict.tests["checkpoint_1-Core"].passed = ["example[two words]", "b"];
    verdict.tests["checkpoint_1-Core"].failed = ["a"];
  } else assert.fail(problem);
  put(path, verdict);
});

Then("the analyst sees two collected tests, three outcomes and one execution outside the inventory", function () {
  assert.deepEqual(this.correctnessReport.checkpoints[0].inventory, {
    state: "reconciled", path: "linked/report.json", collected: 2, executed: 3, executionOnly: 1,
  });
});

Then("the strict result is {int} of 3 tests passed and {int} of 1 checkpoint solved", function (passes, solves) {
  const report = this.correctnessReport;
  assert.deepEqual(report.checkpoints[0].correctness.counts.strict, counts(passes, 3));
  assert.deepEqual(report.correctness.strict, solveRate(solves, 1));
  assert.equal(report.correctness.observedNormalCheckpoints, 1);
});

Then("the analyst sees the selected verdict but no usable correctness because of {string}", function (reason) {
  const report = this.correctnessReport;
  const row = report.checkpoints[0];
  assert.equal(row.verdict.data.total_counts.Core, 3);
  assert.equal(row.inventory.state, "unavailable");
  assert.ok(row.inventory.reason.includes(reason), row.inventory.reason);
  assert.deepEqual(row.correctness, { kind: "unavailable", reason: row.inventory.reason });
  assert.equal(report.correctness.observedNormalCheckpoints, 0);
  assert.equal(report.correctness.strict.percent, null);
});

function syntheticVerdict(checkpoint, categories, overrides = {}) {
  const tests = Object.fromEntries(categories.map(([category, passed, failed]) => [
    `${checkpoint}-${category}`, { passed, failed, skipped: [] },
  ]));
  const passCounts = Object.fromEntries(categories.map(([category, passed]) => [category, passed.length]));
  const totalCounts = Object.fromEntries(categories.map(([category, passed, failed]) => [
    category, passed.length + failed.length,
  ]));
  return {
    schema_version: 1,
    problem_name: "eve_jump_planner",
    checkpoint_name: checkpoint,
    tests,
    pass_counts: passCounts,
    total_counts: totalCounts,
    pytest_exit_code: categories.some(([, , failed]) => failed.length > 0) ? 1 : 0,
    pytest_collected: Object.values(totalCounts).reduce((sum, total) => sum + total, 0),
    infrastructure_failure: false,
    ...overrides,
  };
}

function retainCheckpointEvidence(staged, row, original, attempt, measurement) {
  for (const field of ["submission", "digest"]) {
    copy(join(archive, original[field]), join(staged, row[field]));
  }
  for (const id of row.attemptIds) {
    const directory = join(staged, "attempts", id);
    mkdirSync(join(directory, attempt.startingFiles), { recursive: true });
    put(join(directory, "attempt.json"), { ...attempt, attemptId: id, runId: `worker-${id}` });
  }
  put(join(staged, row.evidence, "measurement.json"), {
    ...measurement, checkpoint: row.checkpoint, quality: { ...measurement.quality, report: null },
  });
}

Given("a relocated complete v1 trial with a fully passing normal verdict for every planned checkpoint", function () {
  const staged = stage(this);
  const { run, attempt, measurement } = json(fixture);
  const archived = json(join(archive, "problem-run.json"));
  run.status = "complete";
  run.reason = null;
  run.results = archived.results.map((original, position) => {
    const { checkpoint, submission, digest } = original;
    const row = {
      checkpoint,
      attemptIds: [`a${position + 1}`],
      implementation: "completed",
      evaluation: "valid",
      purpose: "normal",
      submission,
      digest,
      verdict: `${checkpoint}/grader/evaluation.json`,
      evidence: `${checkpoint}/`,
    };
    retainCheckpointEvidence(staged, row, original, attempt, measurement);
    put(join(staged, row.verdict), syntheticVerdict(checkpoint, [
      ["Core", ["test_core"], []],
      ["Functionality", Array.from({ length: position + 1 }, (_, index) => `test_feature_${index}`), []],
      ["Regression", Array.from({ length: position }, (_, index) => `test_previous_${index}`), []],
    ]));
    return row;
  }).reverse();
  put(join(staged, "problem-run.json"), run);
  relocate(this, staged);
});

function relocateStoppedTrial(world, missingPurpose) {
  const staged = stage(world);
  const { run, attempt, measurement } = json(fixture);
  const archived = json(join(archive, "problem-run.json"));
  const [normal, diagnostic, unattempted] = run.results;
  if (missingPurpose === "omitted") delete diagnostic.purpose;
  if (missingPurpose === "null") diagnostic.purpose = null;
  const unavailableRows = ["interrupted", "valid", "valid", "valid"].map((evaluation, position) => {
    const checkpoint = `checkpoint_${position + 3}`;
    return {
      ...normal,
      checkpoint,
      evaluation,
      attemptIds: [],
      submission: null,
      digest: null,
      evidence: checkpoint,
      verdict: `${checkpoint}/grader/evaluation.json`,
    };
  });
  const [interrupted, missing, inconsistent, zero] = unavailableRows;
  unattempted.checkpoint = "checkpoint_7";
  const ordered = [normal, diagnostic, interrupted, missing, inconsistent, zero, unattempted];
  run.checkpoints = ordered.map(({ checkpoint }) => checkpoint);
  run.results = [...ordered].reverse();

  for (const [position, row] of [normal, diagnostic].entries()) {
    retainCheckpointEvidence(staged, row, archived.results[position], attempt, measurement);
  }
  const perfect = [["Core", ["test_core"], []], ["Functionality", ["test_feature"], []]];
  put(join(staged, normal.verdict), syntheticVerdict(normal.checkpoint, [
    ...perfect, ["Regression", [], ["test_previous"]],
  ]));
  put(join(staged, diagnostic.verdict), syntheticVerdict(diagnostic.checkpoint, perfect));
  put(join(staged, interrupted.verdict), syntheticVerdict(interrupted.checkpoint, perfect));
  put(join(staged, inconsistent.verdict), syntheticVerdict(inconsistent.checkpoint, perfect, {
    pass_counts: { Core: 2, Functionality: 1 },
  }));
  put(join(staged, zero.verdict), syntheticVerdict(zero.checkpoint, []));
  put(join(staged, "problem-run.json"), run);
  relocate(world, staged);
}

Given("a relocated stopped v1 trial with normal, diagnostic, interrupted, missing, inconsistent and unattempted grades", function () {
  relocateStoppedTrial(this);
});

Given("a relocated stopped v1 trial whose timed-out checkpoint passed all tests but whose grading purpose is {string}", function (purpose) {
  assert.ok(["omitted", "null"].includes(purpose));
  relocateStoppedTrial(this, purpose);
});

When("I reconstruct correctness with scb analyze", function () {
  const workspace = this.correctnessWorkspace;
  const result = spawnSync(executable, ["analyze", "--run", "./trial", "--output", "./analysis"], {
    cwd: workspace,
    env: {
      HOME: join(workspace, "home"),
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      TMPDIR: workspace,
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
  this.correctnessReport = json(join(workspace, "analysis", "report.json"));
});

function counts(passed, total) {
  return { passed, total, passRate: total === 0 ? 0 : passed / total };
}

function grades(report) {
  return report.checkpoints.map(({ correctness }) => correctness);
}

function solveRate(solved, total) {
  return { solved, total, percent: (solved / total) * 100 };
}

Then(/^the report shows strict test counts of 1\/11, 6\/19 and 10\/31 in checkpoint order$/, function () {
  const report = this.correctnessReport;
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), ["checkpoint_1", "checkpoint_2", "checkpoint_3"]);
  assert.deepEqual(report.checkpoints.map(({ verdict }) => verdict.data.pytest_exit_code), [1, 1, 1]);
  assert.deepEqual(grades(report), [
    { kind: "normal", counts: { strict: counts(1, 11), isolated: counts(1, 11), core: counts(1, 2) } },
    { kind: "normal", counts: { strict: counts(6, 19), isolated: counts(5, 8), core: counts(1, 1) } },
    { kind: "normal", counts: { strict: counts(10, 31), isolated: counts(4, 12), core: counts(1, 1) } },
  ]);
});

Then("all three inventories are marked as not checked", function () {
  assert.ok(this.correctnessReport.checkpoints.every(({ inventory }) => inventory.state === "not_checked"));
});

Then(/^it shows 0\/3 strict, 0\/3 isolated and 2\/3 core checkpoint solves with full coverage and the problem not solved$/, function () {
  assert.deepEqual(this.correctnessReport.correctness, {
    expectedCheckpoints: 3,
    observedNormalCheckpoints: 3,
    observedDiagnosticCheckpoints: 0,
    observedUnknownPurposeCheckpoints: 0,
    strict: solveRate(0, 3),
    isolated: solveRate(0, 3),
    core: solveRate(2, 3),
    wholeProblemStatus: "not_solved",
  });
});

Then("the report shows all tests passed in each planned checkpoint with separate strict, isolated and core counts", function () {
  const report = this.correctnessReport;
  assert.equal(report.run.version, 1);
  assert.equal(report.run.status, "complete");
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), ["checkpoint_1", "checkpoint_2", "checkpoint_3"]);
  assert.deepEqual(grades(report), [
    { kind: "normal", counts: { strict: counts(2, 2), isolated: counts(2, 2), core: counts(1, 1) } },
    { kind: "normal", counts: { strict: counts(4, 4), isolated: counts(3, 3), core: counts(1, 1) } },
    { kind: "normal", counts: { strict: counts(6, 6), isolated: counts(4, 4), core: counts(1, 1) } },
  ]);
});

Then("all three checkpoints earn strict, isolated and core solve credit and the whole problem is solved", function () {
  assert.deepEqual(this.correctnessReport.correctness, {
    expectedCheckpoints: 3,
    observedNormalCheckpoints: 3,
    observedDiagnosticCheckpoints: 0,
    observedUnknownPurposeCheckpoints: 0,
    strict: solveRate(3, 3),
    isolated: solveRate(3, 3),
    core: solveRate(3, 3),
    wholeProblemStatus: "solved",
  });
});

Then("the normal grade has 2 of 3 strict passes, the diagnostic has 2 of 2 and the empty grade has 0 of 0", function () {
  const report = this.correctnessReport;
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint),
    Array.from({ length: 7 }, (_, index) => `checkpoint_${index + 1}`));
  const [normal, diagnostic] = grades(report);
  const zero = report.checkpoints[5].correctness;
  assert.deepEqual(normal, {
    kind: "normal", counts: { strict: counts(2, 3), isolated: counts(2, 2), core: counts(1, 1) },
  });
  assert.deepEqual(diagnostic, {
    kind: "diagnostic", counts: { strict: counts(2, 2), isolated: counts(2, 2), core: counts(1, 1) },
  });
  assert.deepEqual(zero, {
    kind: "normal", counts: { strict: counts(0, 0), isolated: counts(0, 0), core: counts(0, 0) },
  });
});

Then("interrupted, missing, inconsistent and unattempted grades have no counts", function () {
  const results = grades(this.correctnessReport);
  for (const [checkpoint, reason] of [
    [3, /no verdict was selected/i],
    [4, /missing or unreadable/i],
    [5, /passes exceed/i],
    [7, /no verdict was selected/i],
  ]) {
    const grade = results[checkpoint - 1];
    assert.equal(grade.kind, "unavailable");
    assert.equal(Object.hasOwn(grade, "counts"), false);
    assert.match(grade.reason, reason);
  }
});

Then("two normal grades and one diagnostic give 0 strict, 1 isolated and 1 core solve across all 7 checkpoints", function () {
  assert.deepEqual(this.correctnessReport.correctness, {
    expectedCheckpoints: 7,
    observedNormalCheckpoints: 2,
    observedDiagnosticCheckpoints: 1,
    observedUnknownPurposeCheckpoints: 0,
    strict: solveRate(0, 7),
    isolated: solveRate(1, 7),
    core: solveRate(1, 7),
    wholeProblemStatus: "not_solved",
  });
});

Then("the report shows the timeout grade's passing counts under unknown purpose", function () {
  const report = this.correctnessReport;
  assert.equal(report.run.status, "stopped");
  const timeout = report.checkpoints.find(({ checkpoint }) => checkpoint === "checkpoint_2");
  assert.equal(timeout.implementation, "timed_out");
  assert.equal(timeout.purpose, null);
  assert.equal(timeout.verdict.selected, true);
  assert.deepEqual(timeout.correctness, {
    kind: "unknown", counts: { strict: counts(2, 2), isolated: counts(2, 2), core: counts(1, 1) },
  });
});

Then("the unknown-purpose grade contributes to coverage but not to solve rates", function () {
  assert.deepEqual(this.correctnessReport.correctness, {
    expectedCheckpoints: 7,
    observedNormalCheckpoints: 2,
    observedDiagnosticCheckpoints: 0,
    observedUnknownPurposeCheckpoints: 1,
    strict: solveRate(0, 7),
    isolated: solveRate(1, 7),
    core: solveRate(1, 7),
    wholeProblemStatus: "not_solved",
  });
});

After({ tags: "@scb_analysis_ac4" }, function () {
  if (this.correctnessWorkspace) rmSync(this.correctnessWorkspace, { recursive: true, force: true });
});
