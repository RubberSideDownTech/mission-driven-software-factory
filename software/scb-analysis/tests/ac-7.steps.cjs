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

Given("checkpoint one has these API attempts plus unindexed copies for staging, dumps and inspection:", function (table) {
  const [builder, grader] = table.hashes();
  assert.equal(builder.role, "implementation");
  assert.equal(grader.role, "grading");
  const [,, first] = this.v1Index.results;
  const [initial, retry] = first.attemptIds;
  this.initial = join(this.trial, "attempts", initial, "attempt.json");
  this.retry = join(this.trial, "attempts", retry, "attempt.json");
  this.measurement = join(this.trial, first.evidence, "measurement.json");
  for (const [i, path] of [this.initial, this.retry].entries()) {
    const which = i === 0 ? "first" : "retry";
    put(path, { ...read(path), elapsedMs: Number(builder[which + " ms"]),
      billingBasis: "api", chargeUsd: Number(builder[which + " USD"]),
      tokens: { input: Number(builder[which + " input tokens"]), output: 5, cached: 4, reasoning: 2 } });
  }
  put(this.measurement, { ...read(this.measurement), graderAttempts: [
    { runId: "grade-one", elapsedMs: Number(grader["first ms"]), tokens: { input: Number(grader["first input tokens"]) },
      billingBasis: "api", chargeUsd: Number(grader["first USD"]) },
    { runId: "grade-retry", elapsedMs: Number(grader["retry ms"]), tokens: { input: Number(grader["retry input tokens"]) },
      billingBasis: "api", chargeUsd: Number(grader["retry USD"]) },
  ] });
  first.timing = { implementation: { elapsedMs: 300 }, grading: { elapsedMs: 70 } };
  for (const copy of ["stage", "dump", "inspection"]) {
    put(join(this.trial, copy, "attempt.json"), read(this.initial));
    put(join(this.trial, copy, "measurement.json"), read(this.measurement));
  }
  put(join(this.trial, "problem-run.json"), this.v1Index);
});

Given("checkpoint two has a 50 ms subscription attempt with no observed effort and 10 ms of diagnostic grading", function () {
  const directory = join(this.trial, "attempts", "a2");
  this.diagnostic = join(this.trial, "checkpoint_2/measurement.json");
  put(this.diagnostic, { ...read(this.diagnostic), graderAttempts: [{ runId: "grade-diagnostic", elapsedMs: 10 }] });
  put(join(directory, "attempt.json"), { ...alternate.attempt, elapsedMs: 50, chargeUsd: 0,
    tokens: { input: 30, output: 0, cached: 0, reasoning: null },
    observed: { provider: "other", model: "observed-model", effort: null } });
  put(join(directory, alternate.attempt.nativeEvidence.path), { ...alternate.native, tokens: { input: 999 } });
});

Given("checkpoint two records 30 input tokens in the common record but 999 in the vendor evidence", function () {
  const dir = join(this.trial, "attempts/a2");
  assert.equal(read(join(dir, "attempt.json")).tokens.input, 30);
  assert.equal(read(join(dir, alternate.attempt.nativeEvidence.path)).tokens.input, 999);
});

Then("the first checkpoint accounts for both implementations once at 300 ms and 0.75 API dollars", function () {
  const first = report(this).usage.implementation.checkpoints[0];
  assert.equal(first.checkpoint, "checkpoint_1");
  assert.deepEqual(first.attempts.map(a => [a.attemptId, a.runId, a.chargeUsd]), [
    ["a1-retry-0", "v1-worker-a1-retry-0", 0.25], ["a1", "v1-worker-a1", 0.50],
  ]);
  assert.deepEqual(first.totals, { elapsedMs: 300, apiChargeUsd: 0.75,
    tokens: { input: 30, output: 10, cached: 8, reasoning: 4 } });
});

Then("the two graders there used 70 ms, 32 input tokens and 0.50 API dollars before another 10 ms of diagnostic grading", function () {
  const { grading } = report(this).usage;
  const [first, second, last] = grading.checkpoints;
  assert.deepEqual(first.attempts.map(a => [a.runId, a.elapsedMs, a.chargeUsd]), [
    ["grade-one", 30, 0.50], ["grade-retry", 40, 0],
  ]);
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

Then("checkpoint two retains the native link but reports 30 input tokens and no comparable API cost", function () {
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

Given("the implementation and grading stages took {int} ms and {int} ms respectively", function (builder, grader) {
  const [,, first] = this.v1Index.results;
  first.timing = { implementation: { elapsedMs: builder }, grading: { elapsedMs: grader } };
  put(join(this.trial, "problem-run.json"), this.v1Index);
});

Given("checkpoint one's builder times are set to {int} ms initially and {int} ms on retry", function (first, retry) {
  put(this.initial, { ...read(this.initial), elapsedMs: first });
  put(this.retry, { ...read(this.retry), elapsedMs: retry });
});

Given("the retry requested medium effort but recorded high effort", function () {
  const attempt = read(this.retry);
  attempt.requested.effort = "medium";
  attempt.observed.effort = "high";
  put(this.retry, attempt);
});

Then("the initial attempt shows {int} ms and the retry shows {int} ms", function (first, retry) {
  const { attempts } = report(this).usage.implementation.checkpoints[0];
  assert.deepEqual(attempts.map(a => [a.attemptId, a.elapsedMs]), [["a1-retry-0", first], ["a1", retry]]);
});

Then("the retry shows medium requested effort and high observed effort", function () {
  const [initial, retry] = report(this).usage.implementation.checkpoints[0].attempts;
  assert.equal(initial.observed.effort, null);
  assert.equal(retry.requested.effort, "medium");
  assert.equal(retry.observed.effort, "high");
});

Given(/^the diagnostic grading duration is now (missing|0 ms)$/, function (duration) {
  const measurement = read(this.diagnostic);
  measurement.graderAttempts[0].elapsedMs = duration === "missing" ? null : 0;
  put(this.diagnostic, measurement);
});

Then(/^grading took 70 ms at checkpoint one, (unknown|0 ms) at checkpoint two and (unknown|70 ms) overall$/, function (diagnostic, total) {
  const { grading } = report(this).usage;
  assert.equal(grading.checkpoints[0].totals.elapsedMs, 70);
  const second = grading.checkpoints[1];
  assert.equal(second.attempts[0].elapsedMs, diagnostic === "unknown" ? null : 0);
  assert.equal(second.totals.elapsedMs, diagnostic === "unknown" ? null : 0);
  assert.equal(grading.totals.elapsedMs, total === "unknown" ? null : 70);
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
