const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { Given, When, Then } = require("@cucumber/cucumber");

const executable = resolve(__dirname, "../../scb-problem/scb");
const read = path => JSON.parse(readFileSync(path, "utf8"));
const put = (path, value) => writeFileSync(path, JSON.stringify(value));
const attemptPath = (world, id) => join(world.trial, "attempts", id, "attempt.json");
const indexPath = world => join(world.trial, "problem-run.json");

Given("checkpoint two has one {int} ms implementation and checkpoint three never started", function (ms) {
  const rows = this.v1Index.results;
  this.firstRow = rows.find(row => row.checkpoint === "checkpoint_1");
  const second = rows.find(row => row.checkpoint === "checkpoint_2");
  assert.deepEqual(second.attemptIds, ["a2"]);
  assert.equal(rows.find(row => row.checkpoint === "checkpoint_3").implementation, "not_started");
  const path = attemptPath(this, "a2");
  put(path, { ...read(path), elapsedMs: ms });
  this.outputNumber = 0;
});

function setAttempts(world, durations) {
  const ids = ["A", "B", "C"].slice(0, durations.length);
  assert.equal(ids.length, durations.length);
  const template = read(attemptPath(world, "a1"));
  for (const [i, id] of ids.entries()) {
    mkdirSync(join(world.trial, "attempts", id, template.startingFiles), { recursive: true });
    put(attemptPath(world, id), { ...template, attemptId: id, runId: "worker-" + id, elapsedMs: durations[i] });
  }
  world.firstRow.attemptIds = ids;
  put(indexPath(world), world.v1Index);
}

function times(result, output) {
  assert.equal(result.status, 0, result.stderr);
  const { run, usage } = read(join(output, "report.json"));
  const { checkpoints, totals } = usage.implementation;
  const [one, two] = checkpoints;
  assert.equal(one.checkpoint, "checkpoint_1");
  assert.equal(two.checkpoint, "checkpoint_2");
  return {
    attempts: one.attempts.map(a => [a.attemptId, a.runId, a.elapsedMs]),
    secondAttempts: two.attempts.map(a => [a.attemptId, a.runId, a.elapsedMs]),
    first: one.totals.elapsedMs, second: two.totals.elapsedMs, run: totals.elapsedMs,
    tokens: one.totals.tokens.input, controller: run.elapsedMs,
  };
}

function analyze(world) {
  const output = join(world.ac2Workspace, "report-" + ++world.outputNumber);
  const result = spawnSync(executable, ["analyze", "--run", world.trial, "--output", output], {
    cwd: world.ac2Workspace, env: world.env, encoding: "utf8", timeout: 5000, killSignal: "SIGKILL",
  });
  return times(result, output);
}

Given("checkpoint one records 0, 7 and 7 ms on three different implementation attempts", function () {
  setAttempts(this, [0, 7, 7]);
});

Then("checkpoint one lists all three times in order and totals 14 ms, giving 25 ms for the run", function () {
  const report = times(this.analysisResult, this.output);
  assert.deepEqual(report.attempts, [["A", "worker-A", 0], ["B", "worker-B", 7], ["C", "worker-C", 7]]);
  assert.equal(report.first, 14);
  assert.equal(report.run, 25);
});

Given("checkpoint one has {int} distinct implementation attempts", function (count) {
  assert.ok(count >= 1 && count <= 3);
  this.attemptCount = count;
});

When("I analyze every combination of 0 ms, 7 ms and unknown time for those attempts", function () {
  let cases = [[]];
  for (let i = 0; i < this.attemptCount; i++) {
    cases = cases.flatMap(prefix => [0, 7, null].map(ms => [...prefix, ms]));
  }
  assert.equal(new Set(cases.map(values => JSON.stringify(values))).size, 3 ** this.attemptCount);
  this.grid = cases.map(input => {
    setAttempts(this, input);
    return { input, report: analyze(this) };
  });
});

Then("each report pairs the times with their indexed attempts in order", function () {
  for (const { input, report } of this.grid) {
    const expected = input.map((ms, i) => ["ABC"[i], "worker-" + "ABC"[i], ms]);
    assert.deepEqual(report.attempts, expected, JSON.stringify({ input, actual: report.attempts, expected }));
    assert.deepEqual(report.secondAttempts, [["a2", "v1-worker-a2", 11]]);
  }
});

Then("when all times are known checkpoint one shows their sum and the run adds 11 ms", function () {
  for (const { input, report } of this.grid) {
    if (input.includes(null)) continue;
    const first = 7 * input.filter(ms => ms === 7).length;
    const expected = [first, 11, first + 11];
    const actual = [report.first, report.second, report.run];
    assert.deepEqual(actual, expected, JSON.stringify({ input, actual, expected }));
  }
});

Then("with any unknown time both sums are unknown but checkpoint two still shows 11 ms", function () {
  for (const { input, report } of this.grid) {
    if (!input.includes(null)) continue;
    const actual = [report.first, report.second, report.run];
    const expected = [null, 11, null];
    assert.deepEqual(actual, expected, JSON.stringify({ input, actual, expected }));
  }
});

Given("checkpoint one lists attempt A at 991 ms before attempt B at 7 ms", function () {
  this.v1Index.elapsedMs = 4000;
  setAttempts(this, [991, 7]);
  this.originalTimes = analyze(this);
});

When("I analyze before and after reversing just their order in the index", function () {
  this.firstRow.attemptIds.reverse();
  put(indexPath(this), this.v1Index);
  this.changedTimes = analyze(this);
});

Then("the attempt rows reverse with their times and neither time total changes", function () {
  const before = this.originalTimes;
  assert.deepEqual(before.attempts.map(([id]) => id), ["A", "B"]);
  assert.deepEqual(this.changedTimes, { ...before, attempts: before.attempts.toReversed() });
});

When("I analyze before and after increasing only controller time from 4000 to 5000 ms", function () {
  put(indexPath(this), { ...this.v1Index, elapsedMs: 5000 });
  this.changedTimes = analyze(this);
});

Then("controller time increases by 1000 ms but implementation times are unchanged", function () {
  const before = this.originalTimes;
  assert.equal(before.controller, 4000);
  assert.deepEqual(this.changedTimes, { ...before, controller: before.controller + 1000 });
});

When("I analyze before and after increasing just attempt A by 20 ms", function () {
  const path = attemptPath(this, "A");
  const record = read(path);
  put(path, { ...record, elapsedMs: record.elapsedMs + 20 });
  this.changedTimes = analyze(this);
});

Then("attempt A, checkpoint one and the run each gain 20 ms and other attempt times stay fixed", function () {
  const expected = structuredClone(this.originalTimes);
  assert.deepEqual(expected.attempts.map(([id]) => id), ["A", "B"]);
  for (const ms of [expected.attempts[0][2], expected.first, expected.run]) assert.equal(typeof ms, "number");
  expected.attempts[0][2] += 20;
  expected.first += 20;
  expected.run += 20;
  assert.deepEqual(this.changedTimes, expected);
});

Given(/^attempt A has (no duration field|a negative duration|the text "5"|a duration of 5 ms) and attempt B took 7 ms at checkpoint one$/, function (record) {
  const durations = { "no duration field": undefined, "a negative duration": -5, 'the text "5"': "5", "a duration of 5 ms": 5 };
  setAttempts(this, [durations[record], 7]);
});

Given("those attempts recorded 2 and 3 input tokens respectively", function () {
  for (const [id, input] of [["A", 2], ["B", 3]]) {
    const path = attemptPath(this, id);
    const record = read(path);
    record.tokens.input = input;
    put(path, record);
  }
});

Then(/^A shows (unknown|5 ms) and B shows 7 ms with 5 input tokens in total$/, function (first) {
  this.observed = times(this.analysisResult, this.output);
  assert.deepEqual(this.observed.attempts, [["A", "worker-A", first === "unknown" ? null : 5], ["B", "worker-B", 7]]);
  assert.equal(this.observed.tokens, 5);
});

Then(/^checkpoint one shows (unknown|12 ms) and the run shows (unknown|23 ms) for implementation time$/, function (first, run) {
  assert.equal(this.observed.first, first === "unknown" ? null : 12);
  assert.equal(this.observed.run, run === "unknown" ? null : 23);
});

Given("checkpoint one has one measured 0 ms attempt and checkpoint two now records 0 ms", function () {
  setAttempts(this, [0]);
  const path = attemptPath(this, "a2");
  put(path, { ...read(path), elapsedMs: 0 });
});

Then("each started checkpoint and the run show 0 ms of implementation time", function () {
  const report = times(this.analysisResult, this.output);
  assert.deepEqual(report.attempts, [["A", "worker-A", 0]]);
  assert.deepEqual(report.secondAttempts, [["a2", "v1-worker-a2", 0]]);
  assert.deepEqual([report.first, report.second, report.run], [0, 0, 0]);
});
