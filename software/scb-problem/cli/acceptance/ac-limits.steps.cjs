const assert = require("node:assert/strict");
const { appendFileSync, closeSync, cpSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } = require("node:fs");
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
  assert.equal(this.ac6Result.status, 2);
  assert.ok(this.ac6Result.stderr.includes(name));
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8"), "");
  assert.ok(!existsSync(join(this.ac3Fixtures, "at-launch")));
});

Then("the settings shown and retained before dispatch agree with both executable handoffs", function () {
  const index = plan(this);
  assert.ok(this.ac6Result.stdout.includes("SCB time settings: " + JSON.stringify(index.settings)));
  assert.ok(readFileSync(join(this.ac3Fixtures, "before"), "utf8")
    .includes("SCB time settings: " + JSON.stringify(index.settings)));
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
  for (const [key, name, seconds] of [
    ["implementation", "SCB_IMPLEMENTATION_TARGET_SECONDS", 11],
    ["grading", "SCB_GRADING_TARGET_SECONDS", 10],
  ]) {
    assert.deepEqual(targets[key], { name, seconds, defaultSeconds: null, overridden: true });
  }
  assert.deepEqual(limits.implementationOverhead, {
    name: "SCB_DOER_OVERHEAD_SECONDS", defaultSeconds: 900, seconds: 960, overridden: true,
  });
  assert.deepEqual(limits.gradingOverhead, {
    name: "SCB_GRADE_OVERHEAD_SECONDS", defaultSeconds: 600, seconds: 600, overridden: false,
  });
  assert.equal(index.launcherDeadlineMs, 1020000);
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
}`);
});

Given("the next launcher exits without a result", function () {
  appendFileSync(line(this), `
if (!request.attemptId.startsWith("checkpoint_1-")) {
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

function completeLine() {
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
}

Given("the line completes every checkpoint with the selected experiment settings", completeLine);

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

Given("the line will time out with a usable snapshot", function () {
  assert.match(readFileSync(line(this), "utf8"), /status: "timed_out"/);
});

Given("the operator selects elapsed targets and extra launcher overhead", function () {
  Object.assign(this.ac3Env, {
    SCB_IMPLEMENTATION_TARGET_SECONDS: "11", SCB_GRADING_TARGET_SECONDS: "10", SCB_DOER_OVERHEAD_SECONDS: "960",
  });
  const original = readFileSync(line(this), "utf8");
  writeFileSync(line(this), original.replace('const directory =', `
writeFileSync(join(__dirname, "before"), readFileSync(join(__dirname, "display")));
const directory =`));
});

When("the operator captures the settings shown before the first launch", function () {
  const path = join(this.ac3Fixtures, "display");
  const fd = openSync(path, "wx");
  try {
    this.ac6Result = spawnSync(this.ac3Cli, [
      "run", "--problem", "eve_jump_planner", "--assembly-line", "plain-doer", "--output", "./trial",
    ], { cwd: this.ac3Cwd, env: this.ac3Env, encoding: "utf8", stdio: ["ignore", fd, "pipe"], timeout: 4000 });
    assert.ifError(this.ac6Result.error);
    this.ac6Result.stdout = readFileSync(path, "utf8");
  } finally {
    closeSync(fd);
  }
});

Given("the first checkpoint consumes over two seconds of a 1023 second hard run limit", function () {
  completeLine.call(this);
  this.ac3Env.SCB_RUN_LIMIT_SECONDS = "1023";
  appendFileSync(this.ac3Env.SCB_ISOLATED_GRADER, `
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2200);
`);
});

Then("the first grade remains valid but no time is available to launch checkpoint two safely", function () {
  const index = plan(this);
  assert.equal(this.ac6Result.status, 1);
  assert.match(index.reason, /checkpoint_2.*hard limit.*cleanup/);
  assert.equal(index.results[0].evaluation, "valid");
  assert.ok(index.results[0].timing.grading.elapsedMs >= 2200);
  assert.equal(index.results[0].timing.implementation.window.reserve, 120);
  assert.equal(index.results[1].timing.implementation, null);
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8").trim().split("\n").length, 2);
});

Given("a slow catalog check and a one second run limit", function () {
  this.ac3Env.SCB_RUN_LIMIT_SECONDS = "1";
  writeFileSync(join(this.ac3Root, "bin", "git"), "#!/bin/sh\nexec sleep 10\n", { mode: 0o700 });
});

Then("catalog preparation stops at the hard limit before either worker starts", function () {
  assert.equal(this.ac6Result.status, 1);
  assert.match(this.ac6Result.stderr, /hard limit.*catalog/);
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8"), "");
  assert.ok(!existsSync(join(this.ac3Fixtures, "at-launch")));
});

Given("the grader reports an enforced {string} deadline during {string} grading", function (phase, purpose) {
  if (purpose === "normal") completeLine.call(this);
  const codes = { installation: 70, transfer: 71, "evaluation and scoring": 72, collection: 74 };
  appendFileSync(this.ac3Env.SCB_ISOLATED_GRADER, "\nprocess.exit(" + codes[phase] + ");\n");
});

Then("the lab retains the {string} deadline during {string} grading without a verdict", function (phase, purpose) {
  const index = plan(this);
  const first = index.results[0];
  assert.equal(this.ac6Result.status, 1);
  assert.equal(first.evaluation, "failed");
  assert.equal(first.purpose, purpose);
  assert.equal(first.verdict, null);
  const reason = purpose === "normal" ? index.reason : first.secondaryFailure.reason;
  assert.ok(reason.includes("Grader " + phase + " deadline reached"), reason);
  if (purpose === "diagnostic") assert.match(index.reason, /timed_out: fixture line timeout/);
});

Given("the offline package checksum stalls under a two second run limit", function () {
  const problem = join(this.ac3Root, "software/scb-problem");
  cpSync(join(__dirname, "../../fabro-grade"), join(problem, "fabro-grade"), { recursive: true });
  cpSync(join(__dirname, "../../../available-assembly-lines/plain-doer"),
    join(problem, "../available-assembly-lines/plain-doer"), { recursive: true });
  const runtime = join(this.ac3Root, "runtime");
  mkdirSync(runtime);
  writeFileSync(join(runtime, "grade.tar.xz"), "synthetic");
  writeFileSync(join(runtime, "grade.sha256"), "0".repeat(64));
  writeFileSync(join(runtime, "grade.kib"), "1");
  writeFileSync(join(this.ac3Root, "bin/sha256sum"), "#!/bin/sh\ntouch \"$TMPDIR/checking\"\nexec sleep 10\n", { mode: 0o700 });
  Object.assign(this.ac3Env, {
    SCB_RUN_LIMIT_SECONDS: "2", SCB_ISOLATED_GRADER: join(problem, "fabro-grade/grade.ts"),
    SCB_FABRO_RUNTIME: runtime,
  });
});

Then("the lab retains the frozen settings and unstarted plan with a deployment deadline", function () {
  assert.equal(this.ac6Result.status, 1);
  assert.match(this.ac6Result.stderr, /Deployment checks: .*limit reached.*problem-run.json/);
  assert.ok(existsSync(join(this.ac3Root, "checking")));
  const index = plan(this);
  assert.match(index.reason, /hard limit reached/);
  assert.equal(index.settings.limits.run.seconds, 2);
  assert.equal(index.status, "stopped");
  assert.equal(index.results.length, 3);
  assert.ok(index.results.every(row => row.implementation === "not_started" && row.evaluation === "not_started"));
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8"), "");
});

Given("the operator requires disposal but the {string} release is unconfirmed", function (role) {
  this.ac3Env.SCB_FABRO_DISPOSE = "1";
  if (role === "grader after a normal evaluation") {
    completeLine.call(this);
    appendFileSync(line(this), `
writeFileSync(join(directory, "output/evidence/fabro.json"), JSON.stringify({runId: "synthetic"}));
writeFileSync(join(directory, "output/evidence/fabro-release.json"), JSON.stringify({
  runId: "synthetic", sandboxId: "worker", removed: true, status: "succeeded",
}));
`);
  }
});

Then("the lab stops at the {string} release without selecting a grade or starting more work", function (role) {
  const index = plan(this);
  const row = index.results[0];
  assert.equal(this.ac6Result.status, 1);
  assert.equal(index.status, "stopped");
  assert.equal(row.verdict, null);
  const roles = readFileSync(join(this.ac3Fixtures, "events"), "utf8").trim().split("\n").map(line => JSON.parse(line).role);
  if (role === "timed out doer before diagnosis") {
    assert.equal(row.implementation, "timed_out");
    assert.match(row.secondaryFailure.stage, /doer disposal unconfirmed/);
    assert.equal(row.evaluation, "not_started");
    assert.deepEqual(roles, ["line"]);
  } else {
    assert.match(index.reason, /fabro-release.json/);
    assert.equal(row.evaluation, "failed");
    assert.ok(existsSync(join(trial(this), "checkpoint_1/grader/evaluation.json")));
    assert.deepEqual(roles, ["line", "grader"]);
  }
});
