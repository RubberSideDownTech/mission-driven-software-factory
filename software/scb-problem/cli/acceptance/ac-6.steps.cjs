const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { existsSync, readFileSync, readdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, When, Then } = require("@cucumber/cucumber");

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function isolatedLine() {
  const fixture = join(__dirname, "fixtures", "ac-6-timeout.cjs");
  writeFileSync(join(this.ac3Fixtures, "plain-doer.cjs"),
    `#!${process.execPath}\n${readFileSync(fixture, "utf8")}`, { mode: 0o700 });
  this.ac3Env.SCB_RUN_MODE = "isolated";
  delete this.ac3Env.SCB_OFFLINE_EVALUATOR;
}

Given("the isolated fixture line reports a timeout with a usable snapshot", isolatedLine);

function isolatedGrader(condition) {
  this.ac6Condition = condition;
  writeFileSync(join(this.ac3Fixtures, "stop"), condition);
  if (condition === "archive failure") {
    writeFileSync(join(this.ac3Root, "bin", "tar"), "#!/bin/sh\nexit 29\n", { mode: 0o700 });
  }
  const grader = join(this.ac3Fixtures, "diagnostic-grader.cjs");
  writeFileSync(grader,
    `#!${process.execPath}\n${readFileSync(join(__dirname, "fixtures", "ac-6-grader.cjs"), "utf8")}`,
    { mode: 0o700 });
  this.ac3Env.SCB_ISOLATED_GRADER = grader;
}

Given("the diagnostic handoff encounters {string}", isolatedGrader);

Given("the lab has isolated executable handoffs for timing controls", function () {
  isolatedLine.call(this);
  isolatedGrader.call(this, "no failure");
});

When("the operator runs the isolated whole-problem fixture", { timeout: 45_000 }, function () {
  this.ac6Result = spawnSync(this.ac3Cli, [
    "run", "--problem", "eve_jump_planner", "--assembly-line", "plain-doer", "--output", "./trial",
  ], { cwd: this.ac3Cwd, env: this.ac3Env, encoding: "utf8", timeout: 30_000 });
  assert.ifError(this.ac6Result.error);
  assert.equal(this.ac6Result.signal, null);
});

Then("the run and CLI keep the line timeout as the primary stop", function () {
  const { status, stderr } = this.ac6Result;
  assert.equal(status, 1, stderr);
  assert.match(stderr, /^scb run: stopped during checkpoint_1 implementation: timed_out: fixture line timeout/);
  assert.match(stderr, /problem-run\.json/);
  const root = join(this.ac3Cwd, "trial");
  const index = json(join(root, "problem-run.json"));
  assert.equal(index.status, "stopped");
  assert.match(index.reason, /^checkpoint_1 implementation.*timed_out: fixture line timeout$/);
  const first = index.results[0];
  assert.equal(first.implementation, "timed_out");
  assert.equal(first.controllerFailure, null);
  assert.equal(first.attemptIds.length, 1);
  const attempt = join(root, "attempts", first.attemptIds[0]);
  assert.equal(json(join(attempt, "result.json")).status, "timed_out");
  if (first.secondaryFailure?.stage !== "attempt retention") {
    assert.equal(json(join(attempt, "attempt.json")).outcome, "timed_out");
  }
  assert.equal(readFileSync(join(attempt, "output/source/work.txt"), "utf8"), "available work\n");
});

Then("the retained diagnostic grade is {string} with secondary failure {string}", function (evaluation, stage) {
  const root = join(this.ac3Cwd, "trial");
  const first = json(join(root, "problem-run.json")).results[0];
  const events = readFileSync(join(this.ac3Fixtures, "events"), "utf8").trim().split("\n").map(JSON.parse);
  assert.deepEqual(events.map(({ role }) => role), evaluation === "not_started" ? ["line"] : ["line", "grader"]);
  assert.equal(first.purpose, evaluation === "not_started" ? null : "diagnostic");
  assert.equal(first.evaluation, evaluation);
  if (evaluation === "valid") {
    assert.equal(json(join(root, first.verdict)).pytest_exit_code, 0);
  } else {
    assert.equal(first.verdict, null);
  }
  if (stage === "none") {
    assert.equal(first.secondaryFailure ?? null, null);
    assert.ok(existsSync(join(root, first.submission)));
    assert.match(this.ac6Result.stderr, /diagnostic grade retained/);
  } else {
    assert.equal(first.secondaryFailure.stage, stage);
    const reasons = {
      "attempt retention": /attempt\.json does not identify/,
      "diagnostic grading": this.ac6Condition === "substituted execution"
        ? /SCB evidence mismatch: test identity/ : /Isolated grade or release failed: 27/,
      "submission archival": /tar/,
    };
    assert.match(first.secondaryFailure.reason, reasons[stage]);
    assert.ok(this.ac6Result.stderr.includes(`. Secondary ${stage}: ${first.secondaryFailure.reason}.`));
    assert.equal(first.submission, null);
  }
});

Then("the conflicting execution and verdict are retained without an archived submission", function () {
  const grader = join(this.ac3Cwd, "trial/checkpoint_1/grader");
  assert.equal(json(join(grader, "report.json")).tests[1].nodeid, "test_checkpoint_1.py::other[two words]");
  assert.equal(json(join(grader, "evaluation.json")).tests["checkpoint_1-Core"].passed[1], "example[two words]");
  assert.equal(existsSync(join(grader, "submission.tar")), false);
});

Then("no later checkpoint starts", function () {
  const root = join(this.ac3Cwd, "trial");
  const index = json(join(root, "problem-run.json"));
  assert.deepEqual(index.checkpoints, ["checkpoint_1", "checkpoint_2", "checkpoint_3"]);
  assert.equal(readdirSync(join(root, "attempts")).length, 1);
  for (const row of index.results.slice(1)) {
    assert.equal(row.implementation, "not_started");
    assert.equal(row.evaluation, "not_started");
    assert.deepEqual(row.attemptIds, []);
    assert.equal(existsSync(join(root, row.checkpoint)), false);
  }
});
