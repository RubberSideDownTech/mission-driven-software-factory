const assert = require("node:assert/strict");
const { mkdirSync, readFileSync, unlinkSync, writeFileSync } = require("node:fs");
const { dirname, join } = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");
const alternate = require("../../../stories/fixtures/scb-handoffs/evidence-split.json").examples[1];

function put(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

function read(path) {
  return JSON.parse(readFileSync(path));
}

function report(world) {
  assert.equal(world.analysisResult.status, 0, world.analysisResult.stderr);
  const result = read(join(world.output, "report.json"));
  assert.ok(result.usage, "expected role accounting");
  return result;
}

Given("the first checkpoint has two API implementations and two grader attempts plus stage, dump and inspection copies", function () {
  const [,, first] = this.v1Index.results;
  const [initial, retry] = first.attemptIds;
  this.initial = join(this.trial, "attempts", initial, "attempt.json");
  this.retry = join(this.trial, "attempts", retry, "attempt.json");
  this.measurement = join(this.trial, first.evidence, "measurement.json");
  for (const [i, path] of [this.initial, this.retry].entries()) {
    put(path, { ...read(path), elapsedMs: 100 * (i + 1), billingBasis: "api", chargeUsd: 0.25 * (i + 1),
      tokens: { input: 10 * (i + 1), output: 5, cached: 4, reasoning: 2 } });
  }
  put(this.measurement, { ...read(this.measurement), graderAttempts: [
    { runId: "grade-one", elapsedMs: 30, tokens: { input: 11 }, billingBasis: "api", chargeUsd: 0.5 },
    { runId: "grade-retry", elapsedMs: 40, tokens: { input: 21 }, billingBasis: "api", chargeUsd: 0 },
  ] });
  first.timing = { implementation: { elapsedMs: 300 }, grading: { elapsedMs: 70 } };
  for (const copy of ["stage", "dump", "inspection"]) {
    put(join(this.trial, copy, "attempt.json"), read(this.initial));
    put(join(this.trial, copy, "measurement.json"), read(this.measurement));
  }
  put(join(this.trial, "problem-run.json"), this.v1Index);
});

Given("the diagnostic checkpoint has a non-Fabro subscription attempt with no observed effort", function () {
  const directory = join(this.trial, "attempts", "a2");
  const measurement = join(this.trial, "checkpoint_2/measurement.json");
  put(measurement, { ...read(measurement), graderAttempts: [{ runId: "grade-diagnostic", elapsedMs: 10 }] });
  put(join(directory, "attempt.json"), { ...alternate.attempt, elapsedMs: 50, chargeUsd: 0,
    tokens: { input: 30, output: 0, cached: 0, reasoning: null },
    observed: { provider: "other", model: "observed-model", effort: null } });
  put(join(directory, alternate.attempt.nativeEvidence.path), { ...alternate.native, tokens: { input: 999 } });
});

Then("the first checkpoint accounts for both implementations once at 300 ms and 0.75 API dollars", function () {
  const first = report(this).usage.implementation.checkpoints[0];
  assert.equal(first.checkpoint, "checkpoint_1");
  assert.deepEqual(first.attempts.map(a => [a.attemptId, a.runId]), [
    ["a1-retry-0", "v1-worker-a1-retry-0"], ["a1", "v1-worker-a1"],
  ]);
  assert.deepEqual(first.totals, { elapsedMs: 300, apiChargeUsd: 0.75,
    tokens: { input: 30, output: 10, cached: 8, reasoning: 4 } });
});

Then("the two graders there used 70 ms, 32 input tokens and 0.50 API dollars before another 10 ms of diagnostic grading", function () {
  const { grading } = report(this).usage;
  const [first, second, last] = grading.checkpoints;
  assert.deepEqual(first.attempts.map(a => a.runId), ["grade-one", "grade-retry"]);
  assert.equal(first.totals.elapsedMs, 70);
  assert.equal(first.totals.tokens.input, 32);
  assert.equal(first.totals.tokens.output, null);
  assert.equal(first.totals.apiChargeUsd, 0.5);
  assert.equal(second.attempts[0].runId, "grade-diagnostic");
  assert.equal(second.totals.elapsedMs, 10);
  assert.equal(grading.totals.elapsedMs, 80);
  assert.equal(grading.totals.apiChargeUsd, null);
  assert.equal(grading.totals.tokens.input, null);
  assert.equal(last.totals, null);
  assert.deepEqual(last.attempts, []);
});

Then("the analyst sees the alternate line's common evidence and native link without using vendor totals", function () {
  const { checkpoints, usage } = report(this);
  const two = usage.implementation.checkpoints[1];
  const [attempt] = two.attempts;
  assert.equal(attempt.runId, alternate.attempt.runId);
  assert.deepEqual(attempt.requested, alternate.attempt.requested);
  assert.deepEqual(attempt.observed, { provider: "other", model: "observed-model", effort: null });
  assert.equal(attempt.billingBasis, "subscription");
  assert.equal(attempt.chargeUsd, 0);
  assert.equal(two.totals.apiChargeUsd, null);
  assert.equal(attempt.tokens.input, 30);
  const { data } = checkpoints[1].attempts[0].record;
  for (const key of ["configuration", "inputs", "startingFiles", "snapshot", "outcome", "nativeEvidence"]) {
    assert.deepEqual(data[key], alternate.attempt[key]);
  }
});

Then("the three implementations took 350 ms with 60 input tokens but unknown reasoning, cost and controller time", function () {
  const { run, usage } = report(this);
  assert.equal(run.elapsedMs, null);
  assert.equal(usage.implementation.checkpoints[2].totals, null);
  assert.deepEqual(usage.implementation.totals, { elapsedMs: 350, apiChargeUsd: null,
    tokens: { input: 60, output: 10, cached: 8, reasoning: null } });
});

Given("the trial has {string}", function (defect) {
  const [,, first] = this.v1Index.results;
  const retry = read(this.retry);
  const grade = read(this.measurement);
  switch (defect) {
    case "a repeated indexed attempt": first.attemptIds.push("a1"); break;
    case "one implementation run at two checkpoints":
      put(this.retry, { ...retry, runId: alternate.attempt.runId }); break;
    case "a mismatched common attempt": put(this.retry, { ...retry, attemptId: "wrong" }); break;
    case "a missing retry record": unlinkSync(this.retry); break;
    case "a missing implementation run ID": put(this.retry, { ...retry, runId: null }); break;
    case "no indexed implementations for completed work": first.attemptIds = []; break;
    case "a billed grader with no run ID": grade.graderAttempts[0].runId = null; put(this.measurement, grade); break;
    case "a repeated grading run": grade.graderAttempts.push(grade.graderAttempts[0]); put(this.measurement, grade); break;
    case "the wrong measurement checkpoint": put(this.measurement, { ...grade, checkpoint: "checkpoint_2" }); break;
    case "a missing measurement": unlinkSync(this.measurement); break;
    case "an empty grader list for a valid grade": put(this.measurement, { ...grade, graderAttempts: [] }); break;
    default: assert.fail(defect);
  }
  put(join(this.trial, "problem-run.json"), this.v1Index);
});

Then("{string} totals are unavailable with a checkpoint gap and the other role remains countable", function (role) {
  const { usage, checkpoints } = report(this);
  assert.equal(usage[role].totals, null);
  assert.equal(usage[role].checkpoints[0].totals, null);
  assert.ok(usage[role].checkpoints[0].unavailable);
  if (checkpoints[0].measurement?.data?.graderAttempts[0]?.runId === null) {
    const [attempt] = usage.grading.checkpoints[0].attempts;
    assert.equal(attempt.runId, null);
    assert.equal(attempt.chargeUsd, 0.5);
    assert.equal(attempt.tokens.input, 11);
  }
  if (role === "grading") assert.equal(usage.implementation.totals.elapsedMs, 350);
  else assert.equal(usage.grading.totals.elapsedMs, 80);
  assert.equal(checkpoints[0].correctness.counts.strict.total, 11);
});

Given("checkpoint one's result is missing but its files remain", function () {
  this.v1Index.results = this.v1Index.results.filter(row => row.checkpoint !== "checkpoint_1");
  put(join(this.trial, "problem-run.json"), this.v1Index);
});

Then("both run totals are unavailable while diagnostic usage and the unattempted checkpoint remain distinct", function () {
  const { usage } = report(this);
  for (const [role, elapsedMs] of [["implementation", 50], ["grading", 10]]) {
    const [missing, diagnostic, unattempted] = usage[role].checkpoints;
    assert.equal(usage[role].totals, null);
    assert.equal(missing.totals, null);
    assert.ok(missing.unavailable);
    assert.equal(diagnostic.totals.elapsedMs, elapsedMs);
    assert.equal(unattempted.unavailable, null);
    assert.equal(unattempted.totals, null);
  }
});

Given("a legacy attempt lacks model and billing evidence and has a fractional input count", function () {
  const { requested, observed, billingBasis, ...attempt } = read(this.initial);
  attempt.tokens.input = 1.5;
  put(this.initial, { ...attempt, chargeUsd: 0 });
  put(join(this.trial, "problem-run.json"), { ...this.v1Index, elapsedMs: 1234 });
});

Then("legacy gaps are explicit despite a recorded zero charge and the controller duration is independent", function () {
  const { run, usage } = report(this);
  const first = usage.implementation.checkpoints[0];
  assert.equal(run.elapsedMs, 1234);
  const [legacy] = first.attempts;
  assert.equal(legacy.chargeUsd, 0);
  assert.equal(legacy.billingBasis, null);
  assert.deepEqual(legacy.observed, { provider: null, model: null, effort: null });
  assert.deepEqual(legacy.requested, legacy.observed);
  assert.equal(legacy.tokens.input, null);
  assert.equal(first.totals.apiChargeUsd, null);
  assert.equal(usage.implementation.totals.tokens.input, null);
  assert.equal(usage.implementation.totals.tokens.output, 10);
});
