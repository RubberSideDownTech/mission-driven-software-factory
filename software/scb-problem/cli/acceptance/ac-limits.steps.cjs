const assert = require("node:assert/strict");
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { Given, When, Then } = require("@cucumber/cucumber");

const line = world => join(world.ac3Fixtures, "plain-doer.cjs");
const read = path => JSON.parse(readFileSync(path, "utf8"));
const trial = world => join(world.ac3Cwd, "trial");
const plan = world => read(join(trial(world), "problem-run.json"));

Given("the operator supplies {string} as {string}", function (name, value) {
  this.ac3Env[name] = value;
});

Given("the operator sets a 60 second doer and 1800 second grade limit", function () {
  Object.assign(this.ac3Env, { SCB_DOER_LIMIT_SECONDS: "60", SCB_GRADE_LIMIT_SECONDS: "1800" });
});

Then("the lab rejects {string} before launching either worker", function (name) {
  assert.notEqual(this.ac6Result.status, 0);
  assert.ok(this.ac6Result.stderr.includes(name));
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8"), "");
  assert.ok(!existsSync(join(this.ac3Fixtures, "at-launch")));
});

Then("the settings shown and retained before dispatch agree with both executable handoffs", function () {
  const index = plan(this);
  assert.ok(this.ac6Result.stdout.includes("SCB time settings: " + JSON.stringify(index.settings)));
  const { limits, targets } = index.settings;
  assert.deepEqual(limits.implementation, {
    name: "SCB_DOER_LIMIT_SECONDS", defaultSeconds: 300, seconds: 60, overridden: true,
  });
  assert.deepEqual(limits.grading, {
    name: "SCB_GRADE_LIMIT_SECONDS", defaultSeconds: 420, seconds: 1800, overridden: true,
  });
  assert.deepEqual(limits.run, {
    name: "SCB_RUN_LIMIT_SECONDS", defaultSeconds: 86400, seconds: 86400, overridden: false,
  });
  assert.deepEqual(targets.run, {
    name: "SCB_RUN_TARGET_SECONDS", defaultSeconds: null, seconds: null, overridden: false,
  });
  assert.deepEqual(read(join(this.ac3Fixtures, "at-launch")), index.settings);
  const { implementation, grading } = index.results[0].timing;
  assert.equal(implementation.window.seconds, 60);
  assert.equal(grading.window.seconds, 1800);
  assert.ok(implementation.elapsedMs > 0 && grading.elapsedMs > 0);
  assert.equal(index.deviationMs, null);
});

Given("the first implementation completes past the run and implementation targets", function () {
  Object.assign(this.ac3Env, { SCB_RUN_TARGET_SECONDS: "1", SCB_IMPLEMENTATION_TARGET_SECONDS: "1" });
  appendFileSync(line(this), `
if (request.attemptId.startsWith("checkpoint_1-")) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100);
  const path = join(directory, "result.json");
  const attempt = join(directory, "output/evidence/attempt.json");
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path)), status: "completed", reason: null }));
  writeFileSync(attempt, JSON.stringify({ ...JSON.parse(readFileSync(attempt)), outcome: "completed" }));
  process.exitCode = 0;
} else {
  writeFileSync(join(__dirname, "next-input"), readFileSync(join(directory, request.startingFiles, "work.txt")));
  require("node:fs").unlinkSync(join(directory, "result.json"));
  process.exit(1);
}
`);
});

Then("the original grade and positive deviations survive and checkpoint two starts on the graded source", function () {
  const index = plan(this);
  const [first, second, last] = index.results;
  assert.equal(first.evaluation, "valid");
  assert.equal(first.purpose, "normal");
  assert.equal(read(join(trial(this), first.verdict)).pass_counts.Core, 2);
  assert.ok(first.timing.implementation.deviationMs > 0);
  assert.equal(first.timing.implementation.window.seconds, 300);
  assert.equal(first.timing.grading.window.seconds, 420);
  assert.equal(index.deviationMs, index.elapsedMs - 1000);
  assert.ok(index.deviationMs > 0);
  assert.equal(readFileSync(join(this.ac3Fixtures, "next-input"), "utf8"), "available work\n");
  assert.ok(second.controllerFailure);
  assert.equal(last.implementation, "not_started");
});

Given("the line completes every checkpoint with the selected experiment settings", function () {
  Object.assign(this.ac3Env, {
    SCB_DOER_LIMIT_SECONDS: "42", SCB_GRADE_LIMIT_SECONDS: "1799",
    SCB_GRADING_TARGET_SECONDS: "50", SCB_GRADE_OVERHEAD_SECONDS: "700",
  });
  writeFileSync(join(this.ac3Fixtures, "stop"), "complete plan");
  appendFileSync(line(this), `
const resultFile = join(directory, "result.json");
const attemptFile = join(directory, "output/evidence/attempt.json");
writeFileSync(resultFile, JSON.stringify({ ...JSON.parse(readFileSync(resultFile)), status: "completed", reason: null }));
writeFileSync(attemptFile, JSON.stringify({ ...JSON.parse(readFileSync(attemptFile)), outcome: "completed" }));
process.exitCode = 0;
`);
});

Then("all three checkpoints retain their observed stage times and original limits", function () {
  assert.equal(this.ac6Result.status, 0, this.ac6Result.stderr);
  const index = plan(this);
  assert.equal(index.status, "complete");
  assert.equal(index.results.length, 3);
  let prior = 0;
  for (const row of index.results) {
    assert.equal(row.evaluation, "valid");
    assert.equal(row.implementation, "completed");
    const { implementation, grading } = row.timing;
    assert.equal(implementation.window.seconds, 42);
    assert.equal(grading.window.seconds, 1799);
    assert.equal(grading.window.overhead, 700);
    assert.ok(implementation.elapsedMs > 0 && grading.elapsedMs > 0);
    assert.equal(grading.deviationMs, grading.elapsedMs - 50000);
    assert.ok(implementation.startedAtMs >= prior);
    assert.ok(grading.startedAtMs >= implementation.startedAtMs + implementation.elapsedMs);
    prior = grading.startedAtMs + grading.elapsedMs;
  }
  assert.ok(index.elapsedMs >= prior);
});

Then("both workers get shortened limits with separate cleanup allowances", function () {
  const { implementation, grading } = plan(this).results[0].timing;
  for (const { window } of [implementation, grading]) assert.equal(window.shortenedBy, "run hard limit");
  assert.equal(implementation.window.reserve, 120);
  assert.equal(grading.window.reserve, 150);
  assert.ok(implementation.window.seconds > 0 && implementation.window.seconds <= 80);
  assert.ok(grading.window.seconds > 0 && grading.window.seconds <= 350);
});

Then("the lab accounts for every unattempted stage and the hard stop", function () {
  const index = plan(this);
  assert.equal(this.ac6Result.status, 1);
  assert.match(index.reason, /hard limit.*cleanup/);
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8"), "");
  assert.ok(!existsSync(join(this.ac3Fixtures, "at-launch")));
  assert.equal(index.results.length, 3);
  for (const row of index.results) {
    assert.deepEqual(row.attemptIds, []);
    assert.equal(row.implementation, "not_started");
    assert.equal(row.evaluation, "not_started");
    assert.deepEqual(row.timing, { implementation: null, grading: null });
  }
});

Given("the controller is interrupted while awaiting the diagnostic grade", function () {
  appendFileSync(this.ac3Env.SCB_ISOLATED_GRADER, `
if (process.ppid === Number(readFileSync(join(__dirname, "controller-pid"), "utf8"))) {
  process.kill(process.ppid, "SIGKILL");
}
`);
});

When("the operator runs the interruptible fixture", { timeout: 35_000 }, function () {
  const result = spawnSync("/bin/sh", ["-c", 'echo $$ > "$1"; shift; exec "$@"',
    "fixture", join(this.ac3Fixtures, "controller-pid"), this.ac3Cli, "run", "--problem", "eve_jump_planner",
    "--assembly-line", "plain-doer", "--output", "./trial",
  ], { cwd: this.ac3Cwd, env: this.ac3Env, encoding: "utf8", timeout: 30_000 });
  assert.ifError(result.error);
  assert.equal(result.signal, "SIGKILL");
});

Then("the frozen plan distinguishes a timed out doer from an interrupted diagnostic grade", function () {
  const index = plan(this);
  assert.equal(index.elapsedMs, null);
  assert.equal(index.settings.limits.grading.seconds, 1800);
  const first = index.results[0];
  assert.equal(first.implementation, "timed_out");
  assert.equal(first.purpose, "diagnostic");
  assert.equal(first.evaluation, null);
  assert.equal(first.verdict, null);
  assert.equal(first.timing.grading.elapsedMs, null);
  assert.match(index.reason, /diagnostic grading.*reconcile/);
});
