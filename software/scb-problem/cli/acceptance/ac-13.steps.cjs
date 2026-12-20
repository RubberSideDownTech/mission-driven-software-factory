const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { existsSync, readFileSync, readdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, When, Then } = require("@cucumber/cucumber");

function run(world, timeout) {
  const result = spawnSync(world.ac3Cli, [
    "run", "--problem", "eve_jump_planner", "--assembly-line", "plain-doer", "--output", "./trial",
  ], { cwd: world.ac3Cwd, env: world.ac3Env, encoding: "utf8", timeout, killSignal: "SIGKILL" });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function trial(world, ...parts) {
  return join(world.ac3Cwd, "trial", ...parts);
}

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

Given("the fixture launcher publishes a timeout result but does not return", function () {
  const launcher = join(this.ac3Fixtures, "plain-doer.cjs");
  writeFileSync(launcher, `#!${process.execPath}
const { appendFileSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const directory = process.argv[2];
const { attemptId } = JSON.parse(readFileSync(join(directory, "request.json"), "utf8"));
mkdirSync(join(directory, "output/source"), { recursive: true });
mkdirSync(join(directory, "output/evidence"));
writeFileSync(join(directory, "output/evidence/partial.txt"), "fixture partial evidence");
writeFileSync(join(directory, "result.json"), JSON.stringify({
  version: 1, attemptId, status: "timed_out", reason: "fixture line timeout",
  snapshot: "output/source/", evidence: "output/evidence/",
}));
appendFileSync(join(__dirname, "events"), JSON.stringify({ role: "launcher", attemptId, pid: process.pid }) + "\\n");
setInterval(() => {}, 1000);
`);
});

When("the operator runs the fixture with its launcher deadline", { timeout: 35_000 }, function () {
  this.ac13Result = run(this, 30_000);
});

Then("the controller identifies the checkpoint and implementation deadline and retains the unselected result", function () {
  const result = this.ac13Result;
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /checkpoint_1 implementation: Launcher controller deadline \(15000 ms\)/);
  assert.ok(result.stderr.includes(trial(this, "problem-run.json")));
  const index = this.ac13Index = json(trial(this, "problem-run.json"));
  assert.equal(index.status, "stopped");
  const row = index.results[0];
  assert.match(row.controllerFailure, /Launcher controller deadline/);
  assert.equal(row.implementation, null);
  assert.equal(row.evaluation, "not_started");
  assert.equal(row.verdict, null);
  assert.equal(row.attemptIds.length, 1);
  const [attemptId] = row.attemptIds;
  const attempt = trial(this, "attempts", attemptId);
  assert.deepEqual(json(join(attempt, "result.json")), {
    version: 1, attemptId, status: "timed_out", reason: "fixture line timeout",
    snapshot: "output/source/", evidence: "output/evidence/",
  });
  assert.equal(readFileSync(join(attempt, "output/evidence/partial.txt"), "utf8"), "fixture partial evidence");
});

Then("the run records direct launcher cleanup without claiming external cleanup", function () {
  const row = this.ac13Index.results[0];
  const start = json(join(this.ac3Fixtures, "events"));
  assert.equal(start.attemptId, row.attemptIds[0]);
  assert.deepEqual(row.launcherDeadline, { kind: "deadline", pid: start.pid, directCleanup: "reaped" });
  assert.throws(() => process.kill(start.pid, 0), { code: "ESRCH" });
  assert.match(this.ac13Result.stderr, /External cleanup is not verified/);
  assert.ok(this.ac13Result.stderr.includes(`run ${this.ac13Index.runId}, attempt ${start.attemptId}`));
});

Then("neither grading nor a later checkpoint starts, even when the operator repeats the command against the retained trial",
  { timeout: 12_000 }, function () {
    const attempts = readdirSync(trial(this, "attempts"));
    assert.deepEqual(attempts, this.ac13Index.results[0].attemptIds);
    for (const row of this.ac13Index.results) {
      assert.equal(existsSync(trial(this, row.checkpoint)), false);
    }
    for (const row of this.ac13Index.results.slice(1)) {
      assert.equal(row.implementation, "not_started");
      assert.deepEqual(row.attemptIds, []);
    }
    const events = join(this.ac3Fixtures, "events");
    const before = readFileSync(events, "utf8");
    assert.equal(before.trim().split("\n").length, 1);
    const index = trial(this, "problem-run.json");
    const retained = readFileSync(index);
    const repeat = run(this, 10_000);
    assert.equal(repeat.status, 2, repeat.stderr);
    assert.match(repeat.stderr, /Invalid --output.*must be new or empty/);
    assert.equal(readFileSync(events, "utf8"), before);
    assert.deepEqual(readFileSync(index), retained);
    assert.deepEqual(readdirSync(trial(this, "attempts")), attempts);
  });
